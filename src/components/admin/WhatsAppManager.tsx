'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  QrCode,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Power,
  Zap,
  Send,
  Phone,
  Paperclip,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Flame,
  ShieldCheck,
  Smartphone,
  ChevronRight,
  ChevronDown,
  Plus,
  Image as ImageIcon,
  Copy,
  Users,
  Terminal,
  Tag,
  Tags,
  Filter,
  User,
  X,
} from 'lucide-react';
import {
  WhatsAppConnectionStatus,
  WhatsAppConversation,
  WhatsAppMessage,
  WhatsAppBotConfig,
  OFFICIAL_WA_LABELS,
  WhatsAppLabel,
} from '@/types/whatsapp';
import { StoreSettings, LeadOrder } from '@/types';
import {
  getStoredWhatsAppStatus,
  setStoredWhatsAppStatus,
  generateWhatsAppQRCode,
  getWhatsAppBotConfig,
  saveWhatsAppBotConfig,
  getStoredWhatsAppConversations,
  getStoredWhatsAppMessages,
  saveStoredWhatsAppMessage,
  fetchLiveWhatsAppStatus,
  fetchLiveWhatsAppChats,
  fetchLiveWhatsAppMessages,
  sendLiveWhatsAppMessage,
  disconnectLiveWhatsApp,
  saveLiveBotConfig,
  updateLiveChatLabels,
  formatWhatsAppDisplayPhone,
} from '@/lib/whatsapp-service';

interface WhatsAppManagerProps {
  settings: StoreSettings;
  leads: LeadOrder[];
  onOpenNewLeadWithData: (data: { customer_name: string; wa_number: string; notes?: string }) => void;
  showNotify: (type: 'success' | 'error', message: string) => void;
}

