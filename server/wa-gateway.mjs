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

function loadStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      conversations = data.conversations || [];
      messagesMap = data.messagesMap || {};
      if (data.botConfig) botConfig = { ...botConfig, ...data.botConfig };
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

// Helpers
function parsePhoneNumber(jid) {
  if (!jid) return '';
  return jid.replace('@s.whatsapp.net', '').replace(/:\d+/, '');
}

function detectCountry(phone) {
  const clean = phone.replace(/\D/g, '');
  if (clean.startsWith('62')) return 'ID';
  if (clean.startsWith('60')) return 'MY';
  if (clean.startsWith('65')) return 'SG';
  return 'OTHER';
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
      browser: ['NauuvalStore Admin', 'Chrome', '124.0.0.0'],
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
          console.log('\n======================================================');
          console.log('⚡ [WA-Gateway] KODE QR WHATSAPP ASLI TERSEDIA!');
          console.log('📱 Buka WhatsApp di HP -> Perangkat Tertaut -> Tautkan Perangkat');
          console.log('🌐 Atau buka Admin Panel di tab "WhatsApp Bot & Chat"');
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

        // Abaikan status broadcast / newsletter
        if (remoteJid.includes('broadcast') || remoteJid.includes('newsletter') || remoteJid.includes('@g.us')) {
          continue;
        }

        const senderPhone = parsePhoneNumber(remoteJid);
        const pushName = msg.pushName || 'Pelanggan';
        const country = detectCountry(senderPhone);

        // Ambil isi teks
        const textMessage =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          '';

        if (!textMessage && !msg.message.imageMessage) continue;

        const chatId = `chat_${senderPhone}`;
        const newMsg = {
          id: msg.key.id || `msg_${Date.now()}`,
          chat_id: chatId,
          sender_name: fromMe ? 'Admin NauuvalStore' : pushName,
          sender_number: fromMe ? connectedUser : senderPhone,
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

        // Update conversation summary
        const existingChatIdx = conversations.findIndex((c) => c.id === chatId);
        if (existingChatIdx >= 0) {
          conversations[existingChatIdx].last_message = newMsg.text;
          conversations[existingChatIdx].last_message_time = newMsg.timestamp;
          if (!fromMe) {
            conversations[existingChatIdx].unread_count = (conversations[existingChatIdx].unread_count || 0) + 1;
          }
        } else {
          conversations.unshift({
            id: chatId,
            phone_number: senderPhone,
            customer_name: pushName,
            country_code: country,
            last_message: newMsg.text,
            last_message_time: newMsg.timestamp,
            unread_count: fromMe ? 0 : 1,
          });
        }

        saveStore();

        // BOT AUTO-REPLY LOGIC
        if (!fromMe && botConfig.is_bot_active) {
          await handleAutoReply(remoteJid, senderPhone, pushName, country, textMessage);
        }
      }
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
    const chatId = url.searchParams.get('chatId');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(messagesMap[chatId] || []));
    return;
  }

  // Endpoint: POST /send
  if (url.pathname === '/send' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      try {
        const { phone, text, mediaUrl } = JSON.parse(body);
        if (!phone || (!text && !mediaUrl)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Phone dan text/mediaUrl diperlukan.' }));
          return;
        }

        const cleanPhone = phone.replace(/\D/g, '');
        const jid = `${cleanPhone}@s.whatsapp.net`;

        if (!sock || connectionStatus !== 'CONNECTED') {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'WhatsApp belum terhubung.' }));
          return;
        }

        let localMediaFile = null;
        if (mediaUrl) {
          const cleanMedia = mediaUrl.replace(/^\//, '');
          const candidatePath = path.resolve(process.cwd(), 'public', cleanMedia);
          if (fs.existsSync(candidatePath)) localMediaFile = candidatePath;
        }

        if (localMediaFile) {
          await sock.sendMessage(jid, {
            image: fs.readFileSync(localMediaFile),
            caption: text || '',
          });
        } else {
          await sock.sendMessage(jid, { text: text || '' });
        }

        // Simpan ke local store
        const chatId = `chat_${cleanPhone}`;
        const newMsg = {
          id: `msg_out_${Date.now()}`,
          chat_id: chatId,
          sender_name: 'Admin NauuvalStore',
          sender_number: connectedUser || '',
          country_code: detectCountry(cleanPhone),
          text: text || '',
          media_url: mediaUrl,
          media_type: mediaUrl ? 'image' : undefined,
          is_from_me: true,
          timestamp: new Date().toISOString(),
          status: 'SENT',
        };

        if (!messagesMap[chatId]) messagesMap[chatId] = [];
        messagesMap[chatId].push(newMsg);

        const chatIdx = conversations.findIndex((c) => c.id === chatId);
        if (chatIdx >= 0) {
          conversations[chatIdx].last_message = text;
          conversations[chatIdx].last_message_time = newMsg.timestamp;
        }

        saveStore();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: newMsg }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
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
