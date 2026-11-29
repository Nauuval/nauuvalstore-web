export type WhatsAppConnectionStatus = 'GATEWAY_OFFLINE' | 'DISCONNECTED' | 'SCAN_QR' | 'CONNECTING' | 'CONNECTED';

export interface WhatsAppLabel {
  id: string;
  name: string;
  color: string; // Hex color code
  textColor?: string;
  icon?: string;
}

export const OFFICIAL_WA_LABELS: WhatsAppLabel[] = [
  { id: 'new_customer', name: 'Pelanggan Baru', color: '#3b82f6', textColor: '#dbeafe', icon: '👤' },
  { id: 'new_order', name: 'Pesanan Baru', color: '#eab308', textColor: '#fef08a', icon: '🛒' },
  { id: 'waiting_payment', name: 'Menunggu Bayar', color: '#a855f7', textColor: '#f3e8ff', icon: '⏳' },
  { id: 'paid', name: 'Terbayar / Lunas', color: '#22c55e', textColor: '#dcfce7', icon: '💳' },
  { id: 'queued', name: 'Perlu Diproses', color: '#f97316', textColor: '#ffedd5', icon: '📦' },
  { id: 'on_process', name: 'Sedang Dijoki', color: '#06b6d4', textColor: '#cffafe', icon: '⚡' },
  { id: 'completed', name: 'Selesai', color: '#10b981', textColor: '#d1fae5', icon: '✅' },
  { id: 'refund', name: 'Batal / Refund', color: '#ef4444', textColor: '#fee2e2', icon: '❌' },
];

export interface WhatsAppMessage {
  id: string;
  chat_id: string;
  sender_name: string;
  sender_number: string;
  country_code: 'ID' | 'MY' | 'SG' | 'TH' | 'OTHER';
  text: string;
  media_url?: string;
  media_type?: 'image' | 'document' | 'audio';
  is_from_me: boolean;
  timestamp: string;
  status: 'SENT' | 'DELIVERED' | 'READ';
}

export interface WhatsAppConversation {
  id: string;
  jid?: string;
  phone_number: string;
  customer_name: string; // If unsaved, shows formatted phone number e.g. +62 812-3456-7890
  push_name?: string; // WhatsApp profile name set by customer (e.g. "Bintang", "Amirul")
  is_saved_contact?: boolean; // false if not in phone address book
  country_code: 'ID' | 'MY' | 'SG' | 'TH' | 'OTHER';
  last_message: string;
  last_message_time: string;
  unread_count: number;
  avatar_url?: string;
  associated_lead_id?: string;
  labels?: string[]; // Array of label IDs e.g. ['new_customer', 'queued']
}

export interface WhatsAppBotConfig {
  is_bot_active: boolean;
  auto_send_qr: boolean;
  auto_update_lead: boolean;
  greeting_text: string;
  qr_dana_caption: string;
  qr_gopay_caption: string;
}
