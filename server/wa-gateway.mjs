/**
 * NauuvalStore WhatsApp Gateway (Powered by Baileys Multi-Device)
 * 
 * Features:
 * - Real WhatsApp Web Multi-Device Socket connection
 * - Multi-File Auth persistence in `.wa_auth/`
 * - Live QR generation for Admin Panel & Terminal
 * - Auto-Reply with country-based payment QR (DANA for ID, GoPay for MY/SG)
 * - REST API on port 3001 for Admin Panel integration
 */

import {
  default as makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = process.env.WA_GATEWAY_PORT || 3001;
const AUTH_DIR = path.resolve(process.cwd(), '.wa_auth');
const STORE_FILE = path.resolve(process.cwd(), 'wa_store.json');

// In-Memory State
let sock = null;
let currentQR = null;
let currentQRDataUrl = null;
let connectionStatus = 'CONNECTING'; // 'CONNECTING' | 'SCAN_QR' | 'CONNECTED' | 'DISCONNECTED'
let connectedUser = null;
let reconnectAttempts = 0;

// Bot Config Defaults
let botConfig = {
  is_bot_active: true,
  auto_send_qr: true,
  auto_update_lead: true,
  greeting_text:
    'Halo kak! Selamat datang di NauuvalStore (Joki & Kebutuhan Roblox Fisch & Blox Fruit). Ada yang bisa kami bantu?',
  qr_dana_caption:
    '📦 PESANAN DIPROSES // NAUUVALSTORE\n\nSilakan scan QR DANA Bisnis (a.n Nauval Store) di atas untuk pembayaran via QRIS semua Bank & E-Wallet.\nSetelah transfer, mohon kirimkan foto bukti struk pembayaran ke chat ini ya kak! 🙏',
  qr_gopay_caption:
    '📦 CROSS-BORDER ORDER // NAUUVALSTORE (MALAYSIA & SINGAPORE)\n\nSilakan scan QR GoPay Merchant (a.n M. Nauval Piqhan Viyana, Gaming) di atas via DuitNow (Malaysia), NETS / PayNow (Singapore), atau PromptPay (Thailand).\nSetelah transfer, kirimkan screenshot bukti pembayaran ya kak! Terima kasih! 🇲🇾 🇸🇬',
};

// Data Store (Conversations & Messages)
let conversations = [];
let messagesMap = {};

// Helpers
function parsePhoneNumber(jid) {
  if (!jid) return '';
  return jid.replace('@s.whatsapp.net', '').replace(/:\d+/, '').replace(/\D/g, '');
}

function detectCountry(phone) {
  const clean = (phone || '').replace(/\D/g, '');
  if (clean.startsWith('62') || clean.startsWith('08')) return 'ID';
  if (clean.startsWith('60') || clean.startsWith('01')) return 'MY';
  if (clean.startsWith('65')) return 'SG';
  return 'ID'; // Default toko Indonesia
}

/**
 * Resolve WhatsApp JID to authentic phone number & metadata
 * Specifically handles WhatsApp Multi-Device privacy LIDs (@lid) by looking up
 * the Signal reverse mapping files in `.wa_auth/lid-mapping-..._reverse.json`.
 */
function resolveJid(jid) {
  if (!jid) return { jid: '', cleanId: '', realPhone: '', displayPhone: '', country: 'ID', isLid: false };
  const isLid = jid.includes('@lid');
  const cleanId = jid.replace(/@.*$/, '').replace(/:\d+/, '').replace(/\D/g, '');

  let realPhone = cleanId;
  if (isLid) {
    const reverseFile = path.join(AUTH_DIR, `lid-mapping-${cleanId}_reverse.json`);
    if (fs.existsSync(reverseFile)) {
      try {
        const raw = fs.readFileSync(reverseFile, 'utf8').trim();
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'string') {
          realPhone = parsed.replace(/\D/g, '');
        }
      } catch {}
    }
  }

  // Detect country accurately from real phone number
  let country = 'ID';
  if (realPhone.startsWith('60') || realPhone.startsWith('01')) country = 'MY';
  else if (realPhone.startsWith('65')) country = 'SG';
  else if (realPhone.startsWith('62') || realPhone.startsWith('08')) country = 'ID';
  else country = detectCountry(realPhone);

  return {
    jid,
    cleanId,
    realPhone,
    displayPhone: realPhone,
    country,
    isLid,
  };
}

