import QRCode from 'qrcode';
import {
  WhatsAppConnectionStatus,
  WhatsAppConversation,
  WhatsAppMessage,
  WhatsAppBotConfig,
} from '@/types/whatsapp';
import { detectCountryFromPhone, formatCleanInternationalPhone } from './store-service';

const LOCAL_WA_STATUS_KEY = 'nauuvalstore_wa_status_v1';
const LOCAL_WA_CONFIG_KEY = 'nauuvalstore_wa_config_v1';
const LOCAL_WA_CHATS_KEY = 'nauuvalstore_wa_chats_v1';
const LOCAL_WA_MSGS_KEY = 'nauuvalstore_wa_msgs_v1';

export const DEFAULT_BOT_CONFIG: WhatsAppBotConfig = {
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

// Initial Seed Conversations (digunakan saat offline/preview)
export const INITIAL_CONVERSATIONS: WhatsAppConversation[] = [
  {
    id: 'chat_60123456789',
    phone_number: '60123456789',
    customer_name: '+60 12-345 6789',
    push_name: 'Muhammad Amirul',
    is_saved_contact: false,
    country_code: 'MY',
    last_message: 'Boleh sangat kak! Untuk Malaysia kami support DuitNow via GoPay Merchant. Berikut QR kodenya...',
    last_message_time: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    unread_count: 0,
    associated_lead_id: 'lead-1',
    labels: ['waiting_payment'],
  },
  {
    id: 'chat_6281234567890',
    phone_number: '6281234567890',
    customer_name: '+62 812-3456-7890',
    push_name: 'Bintang Pratama',
    is_saved_contact: false,
    country_code: 'ID',
    last_message: 'Min bukti transfer 35rb udah dikirim ya, tolong diproses akun Bintang_FischPro',
    last_message_time: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    unread_count: 1,
    associated_lead_id: 'lead-2',
    labels: ['paid', 'queued'],
  },
  {
    id: 'chat_6591234567',
    phone_number: '6591234567',
    customer_name: '+65 9123 4567',
    push_name: 'Tan Wei Kang',
    is_saved_contact: false,
    country_code: 'SG',
    last_message: 'Thank you so much boss! Order kitsune done.',
    last_message_time: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
    unread_count: 0,
    associated_lead_id: 'lead-3',
    labels: ['completed'],
  },
];

export const INITIAL_MESSAGES: Record<string, WhatsAppMessage[]> = {
  chat_60123456789: [
    {
      id: 'msg_1',
      chat_id: 'chat_60123456789',
      sender_name: 'Muhammad Amirul',
      sender_number: '60123456789',
      country_code: 'MY',
      text: 'Halo min, nak order Joki Rod of the Depths Fisch. Boleh bayar guna DuitNow QR tak?',
      is_from_me: false,
      timestamp: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      status: 'READ',
    },
    {
      id: 'msg_2',
      chat_id: 'chat_60123456789',
      sender_name: 'NauuvalStore Bot',
      sender_number: '6281234567890',
      country_code: 'ID',
      text: 'Boleh sangat kak! Untuk pembeli dari Malaysia kami support DuitNow / TNG eWallet via QR GoPay Merchant (a.n M. Nauval Piqhan Viyana). Totalnya RM 18.50. Berikut kami kirimkan QR kodenya ya kak.',
      media_url: '/qris-gopay.jpg',
      media_type: 'image',
      is_from_me: true,
      timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      status: 'READ',
    },
  ],
  chat_6281234567890: [
    {
      id: 'msg_3',
      chat_id: 'chat_6281234567890',
      sender_name: 'Bintang Pratama',
      sender_number: '6281234567890',
      country_code: 'ID',
      text: 'Min, mau order Joki Level Fisch 1-100 express yg promo 35rb',
      is_from_me: false,
      timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      status: 'READ',
    },
    {
      id: 'msg_4',
      chat_id: 'chat_6281234567890',
      sender_name: 'NauuvalStore Bot',
      sender_number: '6281234567890',
      country_code: 'ID',
      text: 'Halo kak Bintang! Slot joki level ready. Silakan scan QR DANA Bisnis kami (a.n Nauval Store) untuk nominal Rp 35.000 ya.',
      media_url: '/qris-dana.jpg',
      media_type: 'image',
      is_from_me: true,
      timestamp: new Date(Date.now() - 55 * 60 * 1000).toISOString(),
      status: 'READ',
    },
    {
      id: 'msg_5',
      chat_id: 'chat_6281234567890',
      sender_name: 'Bintang Pratama',
      sender_number: '6281234567890',
      country_code: 'ID',
      text: 'Min bukti transfer 35rb udah dikirim ya, tolong diproses akun Bintang_FischPro',
      is_from_me: false,
      timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
      status: 'DELIVERED',
    },
  ],
  chat_6591234567: [
    {
      id: 'msg_6',
      chat_id: 'chat_6591234567',
      sender_name: 'Tan Wei Kang',
      sender_number: '6591234567',
      country_code: 'SG',
      text: 'Hi min, do you have Kitsune physical fruit? How much in SGD?',
      is_from_me: false,
      timestamp: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
      status: 'READ',
    },
    {
      id: 'msg_7',
      chat_id: 'chat_6591234567',
      sender_name: 'NauuvalStore Bot',
      sender_number: '6281234567890',
      country_code: 'ID',
      text: 'Hello boss! Yes, ready stock. It is S$ 10.20 via NETS PayNow. We are transferring the fruit now in private server.',
      media_url: '/logo-store.png',
      media_type: 'image',
      is_from_me: true,
      timestamp: new Date(Date.now() - 150 * 60 * 1000).toISOString(),
      status: 'READ',
    },
    {
      id: 'msg_8',
      chat_id: 'chat_6591234567',
      sender_name: 'Tan Wei Kang',
      sender_number: '6591234567',
      country_code: 'SG',
      text: 'Thank you so much boss! Order kitsune done.',
      is_from_me: false,
      timestamp: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
      status: 'READ',
    },
  ],
};

// =========================================================================
// REAL LIVE GATEWAY API INTEGRATION (Baileys Node Server)
// =========================================================================

export async function fetchLiveWhatsAppStatus(): Promise<{
  isGatewayRunning: boolean;
  status: WhatsAppConnectionStatus;
  qr?: string | null;
  user?: string | null;
  botConfig?: WhatsAppBotConfig;
  total_chats?: number;
  message?: string;
}> {
  // 1. Coba koneksi langsung ke backend local 127.0.0.1:3001 dari browser
  if (typeof window !== 'undefined') {
    try {
      const direct = await fetch('http://127.0.0.1:3001/status', {
        cache: 'no-store',
        mode: 'cors',
      });
      if (direct.ok) {
        const data = await direct.json();
        return { isGatewayRunning: true, ...data };
      }
    } catch {
      // Abaikan jika koneksi langsung gagal (misal jika diakses via HTTPS), lanjut ke proxy API
    }
  }

  // 2. Fallback via Next.js API route
  try {
    const res = await fetch('/api/whatsapp?action=status', { cache: 'no-store' });
    if (!res.ok) throw new Error('API route error');
    const data = await res.json();
    return data;
  } catch {
    return {
      isGatewayRunning: false,
      status: 'GATEWAY_OFFLINE',
      message: "Gateway belum aktif di terminal. Jalankan 'npm run wa'",
    };
  }
}

export async function fetchLiveWhatsAppChats(): Promise<WhatsAppConversation[]> {
  if (typeof window !== 'undefined') {
    try {
      const direct = await fetch('http://127.0.0.1:3001/chats', { cache: 'no-store', mode: 'cors' });
      if (direct.ok) {
        const data = await direct.json();
        if (Array.isArray(data)) return data;
      }
    } catch {}
  }

  try {
    const res = await fetch('/api/whatsapp?action=chats', { cache: 'no-store' });
    if (!res.ok) return getStoredWhatsAppConversations();
    const data = await res.json();
    if (data.isGatewayRunning && Array.isArray(data)) {
      return data;
    }
    return getStoredWhatsAppConversations();
  } catch {
    return getStoredWhatsAppConversations();
  }
}

export async function fetchLiveWhatsAppMessages(chatId: string): Promise<WhatsAppMessage[]> {
  if (typeof window !== 'undefined') {
    try {
      const direct = await fetch(`http://127.0.0.1:3001/messages?chatId=${encodeURIComponent(chatId)}`, {
        cache: 'no-store',
        mode: 'cors',
      });
      if (direct.ok) {
        const data = await direct.json();
        if (Array.isArray(data)) return data;
      }
    } catch {}
  }

  try {
    const res = await fetch(`/api/whatsapp?action=messages&chatId=${encodeURIComponent(chatId)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return getStoredWhatsAppMessages(chatId);
    const data = await res.json();
    if (data.isGatewayRunning && Array.isArray(data)) {
      return data;
    }
    return getStoredWhatsAppMessages(chatId);
  } catch {
    return getStoredWhatsAppMessages(chatId);
  }
}

export async function sendLiveWhatsAppMessage(
  phone: string,
  text: string,
  mediaUrl?: string,
  jid?: string
): Promise<{ success: boolean; message?: any; error?: string }> {
  if (typeof window !== 'undefined') {
    try {
      const direct = await fetch('http://127.0.0.1:3001/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, text, mediaUrl, jid }),
      });
      if (direct.ok) {
        return await direct.json();
      }
    } catch {}
  }

  try {
    const res = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send', phone, text, mediaUrl, jid }),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, message: err.message };
  }
}

export async function updateLiveChatLabels(chatId: string, labels: string[]): Promise<boolean> {
  // Update local storage first
  const chats = getStoredWhatsAppConversations();
  const updated = chats.map((c) => (c.id === chatId ? { ...c, labels } : c));
  setStoredWhatsAppConversations(updated);

  if (typeof window !== 'undefined') {
    try {
      const direct = await fetch('http://127.0.0.1:3001/chat-labels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId, labels }),
      });
      if (direct.ok) return true;
    } catch {}
  }

  try {
    const res = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chatLabels', chatId, labels }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function formatWhatsAppDisplayPhone(phone: string, pushName?: string): string {
  if (!phone) return pushName ? `~${pushName}` : 'Pelanggan';
  const clean = phone.replace(/\D/g, '');
  if (phone.includes('@lid') || (clean.length > 13 && !clean.startsWith('62') && !clean.startsWith('60'))) {
    return pushName ? `~${pushName}` : `User WA (${clean.substring(0, 8)}...)`;
  }
  if (clean.startsWith('62')) {
    const rest = clean.substring(2);
    if (rest.length <= 4) return `+62 ${rest}`;
    if (rest.length <= 8) return `+62 ${rest.substring(0, 3)}-${rest.substring(3)}`;
    return `+62 ${rest.substring(0, 3)}-${rest.substring(3, 7)}-${rest.substring(7)}`;
  }
  if (clean.startsWith('60')) {
    const rest = clean.substring(2);
    if (rest.length <= 4) return `+60 ${rest}`;
    return `+60 ${rest.substring(0, 2)}-${rest.substring(2, 6)} ${rest.substring(6)}`;
  }
  if (clean.startsWith('65')) {
    const rest = clean.substring(2);
    return `+65 ${rest.substring(0, 4)} ${rest.substring(4)}`;
  }
  return pushName ? `~${pushName}` : `+${clean}`;
}

export async function disconnectLiveWhatsApp(): Promise<boolean> {
  try {
    const res = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disconnect' }),
    });
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}

export async function saveLiveBotConfig(config: Partial<WhatsAppBotConfig>): Promise<boolean> {
  try {
    const res = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'botConfig', ...config }),
    });
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}

// Generate fallback visual QR
export async function generateWhatsAppQRCode(): Promise<string> {
  const pairingSecret = `2@nauuvalstore_gateway_${Date.now()}_${Math.random().toString(36).substring(2, 9)},1Bwz==,7xP`;
  try {
    return await QRCode.toDataURL(pairingSecret, {
      width: 320,
      margin: 1.5,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  } catch (err) {
    console.error('Error generating WA QR:', err);
    return '';
  }
}

// Local Storage Fallback Helpers
export function getWhatsAppBotConfig(): WhatsAppBotConfig {
  if (typeof window === 'undefined') return DEFAULT_BOT_CONFIG;
  try {
    const raw = localStorage.getItem(LOCAL_WA_CONFIG_KEY);
    return raw ? { ...DEFAULT_BOT_CONFIG, ...JSON.parse(raw) } : DEFAULT_BOT_CONFIG;
  } catch {
    return DEFAULT_BOT_CONFIG;
  }
}

export function saveWhatsAppBotConfig(config: WhatsAppBotConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_WA_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error(err);
  }
}

export function getStoredWhatsAppStatus(): {
  status: WhatsAppConnectionStatus;
  connectedNumber?: string;
  connectedName?: string;
  connectedAt?: string;
} {
  if (typeof window === 'undefined') {
    return { status: 'SCAN_QR', connectedNumber: undefined };
  }
  try {
    const raw = localStorage.getItem(LOCAL_WA_STATUS_KEY);
    if (raw) return JSON.parse(raw);
    return { status: 'SCAN_QR', connectedNumber: undefined };
  } catch {
    return { status: 'SCAN_QR', connectedNumber: undefined };
  }
}

export function setStoredWhatsAppStatus(data: {
  status: WhatsAppConnectionStatus;
  connectedNumber?: string;
  connectedName?: string;
  connectedAt?: string;
}): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_WA_STATUS_KEY, JSON.stringify(data));
  } catch (err) {
    console.error(err);
  }
}

export function getStoredWhatsAppConversations(): WhatsAppConversation[] {
  if (typeof window === 'undefined') return INITIAL_CONVERSATIONS;
  try {
    const raw = localStorage.getItem(LOCAL_WA_CHATS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_WA_CHATS_KEY, JSON.stringify(INITIAL_CONVERSATIONS));
      return INITIAL_CONVERSATIONS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_CONVERSATIONS;
  }
}

export function setStoredWhatsAppConversations(chats: WhatsAppConversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_WA_CHATS_KEY, JSON.stringify(chats));
  } catch (err) {
    console.error(err);
  }
}

export function getStoredWhatsAppMessages(chatId: string): WhatsAppMessage[] {
  if (typeof window === 'undefined') return INITIAL_MESSAGES[chatId] || [];
  try {
    const raw = localStorage.getItem(LOCAL_WA_MSGS_KEY);
    const store: Record<string, WhatsAppMessage[]> = raw ? JSON.parse(raw) : INITIAL_MESSAGES;
    return store[chatId] || [];
  } catch {
    return INITIAL_MESSAGES[chatId] || [];
  }
}

export function saveStoredWhatsAppMessage(chatId: string, message: WhatsAppMessage): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LOCAL_WA_MSGS_KEY);
    const store: Record<string, WhatsAppMessage[]> = raw ? JSON.parse(raw) : INITIAL_MESSAGES;
    const current = store[chatId] || [];
    store[chatId] = [...current, message];
    localStorage.setItem(LOCAL_WA_MSGS_KEY, JSON.stringify(store));

    const chats = getStoredWhatsAppConversations();
    const updatedChats = chats.map((c) =>
      c.id === chatId
        ? {
            ...c,
            last_message: message.text,
            last_message_time: message.timestamp,
            unread_count: message.is_from_me ? c.unread_count : c.unread_count + 1,
          }
        : c
    );
    setStoredWhatsAppConversations(updatedChats);
  } catch (err) {
    console.error(err);
  }
}