export default function WhatsAppManager({
  settings,
  leads,
  onOpenNewLeadWithData,
  showNotify,
}: WhatsAppManagerProps) {
  // Connection state
  const [connectionStatus, setConnectionStatus] = useState<WhatsAppConnectionStatus>('GATEWAY_OFFLINE');
  const [isGatewayOnline, setIsGatewayOnline] = useState<boolean>(false);
  const [connectedNumber, setConnectedNumber] = useState<string>('6281234567890');
  const [qrCodeData, setQrCodeData] = useState<string>('');
  const [isGeneratingQr, setIsGeneratingQr] = useState<boolean>(false);

  // Bot Config state
  const [botConfig, setBotConfig] = useState<WhatsAppBotConfig>(getWhatsAppBotConfig());

  // Chat & Conversation state
  const [conversations, setConversations] = useState<WhatsAppConversation[]>(getStoredWhatsAppConversations());
  const [activeChatId, setActiveChatId] = useState<string>('chat_60123456789');
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [replyText, setReplyText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedLabelFilter, setSelectedLabelFilter] = useState<string>('ALL');
  const [isLabelPickerOpen, setIsLabelPickerOpen] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const labelPickerRef = useRef<HTMLDivElement>(null);

  // Close label picker when clicked outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (labelPickerRef.current && !labelPickerRef.current.contains(event.target as Node)) {
        setIsLabelPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live Gateway Status Polling
  useEffect(() => {
    let isMounted = true;

    const checkStatus = async () => {
      try {
        const live = await fetchLiveWhatsAppStatus();
        if (!isMounted) return;

        if (live.isGatewayRunning) {
          setIsGatewayOnline(true);
          setConnectionStatus(live.status);
          if (live.qr) setQrCodeData(live.qr);
          if (live.user) setConnectedNumber(live.user);
          if (live.botConfig) setBotConfig(live.botConfig);

          // Sync live chats if available
          const liveChats = await fetchLiveWhatsAppChats();
          if (isMounted && Array.isArray(liveChats) && liveChats.length > 0) {
            setConversations(liveChats);
          }
        } else {
          setIsGatewayOnline(false);
          setConnectionStatus('GATEWAY_OFFLINE');
        }
      } catch {
        if (isMounted) {
          setIsGatewayOnline(false);
          setConnectionStatus('GATEWAY_OFFLINE');
        }
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 3500);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Load messages when active chat changes or gateway updates
  useEffect(() => {
    if (!activeChatId) return;
    let isMounted = true;

    const loadMsgs = async () => {
      if (isGatewayOnline) {
        const liveMsgs = await fetchLiveWhatsAppMessages(activeChatId);
        if (isMounted && Array.isArray(liveMsgs) && liveMsgs.length > 0) {
          setMessages(liveMsgs);
          return;
        }
      }
      const localMsgs = getStoredWhatsAppMessages(activeChatId);
      if (isMounted) setMessages(localMsgs);
    };

    loadMsgs();
    const interval = setInterval(loadMsgs, 4000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeChatId, isGatewayOnline]);

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Generate QR handler
  const handleStartQRScan = async () => {
    setIsGeneratingQr(true);
    try {
      if (isGatewayOnline) {
        const live = await fetchLiveWhatsAppStatus();
        if (live.qr) setQrCodeData(live.qr);
        setConnectionStatus('SCAN_QR');
      } else {
        const qr = await generateWhatsAppQRCode();
        setQrCodeData(qr);
        setConnectionStatus('SCAN_QR');
      }
      showNotify('success', 'Kode QR siap discan');
    } catch (err) {
      console.error(err);
      showNotify('error', 'Gagal memuat QR Code WhatsApp');
    } finally {
      setIsGeneratingQr(false);
    }
  };

  // Simulate successful pairing (for testing without HP)
  const handleSimulatePairingSuccess = () => {
    setConnectionStatus('CONNECTED');
    const myNumber = settings.wa_number?.replace(/[^0-9]/g, '') || '6281234567890';
    setConnectedNumber(myNumber);
    setStoredWhatsAppStatus({
      status: 'CONNECTED',
      connectedNumber: myNumber,
      connectedName: `${settings.store_name} Official Bot`,
      connectedAt: new Date().toISOString(),
    });
    showNotify('success', 'WhatsApp Web berhasil terhubung (Simulasi)!');
  };

  // Disconnect handler
  const handleDisconnect = async () => {
    if (confirm('Putuskan koneksi WhatsApp Web? Bot otomatis tidak akan membalas pesan saat terputus.')) {
      if (isGatewayOnline) {
        await disconnectLiveWhatsApp();
      }
      setConnectionStatus('DISCONNECTED');
      setStoredWhatsAppStatus({ status: 'DISCONNECTED' });
      showNotify('success', 'Koneksi WhatsApp diputuskan.');
    }
  };

  // Toggle Bot Configs
  const handleToggleBot = async (key: keyof WhatsAppBotConfig) => {
    const updated = { ...botConfig, [key]: !botConfig[key] };
    setBotConfig(updated);
    saveWhatsAppBotConfig(updated);
    if (isGatewayOnline) {
      await saveLiveBotConfig(updated);
    }
    showNotify('success', 'Pengaturan bot WhatsApp disimpan!');
  };

  // Toggle WA Business Label for active chat
  const handleToggleChatLabel = async (labelId: string) => {
    if (!activeChat) return;
    const currentLabels = activeChat.labels || [];
    let updatedLabels: string[];

    if (currentLabels.includes(labelId)) {
      updatedLabels = currentLabels.filter((id) => id !== labelId);
    } else {
      updatedLabels = [...currentLabels, labelId];
    }

    // Update state
    setConversations((prev) =>
      prev.map((c) => (c.id === activeChatId ? { ...c, labels: updatedLabels } : c))
    );

    // Save to server & storage
    await updateLiveChatLabels(activeChatId, updatedLabels);

    const targetLabel = OFFICIAL_WA_LABELS.find((l) => l.id === labelId);
    if (currentLabels.includes(labelId)) {
      showNotify('success', `Label "${targetLabel?.name}" dihapus dari chat.`);
    } else {
      showNotify('success', `Label "${targetLabel?.name}" ditambahkan!`);
    }
  };

  // Send reply message
  const handleSendMessage = async (textToSend?: string, mediaUrl?: string) => {
    const text = textToSend || replyText.trim();
    if (!text && !mediaUrl) return;

    const currentChat = conversations.find((c) => c.id === activeChatId);
    if (!currentChat) return;

    const tempMsgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newMsg: WhatsAppMessage = {
      id: tempMsgId,
      chat_id: activeChatId,
      sender_name: settings.store_name?.toUpperCase() || 'NAUUVALSTORE',
      sender_number: connectedNumber,
      country_code: 'ID',
      text: text || (mediaUrl ? 'Foto QR Terkirim' : ''),
      media_url: mediaUrl,
      media_type: mediaUrl ? 'image' : undefined,
      is_from_me: true,
      timestamp: new Date().toISOString(),
      status: 'SENT',
    };

    // Optimistically update UI
    saveStoredWhatsAppMessage(activeChatId, newMsg);
    setMessages((prev) => [...prev, newMsg]);
    setReplyText('');

    // Update conversation list last message
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              last_message: newMsg.text,
              last_message_time: newMsg.timestamp,
            }
          : c
      )
    );

    // Kirim langsung via WhatsApp Gateway socket
    try {
      const res = await sendLiveWhatsAppMessage(
        currentChat.phone_number,
        text,
        mediaUrl,
        currentChat.jid
      );
      if (res && res.success) {
        showNotify('success', 'Pesan berhasil terkirim ke WhatsApp customer! ✓✓');
        setMessages((prev) =>
          prev.map((m) => (m.id === tempMsgId ? { ...m, status: 'DELIVERED' } : m))
        );
      } else {
        const errMsg = res?.error || 'WhatsApp belum terhubung atau nomor tidak valid.';
        showNotify('error', `⚠️ Pesan belum terkirim ke WA: ${errMsg}`);
      }
    } catch (err: any) {
      console.error('Error sending message via gateway:', err);
      showNotify(
        'error',
        '⚠️ Gagal mengirim ke WhatsApp: Pastikan "npm run wa" aktif di terminal.'
      );
    }
  };

  // Quick Action Buttons
  const sendDanaQr = () => {
    const qrUrl = settings.qr_dana_url || '/qris-dana.jpg';
    const caption =
      botConfig.qr_dana_caption ||
      '📦 PESANAN DIPROSES // NAUUVALSTORE\n\nSilakan scan QR DANA Bisnis (a.n Nauval Store) di atas untuk pembayaran via QRIS semua Bank & E-Wallet.\nSetelah transfer, kirimkan bukti transfer ya kak! 🙏';
    handleSendMessage(caption, qrUrl);
    showNotify('success', 'QR DANA Bisnis (a.n Nauval Store) terkirim ke customer!');
  };

  const sendGoPayQr = () => {
    const qrUrl = settings.qr_gopay_url || '/qris-gopay.jpg';
    const caption =
      botConfig.qr_gopay_caption ||
      '📦 CROSS-BORDER ORDER // NAUUVALSTORE (MALAYSIA & SINGAPORE)\n\nSilakan scan QR GoPay Merchant (a.n M. Nauval Piqhan Viyana, Gaming) di atas via DuitNow (Malaysia), NETS / PayNow (Singapore), atau PromptPay (Thailand).\nSetelah transfer, kirimkan screenshot bukti bayar ya kak! 🇲🇾 🇸🇬';
    handleSendMessage(caption, qrUrl);
    showNotify('success', 'QR GoPay Merchant (a.n M. Nauval Piqhan Viyana) terkirim ke customer!');
  };

  const sendQueueNotice = () => {
    const text =
      settings.msg_template_queued ||
      '👋 Halo kak! Pesanan Anda telah masuk dalam antrean kami (Status: PERLU DIPROSES). Mohon ditunggu ya, worker kami segera memproses akun Anda! ⏳';
    handleSendMessage(text);
    showNotify('success', 'Notifikasi antrean terkirim!');
  };

  const sendOnProcessNotice = () => {
    const text =
      settings.msg_template_on_process ||
      '🚀 UPDATE STATUS: Akun Roblox Anda saat ini SEDANG DALAM PROSES PENGERJAAN (ON PROCESS). PENTING: Mohon untuk TIDAK LOGIN selama proses joki berlangsung agar pengerjaan tidak terputus! ⚡';
    handleSendMessage(text);
    showNotify('success', 'Notifikasi On Process terkirim!');
  };

  const sendCompletedNotice = () => {
    const text =
      settings.msg_template_completed ||
      '🎉 JOKI SELESAI 100%! Pengerjaan joki Anda telah selesai dengan aman. Silakan login dan segera ganti password akun. Jangan lupa berikan ulasan di web kami ya kak: https://nauuvalstore.com 🔥';
    handleSendMessage(text);
    showNotify('success', 'Notifikasi joki selesai terkirim!');
  };

  // Helper flags
  const getFlag = (code: string) => {
    if (code === 'MY') return '🇲🇾';
    if (code === 'SG') return '🇸🇬';
    if (code === 'TH') return '🇹🇭';
    return '🇮🇩';
  };

  const activeChat = conversations.find((c) => c.id === activeChatId);

  // Filter conversations by search and selected label
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      // Search match (phone, name, pushName, or text)
      const matchesSearch =
        !searchQuery ||
        c.phone_number.includes(searchQuery) ||
        c.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.push_name && c.push_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        c.last_message.toLowerCase().includes(searchQuery.toLowerCase());

      // Label match
      const matchesLabel =
        selectedLabelFilter === 'ALL' || (c.labels && c.labels.includes(selectedLabelFilter));

      return matchesSearch && matchesLabel;
    });
  }, [conversations, searchQuery, selectedLabelFilter]);

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER & CONNECTION STATUS BANNER */}
      <div className="bg-[#232428] border border-[#2e3036] rounded-2xl p-5 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Status Details */}
          <div className="flex items-start sm:items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                connectionStatus === 'CONNECTED'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : connectionStatus === 'SCAN_QR'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              <Smartphone className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black font-mono uppercase text-white tracking-wide">
                  WhatsApp Web Gateway &amp; Bisnis
                </h2>
                {connectionStatus === 'CONNECTED' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    ONLINE &amp; TERHUBUNG
                  </span>
                ) : connectionStatus === 'SCAN_QR' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    MENUNGGU SCAN QR
                  </span>
                ) : connectionStatus === 'GATEWAY_OFFLINE' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-amber-400" />
                    GATEWAY SERVICE OFFLINE
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-mono font-bold">
                    TERPUTUS
                  </span>
                )}
              </div>

              <p className="text-xs text-zinc-400 mt-1 font-mono">
                {connectionStatus === 'CONNECTED' ? (
                  <>
                    Nomor Terhubung:{' '}
                    <strong className="text-white">+{connectedNumber}</strong> • Mode WhatsApp Web &amp; Label Bisnis Aktif
                  </>
                ) : connectionStatus === 'GATEWAY_OFFLINE' ? (
                  'Jalankan "npm run wa" di terminal atau klik tombol Buka QR di bawah'
                ) : (
                  'Scan QR Code dari WhatsApp di HP Anda untuk menghubungkan nomor toko'
                )}
              </p>
            </div>
          </div>

          {/* Connection Actions */}
          <div className="flex items-center gap-2 self-start lg:self-auto flex-wrap">
            <button
              onClick={() => {
                window.open(
                  'https://web.whatsapp.com',
                  'NauuvalStoreWAWeb',
                  'width=1100,height=850,menubar=no,toolbar=no,location=no,status=no'
                );
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-900/30"
              title="Buka WhatsApp Web resmi dalam jendela companion samping"
            >
              <ExternalLink className="w-3.5 h-3.5" /> 🚀 Buka WA Web Resmi (Dock Samping)
            </button>

            <a
              href="http://localhost:3001/qr"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl bg-[#1c1c21] hover:bg-[#252833] text-[#60a5fa] hover:text-white border border-[#2e3036] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Buka halaman QR standalone di port 3001"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Buka QR Standalone
            </a>

            {connectionStatus === 'CONNECTED' ? (
              <>
                <button
                  onClick={handleStartQRScan}
                  className="px-3.5 py-2 rounded-xl bg-[#1c1c21] hover:bg-[#2e3036] text-zinc-300 hover:text-white border border-[#2e3036] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Hubungkan nomor baru dengan scan QR ulang"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Ganti Nomor / Scan Ulang
                </button>
                <button
                  onClick={handleDisconnect}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" /> Putuskan
                </button>
              </>
            ) : (
              <button
                onClick={handleStartQRScan}
                disabled={isGeneratingQr}
                className="px-4 py-2 rounded-xl bg-[#3058ae] hover:bg-[#2563eb] text-white font-bold text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-[#3058ae]/25 transition-all cursor-pointer"
              >
                <QrCode className="w-4 h-4" /> Buka QR Scanner
              </button>
            )}
          </div>
        </div>

        {/* GUIDANCE CARD WHEN GATEWAY SERVICE IS OFFLINE */}
        {connectionStatus === 'GATEWAY_OFFLINE' && (
          <div className="mt-4 p-4 rounded-xl bg-[#18181d] border border-amber-500/30 text-amber-200">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-sm font-bold text-white uppercase font-mono flex items-center gap-2">
                    Langkah Mengaktifkan Koneksi WhatsApp HP:
                  </h4>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold">
                    Multi-Device Socket Engine
                  </span>
                </div>
                <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                  Agar QR Code diterima dan dikenali oleh menu <strong>&quot;Tautkan Perangkat&quot;</strong> di aplikasi WhatsApp HP, pastikan terminal menjalankan service Baileys:
                </p>
                <div className="mt-3 p-3 bg-[#131418] rounded-xl border border-[#2e3036] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="font-mono text-xs text-emerald-400 flex items-center gap-2">
                    <span className="text-zinc-500">$</span>
                    <span className="font-bold">npm run wa</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href="http://localhost:3001/qr"
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#3058ae] hover:bg-[#2563eb] text-white text-xs font-bold font-mono uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Buka QR Langsung (Port 3001)
                    </a>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText('npm run wa');
                        showNotify('success', 'Perintah disalin: npm run wa');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#232428] hover:bg-[#2e3036] text-white text-xs font-bold font-mono uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Salin Perintah
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2.5 flex-wrap gap-2 text-[11px] text-zinc-400 font-mono">
                  <span>💡 Begitu dijalankan, Anda bisa scan langsung dari terminal atau klik tombol Buka QR Langsung!</span>
                  <button
                    onClick={handleSimulatePairingSuccess}
                    className="text-xs text-blue-400 hover:text-blue-300 underline font-bold cursor-pointer"
                  >
                    Buka Mode Simulasi (Tanpa Scan HP) →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* QR Scanner Display Card (When SCAN_QR active or QR data is available) */}
        {(connectionStatus === 'SCAN_QR' || (qrCodeData && connectionStatus !== 'CONNECTED')) && (
          <div className="mt-5 pt-5 border-t border-[#2e3036] grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-[#18181c] border border-[#2e3036] rounded-2xl">
              {qrCodeData ? (
                <div className="p-3 bg-white rounded-xl shadow-2xl relative group">
                  <img src={qrCodeData} alt="WhatsApp Web Pairing QR" className="w-56 h-56 object-contain" />
                  <div className="absolute inset-0 bg-black/75 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <button
                      onClick={handleSimulatePairingSuccess}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                    >
                      ✓ Simulasi Sukses Scan
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-56 h-56 flex flex-col items-center justify-center text-zinc-500 text-xs gap-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#60a5fa]" />
                  <span>Mengambil QR Code Resmi dari WhatsApp...</span>
                </div>
              )}
              <span className="text-[10px] text-zinc-400 font-mono mt-2.5 text-center">
                {isGatewayOnline
                  ? '⚡ QR Code RESMI WhatsApp Multi-Device (Tersambung ke Server WA)'
                  : 'QR berubah otomatis setiap 60 detik demi keamanan'}
              </span>
            </div>

            <div className="md:col-span-7 space-y-3">
              <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
                Langkah Scan di WhatsApp HP:
              </h3>
              <ol className="list-decimal list-inside text-xs text-zinc-300 space-y-2 leading-relaxed">
                <li>Buka aplikasi <strong>WhatsApp</strong> di smartphone Anda.</li>
                <li>
                  Ketuk ikon <strong>Titik Tiga (Android)</strong> atau <strong>Pengaturan (iPhone)</strong>.
                </li>
                <li>
                  Pilih menu <strong>Perangkat Tertaut (Linked Devices)</strong> ➔ lalu ketuk <strong>Tautkan Perangkat</strong>.
                </li>
                <li>Arahkan kamera HP Anda ke kode QR di samping untuk memindai.</li>
              </ol>

              <div className="pt-2 flex items-center gap-2">
                <button
                  onClick={handleSimulatePairingSuccess}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4" /> Masuk via Mode Simulasi
                </button>
                <button
                  onClick={() => setConnectionStatus(isGatewayOnline ? 'CONNECTED' : 'GATEWAY_OFFLINE')}
                  className="px-3.5 py-2 rounded-xl bg-[#2e3036] hover:bg-[#383a42] text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Tutup Scanner
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. AUTOMATION RULES TOGGLE BAR */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Toggle A: Bot Auto-Reply */}
        <div
          onClick={() => handleToggleBot('is_bot_active')}
          className={`p-4 rounded-xl border flex items-center justify-between transition-all cursor-pointer select-none ${
            botConfig.is_bot_active
              ? 'bg-[#182333] border-[#3058ae] shadow-[0_0_20px_rgba(48,88,174,0.15)]'
              : 'bg-[#232428] border-[#2e3036]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                botConfig.is_bot_active ? 'bg-[#3058ae] text-white' : 'bg-[#1c1c21] text-zinc-500'
              }`}
            >
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">Bot Auto-Reply</span>
              <span className="text-[10px] text-zinc-400">Balas otomatis pesan customer</span>
            </div>
          </div>
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
              botConfig.is_bot_active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'
            }`}
          >
            {botConfig.is_bot_active ? 'ON' : 'OFF'}
          </span>
        </div>

        {/* Toggle B: Auto-Send QR by Country */}
        <div
          onClick={() => handleToggleBot('auto_send_qr')}
          className={`p-4 rounded-xl border flex items-center justify-between transition-all cursor-pointer select-none ${
            botConfig.auto_send_qr
              ? 'bg-[#182333] border-[#3058ae] shadow-[0_0_20px_rgba(48,88,174,0.15)]'
              : 'bg-[#232428] border-[#2e3036]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                botConfig.auto_send_qr ? 'bg-[#3058ae] text-white' : 'bg-[#1c1c21] text-zinc-500'
              }`}
            >
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">Auto-Kirim QR (Nomor HP)</span>
              <span className="text-[10px] text-zinc-400">Nauval Store (DANA) &amp; M. Nauval (GoPay)</span>
            </div>
          </div>
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
              botConfig.auto_send_qr ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'
            }`}
          >
            {botConfig.auto_send_qr ? 'ON' : 'OFF'}
          </span>
        </div>

        {/* Toggle C: Auto-Update Lead on Receipt */}
        <div
          onClick={() => handleToggleBot('auto_update_lead')}
          className={`p-4 rounded-xl border flex items-center justify-between transition-all cursor-pointer select-none ${
            botConfig.auto_update_lead
              ? 'bg-[#182333] border-[#3058ae] shadow-[0_0_20px_rgba(48,88,174,0.15)]'
              : 'bg-[#232428] border-[#2e3036]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                botConfig.auto_update_lead ? 'bg-[#3058ae] text-white' : 'bg-[#1c1c21] text-zinc-500'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">Auto-Sinkron ke Leads</span>
              <span className="text-[10px] text-zinc-400">Otomatis catat pesanan ke antrean</span>
            </div>
          </div>
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
              botConfig.auto_update_lead ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'
            }`}
          >
            {botConfig.auto_update_lead ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {/* 3. SPLIT PANEL: WHATSAPP WEB STYLE CONVERSATIONS & CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-[#232428] border border-[#2e3036] rounded-2xl overflow-hidden shadow-2xl min-h-[620px]">
        {/* LEFT: Conversation List (4 cols) */}
        <div className="lg:col-span-5 xl:col-span-4 border-r border-[#2e3036] flex flex-col bg-[#17181d]">
          {/* Top Search & Filter Bar */}
          <div className="p-3 border-b border-[#2e3036] space-y-2 bg-[#1b1c22]">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor HP atau pesan..."
                className="w-full px-3 py-2 pl-8 rounded-xl bg-[#131418] border border-[#2e3036] text-white text-xs outline-none focus:border-[#3058ae]"
              />
              <MessageSquare className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* WA Business Label Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
              <button
                onClick={() => setSelectedLabelFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono transition-colors shrink-0 cursor-pointer ${
                  selectedLabelFilter === 'ALL'
                    ? 'bg-[#3058ae] text-white'
                    : 'bg-[#232428] text-zinc-400 hover:text-white hover:bg-[#2e3036]'
                }`}
              >
                Semua ({conversations.length})
              </button>

              {OFFICIAL_WA_LABELS.map((label) => {
                const count = conversations.filter((c) => c.labels && c.labels.includes(label.id)).length;
                const isSelected = selectedLabelFilter === label.id;

                return (
                  <button
                    key={label.id}
                    onClick={() => setSelectedLabelFilter(isSelected ? 'ALL' : label.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all shrink-0 flex items-center gap-1 cursor-pointer border ${
                      isSelected
                        ? 'border-white text-white shadow-sm'
                        : 'border-transparent text-zinc-400 hover:text-white bg-[#1f2026]'
                    }`}
                    style={{
                      backgroundColor: isSelected ? `${label.color}33` : undefined,
                      borderColor: isSelected ? label.color : undefined,
                    }}
                  >
                    <span>{label.icon}</span>
                    <span>{label.name}</span>
                    {count > 0 && (
                      <span className="text-[9px] px-1 py-0.2 rounded-full bg-white/10 font-mono">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Contact List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#262830]">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 text-xs">
                <p>Tidak ada percakapan ditemukan.</p>
              </div>
            ) : (
              filteredConversations.map((chat) => {
                const isActive = chat.id === activeChatId;
                const flag = getFlag(chat.country_code);
                const displayPhone = formatWhatsAppDisplayPhone(chat.phone_number, chat.push_name);
                const activeLabels = OFFICIAL_WA_LABELS.filter(
                  (l) => chat.labels && chat.labels.includes(l.id)
                );

                return (
                  <div
                    key={chat.id}
                    onClick={() => setActiveChatId(chat.id)}
                    className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                      isActive ? 'bg-[#232630] border-l-4 border-[#3058ae]' : 'hover:bg-[#1c1d24]'
                    }`}
                  >
                    {/* Country Avatar / Default Avatar */}
                    <div className="w-10 h-10 rounded-full bg-[#272933] border border-[#343744] flex items-center justify-center shrink-0 text-lg relative">
                      {flag}
                      {chat.unread_count > 0 && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#3058ae] text-white font-bold text-[9px] flex items-center justify-center">
                          {chat.unread_count}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Name / Phone Number Header */}
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-bold text-white text-xs font-mono truncate">
                            {displayPhone}
                          </span>
                          {chat.push_name && (
                            <span className="text-[10px] text-zinc-400 truncate">
                              ~{chat.push_name}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                          {new Date(chat.last_message_time).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      {/* Last Message Snippet */}
                      <p className="text-[11px] text-zinc-400 truncate line-clamp-1 mb-1.5">
                        {chat.last_message || 'Belum ada pesan'}
                      </p>

                      {/* WA Business Label Badges on Chat Card */}
                      {activeLabels.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {activeLabels.map((lbl) => (
                            <span
                              key={lbl.id}
                              className="px-1.5 py-0.2 rounded text-[9px] font-bold font-mono tracking-tight flex items-center gap-0.5"
                              style={{
                                backgroundColor: `${lbl.color}25`,
                                color: lbl.color,
                                border: `1px solid ${lbl.color}40`,
                              }}
                            >
                              <span>{lbl.icon}</span>
                              <span>{lbl.name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Active Chat Thread (8 cols) */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between bg-[#14151b]">
          {activeChat ? (
            <>
              {/* Chat Header (WhatsApp Web style with Label Dropdown) */}
              <div className="p-3.5 px-5 border-b border-[#2e3036] bg-[#1e2027] flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#2a2c36] border border-[#383a48] flex items-center justify-center text-xl">
                    {getFlag(activeChat.country_code)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-white text-sm font-mono">
                        {formatWhatsAppDisplayPhone(activeChat.phone_number, activeChat.push_name)}
                      </h3>
                      {activeChat.push_name && (
                        <span className="text-xs text-zinc-400">
                          (~{activeChat.push_name})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-zinc-400 font-mono">
                      <span>{activeChat.country_code === 'MY' ? 'Malaysia (DuitNow/TNG)' : activeChat.country_code === 'SG' ? 'Singapore (NETS/PayNow)' : 'Indonesia (QRIS/Bank)'}</span>
                      <span>•</span>
                      <span className="text-emerald-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live Chat
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Header Actions: WA Web Link + Label Picker + Lead Shortcut */}
                <div className="flex items-center gap-2 relative flex-wrap">
                  {/* Shortcut to Open Chat in WA Web */}
                  <a
                    href={`https://web.whatsapp.com/send?phone=${activeChat.phone_number.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#292c36] hover:bg-[#343744] text-zinc-300 border border-[#3c4050] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Buka chat ini langsung di WhatsApp Web resmi"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Buka di WA Web</span>
                  </a>
                  {/* WA Business Label Dropdown Button */}
                  <div className="relative" ref={labelPickerRef}>
                    <button
                      onClick={() => setIsLabelPickerOpen(!isLabelPickerOpen)}
                      className="px-3 py-1.5 rounded-xl bg-[#292c36] hover:bg-[#343744] text-zinc-200 border border-[#3c4050] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Tag className="w-3.5 h-3.5 text-amber-400" />
                      <span>Label WA Bisnis</span>
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                    </button>

                    {/* Popover Dropdown for Labels */}
                    {isLabelPickerOpen && (
                      <div className="absolute right-0 top-full mt-2 w-56 bg-[#20222a] border border-[#343744] rounded-2xl p-2.5 shadow-2xl z-50 space-y-1">
                        <div className="text-[10px] font-mono text-zinc-400 px-2 py-1 uppercase tracking-wider font-bold border-b border-[#2e3036] mb-1">
                          Label WhatsApp Bisnis
                        </div>
                        {OFFICIAL_WA_LABELS.map((lbl) => {
                          const isAssigned = (activeChat.labels || []).includes(lbl.id);

                          return (
                            <button
                              key={lbl.id}
                              onClick={() => handleToggleChatLabel(lbl.id)}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors text-left cursor-pointer ${
                                isAssigned ? 'bg-[#2a2e3d] text-white' : 'text-zinc-300 hover:bg-[#282a35]'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: lbl.color }}
                                />
                                <span>{lbl.name}</span>
                              </div>
                              {isAssigned && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Quick Add Lead Button from this chat */}
                  <button
                    onClick={() => {
                      onOpenNewLeadWithData({
                        customer_name: activeChat.push_name || formatWhatsAppDisplayPhone(activeChat.phone_number),
                        wa_number: activeChat.phone_number,
                        notes: `Customer WhatsApp (${formatWhatsAppDisplayPhone(activeChat.phone_number, activeChat.push_name)}): "${activeChat.last_message}"`,
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#3058ae] hover:bg-[#2563eb] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Buat Lead
                  </button>
                </div>
              </div>

              {/* Quick Action Pill Bar */}
              <div className="p-2 px-4 bg-[#181920] border-b border-[#272933] flex items-center gap-1.5 overflow-x-auto text-[11px] no-scrollbar">
                <span className="text-zinc-500 font-bold uppercase text-[9px] font-mono shrink-0 mr-1">
                  Kirim Cepat:
                </span>
                <button
                  onClick={sendDanaQr}
                  className="px-2.5 py-1 rounded-lg bg-[#22242e] hover:bg-[#3058ae] text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap font-medium"
                >
                  💳 QR DANA (Nauval Store)
                </button>
                <button
                  onClick={sendGoPayQr}
                  className="px-2.5 py-1 rounded-lg bg-[#22242e] hover:bg-[#3058ae] text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap font-medium"
                >
                  🌐 QR GoPay (M. Nauval)
                </button>
                <button
                  onClick={sendQueueNotice}
                  className="px-2.5 py-1 rounded-lg bg-[#22242e] hover:bg-amber-600/40 text-amber-300 transition-colors cursor-pointer whitespace-nowrap font-medium"
                >
                  ⏳ Info Antrean
                </button>
                <button
                  onClick={sendOnProcessNotice}
                  className="px-2.5 py-1 rounded-lg bg-[#22242e] hover:bg-blue-600/40 text-blue-300 transition-colors cursor-pointer whitespace-nowrap font-medium"
                >
                  🚀 Info On Process
                </button>
                <button
                  onClick={sendCompletedNotice}
                  className="px-2.5 py-1 rounded-lg bg-[#22242e] hover:bg-emerald-600/40 text-emerald-300 transition-colors cursor-pointer whitespace-nowrap font-medium"
                >
                  ✅ Info Selesai
                </button>
              </div>

              {/* Chat Messages Body */}
              <div className="flex-1 p-5 overflow-y-auto space-y-3.5 max-h-[440px] bg-gradient-to-b from-[#121318] to-[#0f1014]">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-xs text-center py-12">
                    <p>Belum ada riwayat pesan.</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.is_from_me ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl p-3 text-xs leading-relaxed shadow-md ${
                            m.is_from_me
                              ? 'bg-[#3058ae] text-white rounded-br-none'
                              : 'bg-[#22242d] text-zinc-200 border border-[#2d303c] rounded-bl-none'
                          }`}
                        >
                          {/* Media image preview if sent */}
                          {m.media_url && (
                            <div className="mb-2 rounded-xl overflow-hidden bg-black/40 border border-white/10 max-w-[220px]">
                              <img src={m.media_url} alt="Attachment" className="w-full h-auto object-cover" />
                            </div>
                          )}

                          <p className="whitespace-pre-wrap">{m.text}</p>

                          <div
                            className={`flex items-center justify-end gap-1 text-[9px] mt-1.5 ${
                              m.is_from_me ? 'text-blue-200' : 'text-zinc-500'
                            }`}
                          >
                            <span>
                              {new Date(m.timestamp).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {m.is_from_me && (
                              <span>
                                {m.status === 'READ' ? (
                                  <CheckCheck className="w-3 h-3 text-sky-300 inline" />
                                ) : (
                                  <Check className="w-3 h-3 text-blue-200 inline" />
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Reply Input Bar */}
              <div className="p-3 border-t border-[#2e3036] bg-[#1a1b22] flex items-center gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendMessage();
                  }}
                  placeholder="Ketik balasan pesan ke customer..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#121318] border border-[#2e3036] text-white text-xs outline-none focus:border-[#3058ae]"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!replyText.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#3058ae] hover:bg-[#2563eb] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Kirim
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-500">
              <MessageSquare className="w-12 h-12 mb-2 text-zinc-600" />
              <p className="text-sm font-semibold text-zinc-400">Pilih salah satu chat di sebelah kiri</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