function migrateStoreLIDs() {
  const updatedConvs = [];
  for (const c of conversations) {
    const rawId = c.jid || c.phone_number || c.id.replace('chat_', '');
    const resolved = resolveJid(rawId);
    const canonicalId = `chat_${resolved.realPhone}`;

    // Collect all messages from legacy keys and merge them
    const candidateKeys = [
      c.id,
      `chat_${resolved.cleanId}`,
      `chat_${resolved.realPhone}`,
      resolved.jid ? `chat_${resolved.jid}` : '',
      c.phone_number ? `chat_${c.phone_number}` : '',
    ].filter(Boolean);

    const seenIds = new Set();
    const mergedMessages = [];
    for (const key of candidateKeys) {
      if (Array.isArray(messagesMap[key])) {
        for (const m of messagesMap[key]) {
          if (!seenIds.has(m.id)) {
            seenIds.add(m.id);
            m.chat_id = canonicalId;
            mergedMessages.push(m);
          }
        }
      }
    }
    mergedMessages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    messagesMap[canonicalId] = mergedMessages;

    // Alias keys for compatibility
    if (resolved.cleanId !== resolved.realPhone) {
      messagesMap[`chat_${resolved.cleanId}`] = mergedMessages;
      if (resolved.jid) messagesMap[`chat_${resolved.jid}`] = mergedMessages;
    }

    const pushName =
      c.push_name ||
      (c.customer_name && c.customer_name.startsWith('~')
        ? c.customer_name.replace('~', '')
        : c.customer_name && !c.customer_name.startsWith('+') && !c.customer_name.startsWith('Pelanggan')
        ? c.customer_name
        : undefined);

    updatedConvs.push({
      id: canonicalId,
      jid: resolved.jid || c.jid || (resolved.isLid ? `${resolved.cleanId}@lid` : `${resolved.realPhone}@s.whatsapp.net`),
      phone_number: resolved.realPhone,
      customer_name: pushName ? `~${pushName}` : `+${resolved.realPhone}`,
      push_name: pushName || undefined,
      is_saved_contact: c.is_saved_contact || false,
      country_code: resolved.country,
      last_message: mergedMessages.length > 0 ? mergedMessages[mergedMessages.length - 1].text : c.last_message,
      last_message_time: mergedMessages.length > 0 ? mergedMessages[mergedMessages.length - 1].timestamp : c.last_message_time,
      unread_count: c.unread_count || 0,
      labels: c.labels || ['new_customer'],
    });
  }

  conversations = updatedConvs;
}

function loadStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      conversations = data.conversations || [];
      messagesMap = data.messagesMap || {};
      if (data.botConfig) botConfig = { ...botConfig, ...data.botConfig };

      // Otomatis bersihkan LID ke nomor asli
      migrateStoreLIDs();
    }
  } catch (err) {
    console.error('[Store] Gagal membaca wa_store.json:', err.message);
  }
}

