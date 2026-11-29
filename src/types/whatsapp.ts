export type WhatsAppConnectionStatus = 'GATEWAY_OFFLINE' | 'DISCONNECTED' | 'SCAN_QR' | 'CONNECTING' | 'CONNECTED';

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
  phone_number: string;
  customer_name: string;
  country_code: 'ID' | 'MY' | 'SG' | 'TH' | 'OTHER';
  last_message: string;
  last_message_time: string;
  unread_count: number;
  avatar_url?: string;
  associated_lead_id?: string;
}

export interface WhatsAppBotConfig {
  is_bot_active: boolean;
  auto_send_qr: boolean;
  auto_update_lead: boolean;
  greeting_text: string;
  qr_dana_caption: string;
  qr_gopay_caption: string;
}