function saveStore() {
  try {
    fs.writeFileSync(
      STORE_FILE,
      JSON.stringify(
        {
          conversations: conversations.slice(0, 100), // Simpan 100 chat terakhir
          messagesMap,
          botConfig,
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error('[Store] Gagal menyimpan wa_store.json:', err.message);
  }
}

// Start WhatsApp Socket
async function startWhatsAppSocket() {
  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    console.log(`[WA-Gateway] Memulai Baileys v${version.join('.')}...`);

    sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      browser: Browsers.appropriate('Desktop'),
      syncFullHistory: true,
      keepAliveIntervalMs: 25_000,
      connectTimeoutMs: 60_000,
      defaultQueryTimeoutMs: 60_000,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        currentQR = qr;
        connectionStatus = 'SCAN_QR';
        try {
          currentQRDataUrl = await QRCode.toDataURL(qr, {
            width: 360,
            margin: 2,
            color: {
              dark: '#0f172a',
              light: '#ffffff',
            },
          });
          const terminalQR = await QRCode.toString(qr, { type: 'terminal', small: true });
          console.log('\n======================================================');
          console.log('⚡ [WA-Gateway] KODE QR WHATSAPP ASLI SIAP DISCAN:');
          console.log('======================================================\n');
          console.log(terminalQR);
          console.log('📱 Scan langsung kode QR di atas via WhatsApp HP Anda');
          console.log('   (Menu: Perangkat Tertaut -> Tautkan Perangkat)');
          console.log(`🌐 Atau buka di browser langsung: http://localhost:${PORT}/qr`);
          console.log('======================================================\n');
        } catch (e) {
          console.error('[WA-Gateway] Gagal encode QR to DataURL:', e.message);
        }
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log(`[WA-Gateway] Koneksi terputus (Status: ${statusCode}). Reconnect: ${shouldReconnect}`);
        connectionStatus = 'DISCONNECTED';
        currentQR = null;
        currentQRDataUrl = null;
        connectedUser = null;

        if (shouldReconnect) {
          reconnectAttempts++;
          const delay = Math.min(reconnectAttempts * 2000, 10000);
          console.log(`[WA-Gateway] Menyambung ulang dalam ${delay / 1000} detik...`);
          setTimeout(startWhatsAppSocket, delay);
        } else {
          console.log('[WA-Gateway] Anda telah logout. Menghapus auth credentials...');
          try {
            fs.rmSync(AUTH_DIR, { recursive: true, force: true });
          } catch {}
          setTimeout(startWhatsAppSocket, 3000);
        }
      } else if (connection === 'open') {
        connectionStatus = 'CONNECTED';
        reconnectAttempts = 0;
        currentQR = null;
        currentQRDataUrl = null;

        const rawUser = sock.user?.id || '';
        connectedUser = parsePhoneNumber(rawUser);

        console.log('\n======================================================');
        console.log(`✅ [WA-Gateway] WHATSAPP SUKSES TERHUBUNG!`);
        console.log(`📞 Nomor Terhubung: +${connectedUser}`);
        console.log(`🤖 Auto-Reply Bot: ${botConfig.is_bot_active ? 'AKTIF' : 'NONAKTIF'}`);
        console.log('======================================================\n');
      }
    });

    // Handle Incoming Messages
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        if (!msg.message) continue;
        const fromMe = msg.key.fromMe || false;
        const remoteJid = msg.key.remoteJid || '';

        // Abaikan status broadcast / newsletter / grup
        if (remoteJid.includes('broadcast') || remoteJid.includes('newsletter') || remoteJid.includes('@g.us')) {
          continue;
        }

        const resolved = resolveJid(remoteJid);
        const pushName = msg.pushName || '';
        const country = resolved.country;

        // Ambil isi teks
        const textMessage =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          '';

        if (!textMessage && !msg.message.imageMessage) continue;

        const chatId = `chat_${resolved.realPhone}`;
        const newMsg = {
          id: msg.key.id || `msg_${Date.now()}`,
          chat_id: chatId,
          sender_name: fromMe ? 'Admin NauuvalStore' : (pushName ? `~${pushName}` : `+${resolved.realPhone}`),
          sender_number: fromMe ? connectedUser : resolved.realPhone,
          country_code: country,
          text: textMessage || (msg.message.imageMessage ? '[Foto/Bukti Transfer]' : ''),
          is_from_me: fromMe,
          timestamp: new Date().toISOString(),
          status: 'DELIVERED',
        };

        if (!messagesMap[chatId]) {
          messagesMap[chatId] = [];
        }
        messagesMap[chatId].push(newMsg);

        // Alias ke keys lain agar tetap sinkron
        if (resolved.cleanId !== resolved.realPhone) {
          messagesMap[`chat_${resolved.cleanId}`] = messagesMap[chatId];
          messagesMap[`chat_${remoteJid}`] = messagesMap[chatId];
        }

        // Update conversation summary
        const existingChatIdx = conversations.findIndex(
          (c) =>
            c.id === chatId ||
            c.phone_number === resolved.realPhone ||
            c.id === `chat_${resolved.cleanId}` ||
            (c.jid && c.jid === remoteJid)
        );

        if (existingChatIdx >= 0) {
          conversations[existingChatIdx].last_message = newMsg.text;
          conversations[existingChatIdx].last_message_time = newMsg.timestamp;
          conversations[existingChatIdx].jid = remoteJid;
          conversations[existingChatIdx].phone_number = resolved.realPhone;
          conversations[existingChatIdx].country_code = country;
          if (pushName) {
            conversations[existingChatIdx].push_name = pushName;
            conversations[existingChatIdx].customer_name = `~${pushName}`;
          }
          if (!fromMe) {
            conversations[existingChatIdx].unread_count = (conversations[existingChatIdx].unread_count || 0) + 1;
          }
        } else {
          conversations.unshift({
            id: chatId,
            jid: remoteJid,
            phone_number: resolved.realPhone,
            customer_name: pushName ? `~${pushName}` : `+${resolved.realPhone}`,
            push_name: pushName || undefined,
            is_saved_contact: false,
            country_code: country,
            last_message: newMsg.text,
            last_message_time: newMsg.timestamp,
            unread_count: fromMe ? 0 : 1,
            labels: ['new_customer'],
          });
        }

        saveStore();

        // BOT AUTO-REPLY LOGIC
        if (!fromMe && botConfig.is_bot_active) {
          await handleAutoReply(remoteJid, resolved.realPhone, pushName, country, textMessage);
        }
      }
    });

    // Handle Historical Chats & Messages Sync from Phone
    sock.ev.on('messaging-history.set', ({ chats, contacts, messages }) => {
      console.log(`[WA-Gateway] 📥 Menerima sinkronisasi riwayat dari HP (${chats?.length || 0} percakapan, ${messages?.length || 0} pesan)`);
      
      const contactsMap = {};
      if (Array.isArray(contacts)) {
        for (const c of contacts) {
          if (c.id) {
            contactsMap[c.id] = c.name || c.notify || '';
          }
        }
      }

      if (Array.isArray(chats)) {
        for (const chat of chats) {
          const jid = chat.id || '';
          if (jid.includes('broadcast') || jid.includes('newsletter') || jid.includes('@g.us')) continue;
          const resolved = resolveJid(jid);
          if (!resolved.realPhone) continue;

          const chatId = `chat_${resolved.realPhone}`;
          const contactName = contactsMap[jid] || '';
          const country = resolved.country;

          const existingIdx = conversations.findIndex(
            (c) =>
              c.id === chatId ||
              c.phone_number === resolved.realPhone ||
              c.id === `chat_${resolved.cleanId}` ||
              (c.jid && c.jid === jid)
          );

          if (existingIdx < 0) {
            conversations.push({
              id: chatId,
              jid: jid,
              phone_number: resolved.realPhone,
              customer_name: contactName ? `~${contactName}` : `+${resolved.realPhone}`,
              push_name: contactName || undefined,
              is_saved_contact: Boolean(contactsMap[jid] && !jid.startsWith(contactsMap[jid])),
              country_code: country,
              last_message: chat.lastMessageRecvTimestamp ? 'Percakapan WhatsApp' : '',
              last_message_time: new Date((chat.conversationTimestamp || Date.now() / 1000) * 1000).toISOString(),
              unread_count: chat.unreadCount || 0,
              labels: ['new_customer'],
            });
          } else {
            conversations[existingIdx].jid = jid;
            if (contactName && !conversations[existingIdx].push_name) {
              conversations[existingIdx].push_name = contactName;
              conversations[existingIdx].customer_name = `~${contactName}`;
            }
          }
        }
      }

      if (Array.isArray(messages)) {
        for (const msg of messages) {
          if (!msg.message) continue;
          const jid = msg.key?.remoteJid || '';
          if (jid.includes('broadcast') || jid.includes('newsletter') || jid.includes('@g.us')) continue;
          const resolved = resolveJid(jid);
          if (!resolved.realPhone) continue;

          const chatId = `chat_${resolved.realPhone}`;
          const fromMe = msg.key?.fromMe || false;
          const textMessage =
            msg.message.conversation ||
            msg.message.extendedTextMessage?.text ||
            msg.message.imageMessage?.caption ||
            '';

          if (!textMessage && !msg.message.imageMessage) continue;

          if (!messagesMap[chatId]) messagesMap[chatId] = [];
          
          const msgId = msg.key?.id || `msg_${Date.now()}`;
          if (!messagesMap[chatId].some((m) => m.id === msgId)) {
            messagesMap[chatId].push({
              id: msgId,
              chat_id: chatId,
              sender_name: fromMe ? 'Admin NauuvalStore' : (msg.pushName ? `~${msg.pushName}` : `+${resolved.realPhone}`),
              sender_number: fromMe ? (connectedUser || '') : resolved.realPhone,
              country_code: resolved.country,
              text: textMessage || (msg.message.imageMessage ? '[Foto/Bukti Transfer]' : ''),
              is_from_me: fromMe,
              timestamp: new Date((msg.messageTimestamp || Date.now() / 1000) * 1000).toISOString(),
              status: 'DELIVERED',
            });
          }

          if (resolved.cleanId !== resolved.realPhone) {
            messagesMap[`chat_${resolved.cleanId}`] = messagesMap[chatId];
            messagesMap[`chat_${jid}`] = messagesMap[chatId];
          }
        }
      }

      // Urutkan riwayat pesan secara kronologis
      for (const k of Object.keys(messagesMap)) {
        if (Array.isArray(messagesMap[k])) {
          messagesMap[k].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        }
      }

      // Urutkan percakapan berdasarkan pesan terbaru
      conversations.sort((a, b) => new Date(b.last_message_time) - new Date(a.last_message_time));
      saveStore();
    });
  } catch (error) {
    console.error('[WA-Gateway] Error fatal saat inisialisasi socket:', error);
  }
}

// Bot Automated Reply Dispatcher
async function handleAutoReply(remoteJid, senderPhone, pushName, country, text) {
  if (!sock) return;
  const lower = text.toLowerCase();

  // 1. Deteksi kata kunci Order / Harga / Payment
  const isOrderQuery =
    lower.includes('order') ||
    lower.includes('joki') ||
    lower.includes('beli') ||
    lower.includes('harga') ||
    lower.includes('ready') ||
    lower.includes('bayar') ||
    lower.includes('qris') ||
    lower.includes('duitnow');

  // 2. Deteksi salam / sapaan awal
  const isGreeting =
    lower.startsWith('halo') ||
    lower.startsWith('hallo') ||
    lower.startsWith('hi') ||
    lower.startsWith('p') ||
    lower.startsWith('permisi') ||
    lower.startsWith('assalam');

  if (isOrderQuery && botConfig.auto_send_qr) {
    console.log(`[Bot] Mengirimkan balasan otomatis QR pembayaran ke +${senderPhone} (${country})...`);
    
    // Pilih instruksi pembayaran sesuai negara
    if (country === 'MY' || country === 'SG') {
      const gopayImgPath = path.resolve(process.cwd(), 'public/qris-gopay.jpg');
      const replyText = `Halo kak ${pushName}! 🇲🇾 🇸🇬\n\n${botConfig.qr_gopay_caption}\n\n*Format Order Joki Roblox:*\n- Username Roblox:\n- Layanan/Paket:\n- Catatan Khusus:`;
      if (fs.existsSync(gopayImgPath)) {
        await sock.sendMessage(remoteJid, {
          image: fs.readFileSync(gopayImgPath),
          caption: replyText,
        });
      } else {
        await sock.sendMessage(remoteJid, { text: replyText });
      }
    } else {
      const danaImgPath = path.resolve(process.cwd(), 'public/qris-dana.jpg');
      const replyText = `Halo kak ${pushName}! 🇮🇩\n\n${botConfig.qr_dana_caption}\n\n*Format Order Joki Roblox:*\n- Username Roblox:\n- Layanan/Paket:\n- Catatan Khusus:`;
      if (fs.existsSync(danaImgPath)) {
        await sock.sendMessage(remoteJid, {
          image: fs.readFileSync(danaImgPath),
          caption: replyText,
        });
      } else {
        await sock.sendMessage(remoteJid, { text: replyText });
      }
    }
  } else if (isGreeting && !isOrderQuery) {
    console.log(`[Bot] Mengirimkan salam pembuka ke +${senderPhone}...`);
    const greeting = `Halo kak ${pushName}! Selamat datang di *NauuvalStore*. 🎮⚡\n\nKami melayani Joki Fisch, Blox Fruit, serta Item & Rod Roblox terpercaya.\nSilakan ketik pesanan atau kebutuhan yang ingin di-order ya kak!`;
    await sock.sendMessage(remoteJid, { text: greeting });
  }
}

// HTTP API Server for Next.js & Admin Panel
const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  // Endpoint: GET /qr (Halaman Scan QR Mandiri di Browser)
  if (url.pathname === '/qr' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Scan WhatsApp - NauuvalStore Gateway</title>
  <style>
    body { background: #0f172a; color: #fff; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 20px; padding: 30px; text-align: center; max-width: 440px; width: 100%; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
    h1 { font-size: 20px; margin: 0 0 10px; font-weight: 800; }
    p { color: #94a3b8; font-size: 13px; margin: 0 0 20px; line-height: 1.5; }
    .qr-box { background: #fff; padding: 15px; border-radius: 16px; display: inline-block; margin-bottom: 20px; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
    img { width: 280px; height: 280px; display: block; object-fit: contain; }
    .badge { background: #2563eb; color: #fff; padding: 6px 14px; border-radius: 999px; font-size: 11px; font-weight: bold; display: inline-block; margin-bottom: 15px; letter-spacing: 0.5px; }
    .steps { text-align: left; background: #0f172a; padding: 15px 20px; border-radius: 12px; font-size: 12px; color: #cbd5e1; border: 1px solid #1e293b; }
    .steps ol { margin: 0; padding-left: 20px; }
    .steps li { margin-bottom: 6px; }
    .status-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-family: monospace; color: #f59e0b; margin-top: 15px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #f59e0b; animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(1.2); } }
  </style>
  <script>
    setInterval(async () => {
      try {
        const res = await fetch('/status');
        const data = await res.json();
        if (data.status === 'CONNECTED') {
          document.body.innerHTML = '<div class="card"><h1 style="color:#22c55e;font-size:24px;">✅ WHATSAPP BERHASIL TERHUBUNG!</h1><p style="color:#fff; font-size:16px; font-weight:bold; margin-top:10px;">Nomor: +' + data.user + '</p><p style="color:#94a3b8; font-size:13px;">Protokol WhatsApp Multi-Device telah aktif. Anda sekarang bisa membuka Admin Panel NauuvalStore.</p></div>';
        } else if (data.qr && document.getElementById('qr-img')) {
          document.getElementById('qr-img').src = data.qr;
        }
      } catch(e) {}
    }, 2500);
  </script>
</head>
<body>
  <div class="card">
    <div class="badge">WHATSAPP MULTI-DEVICE PAIRING</div>
    <h1>Scan QR WhatsApp Toko</h1>
    <p>Arahkan kamera dari menu <strong>Perangkat Tertaut</strong> di WhatsApp HP Anda ke kode QR di bawah ini.</p>
    <div class="qr-box">
      ${currentQRDataUrl ? `<img id="qr-img" src="${currentQRDataUrl}" alt="WhatsApp QR">` : '<div style="width:280px;height:280px;display:flex;align-items:center;justify-content:center;color:#000;font-size:13px;">Sedang memuat QR Code dari WhatsApp...</div>'}
    </div>
    <div class="steps">
      <ol>
        <li>Buka WhatsApp di HP Anda.</li>
        <li>Ketuk <strong>Titik Tiga</strong> / <strong>Pengaturan</strong>.</li>
        <li>Pilih <strong>Perangkat Tertaut</strong> ➔ <strong>Tautkan Perangkat</strong>.</li>
        <li>Arahkan kamera ke QR Code di atas.</li>
      </ol>
    </div>
    <div class="status-badge">
      <span class="dot"></span> Menunggu scan dari HP...
    </div>
  </div>
</body>
</html>`;
    res.end(html);
    return;
  }

  // Endpoint: GET /status
  if (url.pathname === '/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        online: true,
        status: connectionStatus,
        qr: currentQRDataUrl,
        raw_qr: currentQR,
        user: connectedUser,
        botConfig,
        total_chats: conversations.length,
      })
    );
    return;
  }

  // Endpoint: GET /chats
  if (url.pathname === '/chats' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(conversations));
    return;
  }

  // Endpoint: GET /messages
  if (url.pathname === '/messages' && req.method === 'GET') {
    const rawChatId = url.searchParams.get('chatId') || '';
    const cleanId = rawChatId.replace('chat_', '');
    const resolved = resolveJid(cleanId);

    // Cari percakapan terkait berdasarkan id, phone_number, atau jid
    const conv = conversations.find(
      (c) =>
        c.id === rawChatId ||
        c.id === `chat_${resolved.realPhone}` ||
        c.phone_number === resolved.realPhone ||
        (c.jid && (c.jid === rawChatId || c.jid === cleanId || c.jid === resolved.jid))
    );

    const candidateKeys = [
      rawChatId,
      `chat_${resolved.realPhone}`,
      `chat_${resolved.cleanId}`,
      resolved.jid ? `chat_${resolved.jid}` : '',
      conv ? conv.id : '',
      conv && conv.phone_number ? `chat_${conv.phone_number}` : '',
      conv && conv.jid ? `chat_${conv.jid}` : '',
    ].filter(Boolean);

    const seenIds = new Set();
    const resultMessages = [];

    for (const k of candidateKeys) {
      if (Array.isArray(messagesMap[k])) {
        for (const m of messagesMap[k]) {
          if (!seenIds.has(m.id)) {
            seenIds.add(m.id);
            resultMessages.push(m);
          }
        }
      }
    }

    resultMessages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(resultMessages));
    return;
  }

  // Endpoint: POST /send
  if (url.pathname === '/send' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      try {
        const { phone, text, mediaUrl, jid: providedJid } = JSON.parse(body);
        if (!phone || (!text && !mediaUrl)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Phone dan text/mediaUrl diperlukan.' }));
          return;
        }

        // Tentukan JID WhatsApp penerima
        let jid = '';
        if (providedJid) {
          jid = providedJid;
        } else if (phone.includes('@lid') || phone.includes('@s.whatsapp.net')) {
          jid = phone;
        } else {
          // Cari apakah ada percakapan aktif dengan nomor ini yang punya jid tersimpan
          const existingConv = conversations.find(
            (c) => c.phone_number === phone || c.id === `chat_${phone}` || c.id === phone
          );
          if (existingConv && existingConv.jid) {
            jid = existingConv.jid;
          } else if (phone.length > 13) {
            jid = `${phone}@lid`;
          } else {
            let cleanPhone = phone.replace(/\D/g, '');
            if (cleanPhone.startsWith('08')) {
              cleanPhone = '62' + cleanPhone.substring(1);
            } else if (cleanPhone.startsWith('01') && cleanPhone.length >= 10) {
              cleanPhone = '60' + cleanPhone.substring(1);
            }
            jid = `${cleanPhone}@s.whatsapp.net`;
          }
        }

        console.log(`[WA-Gateway] 📤 Mengirim balasan ke: ${jid}...`);

        if (!sock || (!sock.user && connectionStatus !== 'CONNECTED')) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'WhatsApp belum terhubung atau sedang menyambung ulang.' }));
          return;
        }

        let localMediaFile = null;
        if (mediaUrl) {
          const cleanMedia = mediaUrl.replace(/^\//, '');
          const candidatePath = path.resolve(process.cwd(), 'public', cleanMedia);
          if (fs.existsSync(candidatePath)) localMediaFile = candidatePath;
        }

        let sentResult = null;
        if (localMediaFile) {
          try {
            sentResult = await sock.sendMessage(jid, {
              image: fs.readFileSync(localMediaFile),
              caption: text || '',
            });
          } catch (mediaErr) {
            console.error('[WA-Gateway] Gagal kirim gambar, kirim sebagai teks:', mediaErr.message);
            sentResult = await sock.sendMessage(jid, { text: text || '' });
          }
        } else {
          sentResult = await sock.sendMessage(jid, { text: text || '' });
        }

        console.log(`[WA-Gateway] ✅ Pesan SUKSES TERKIRIM ke WhatsApp: ${jid} (ID: ${sentResult?.key?.id})`);

        const resolved = resolveJid(jid);
        const chatId = `chat_${resolved.realPhone}`;
        const newMsg = {
          id: sentResult?.key?.id || `msg_out_${Date.now()}`,
          chat_id: chatId,
          sender_name: 'Admin NauuvalStore',
          sender_number: connectedUser || '',
          country_code: resolved.country,
          text: text || '',
          media_url: mediaUrl,
          media_type: mediaUrl ? 'image' : undefined,
          is_from_me: true,
          timestamp: new Date().toISOString(),
          status: 'SENT',
        };

        if (!messagesMap[chatId]) messagesMap[chatId] = [];
        messagesMap[chatId].push(newMsg);

        // Alias ke keys lain agar tetap sinkron
        if (resolved.cleanId !== resolved.realPhone) {
          messagesMap[`chat_${resolved.cleanId}`] = messagesMap[chatId];
          messagesMap[`chat_${jid}`] = messagesMap[chatId];
        }

        const chatIdx = conversations.findIndex(
          (c) => c.id === chatId || c.phone_number === resolved.realPhone || (c.jid && c.jid === jid)
        );
        if (chatIdx >= 0) {
          conversations[chatIdx].last_message = text || '[Gambar]';
          conversations[chatIdx].last_message_time = newMsg.timestamp;
        }

        saveStore();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: newMsg }));
      } catch (err) {
        console.error('[WA-Gateway] Gagal kirim pesan:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Endpoint: POST /chat-labels (Update Label Resmi WA Bisnis untuk Chat)
  if (url.pathname === '/chat-labels' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        const { chatId, labels } = JSON.parse(body);
        const chatIdx = conversations.findIndex((c) => c.id === chatId);
        if (chatIdx >= 0) {
          conversations[chatIdx].labels = Array.isArray(labels) ? labels : [];
          saveStore();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, labels: conversations[chatIdx].labels }));
          return;
        }
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Percakapan tidak ditemukan.' }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Endpoint: POST /bot-config
  if (url.pathname === '/bot-config' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        const newConf = JSON.parse(body);
        botConfig = { ...botConfig, ...newConf };
        saveStore();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, botConfig }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Endpoint: POST /disconnect
  if (url.pathname === '/disconnect' && req.method === 'POST') {
    try {
      if (sock) {
        await sock.logout();
      }
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
      currentQR = null;
      currentQRDataUrl = null;
      connectionStatus = 'DISCONNECTED';
      connectedUser = null;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
      setTimeout(startWhatsAppSocket, 1500);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint tidak ditemukan.' }));
});

// Bootstrapping
loadStore();
startWhatsAppSocket();

server.listen(PORT, () => {
  console.log(`\n🚀 [WA-Gateway] HTTP API Server berjalan di http://localhost:${PORT}`);
  console.log(`   - Status Endpoint: http://localhost:${PORT}/status`);
  console.log(`   - Chats Endpoint:  http://localhost:${PORT}/chats\n`);
});
