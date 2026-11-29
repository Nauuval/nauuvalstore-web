'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Users,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Zap,
  Check,
  Trash2,
  Edit2,
  Send,
  MessageCircle,
  ExternalLink,
  Sparkles,
  Phone,
  Flame,
  ArrowRight,
  ShieldAlert,
  CreditCard,
  ChevronDown,
  Copy,
  X
} from 'lucide-react';
import { LeadOrder, LeadStatus, Product, ProductCategory, StoreSettings } from '@/types';
import {
  detectCountryFromPhone,
  formatCleanInternationalPhone,
  buildLeadNotificationMessage,
  buildPaymentInvoiceMessage,
  buildWhatsAppNotificationUrl,
  formatRupiah,
} from '@/lib/store-service';

interface LeadsManagerProps {
  leads: LeadOrder[];
  products: Product[];
  settings: StoreSettings;
  onSaveLead: (lead: Partial<LeadOrder> & {
    customer_name: string;
    wa_number: string;
    service_name: string;
    price: number;
  }) => Promise<void>;
  onDeleteLead: (id: string) => Promise<void>;
  onUpdateStatus: (id: string, status: LeadStatus, openWhatsApp?: boolean) => Promise<void>;
  onOpenTestimonialGenerator: (lead: LeadOrder) => void;
  showNotify: (type: 'success' | 'error', message: string) => void;
  initialLeadPrefill?: Partial<LeadOrder> | null;
  onClearInitialLeadPrefill?: () => void;
}

const CATEGORIES: ProductCategory[] = [
  'JOKI FISCH',
  'JOKI BLOX FRUIT',
  'KEBUTUHAN FISCH',
  'KEBUTUHAN BLOX FRUIT',
];

export default function LeadsManager({
  leads,
  products,
  settings,
  onSaveLead,
  onDeleteLead,
  onUpdateStatus,
  onOpenTestimonialGenerator,
  showNotify,
  initialLeadPrefill,
  onClearInitialLeadPrefill,
}: LeadsManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LeadStatus>('ALL');
  const [countryFilter, setCountryFilter] = useState<'ALL' | 'ID' | 'MY' | 'SG' | 'OTHER'>('ALL');

  // Modal State for Manual Lead Form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Partial<LeadOrder> | null>(null);
  const [selectedProductPreset, setSelectedProductPreset] = useState<string>('');
  const [activeWaDropdownId, setActiveWaDropdownId] = useState<string | null>(null);
  const waDropdownRef = useRef<HTMLDivElement>(null);

  // Close WA dropdown when clicked outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (waDropdownRef.current && !waDropdownRef.current.contains(event.target as Node)) {
        setActiveWaDropdownId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle external prefill from WhatsApp chat
  useEffect(() => {
    if (initialLeadPrefill) {
      setSelectedProductPreset('');
      setEditingLead({
        customer_name: initialLeadPrefill.customer_name || '',
        wa_number: initialLeadPrefill.wa_number || '',
        service_name: initialLeadPrefill.service_name || '',
        category: initialLeadPrefill.category || 'JOKI FISCH',
        price: initialLeadPrefill.price || 35000,
        currency: initialLeadPrefill.currency || 'IDR',
        status: initialLeadPrefill.status || 'QUEUED',
        is_repeat_customer: initialLeadPrefill.is_repeat_customer || false,
        roblox_username: initialLeadPrefill.roblox_username || '',
        notes: initialLeadPrefill.notes || '',
        notify_customer: true,
      });
      setIsModalOpen(true);
      if (onClearInitialLeadPrefill) {
        onClearInitialLeadPrefill();
      }
    }
  }, [initialLeadPrefill, onClearInitialLeadPrefill]);

  // Status metrics
  const queuedCount = useMemo(() => leads.filter((l) => l.status === 'QUEUED').length, [leads]);
  const onProcessCount = useMemo(() => leads.filter((l) => l.status === 'ON_PROCESS').length, [leads]);
  const completedCount = useMemo(() => leads.filter((l) => l.status === 'COMPLETED').length, [leads]);
  const pendingCount = useMemo(() => leads.filter((l) => l.status === 'PENDING').length, [leads]);

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      // Search
      const matchSearch =
        !searchQuery ||
        l.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.wa_number.includes(searchQuery) ||
        l.service_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.roblox_username && l.roblox_username.toLowerCase().includes(searchQuery.toLowerCase()));

      // Status Filter
      const matchStatus = statusFilter === 'ALL' || l.status === statusFilter;

      // Country Filter
      const matchCountry = countryFilter === 'ALL' || l.country_code === countryFilter;

      return matchSearch && matchStatus && matchCountry;
    });
  }, [leads, searchQuery, statusFilter, countryFilter]);

  // Open modal for new lead
  const openNewLeadModal = () => {
    setSelectedProductPreset('');
    setEditingLead({
      customer_name: '',
      wa_number: '',
      service_name: '',
      category: 'JOKI FISCH',
      price: 35000,
      currency: 'IDR',
      status: 'QUEUED',
      is_repeat_customer: false,
      roblox_username: '',
      notes: '',
      notify_customer: true,
    });
    setIsModalOpen(true);
  };

  // Open modal for editing
  const openEditLeadModal = (lead: LeadOrder) => {
    setSelectedProductPreset('');
    setEditingLead(lead);
    setIsModalOpen(true);
  };

  // Handle Preset Product Select
  const handleProductPresetChange = (prodId: string) => {
    setSelectedProductPreset(prodId);
    if (!prodId) return;
    const p = products.find((item) => item.id === prodId);
    if (p && editingLead) {
      setEditingLead({
        ...editingLead,
        service_name: p.name,
        category: p.category,
        price: p.price,
      });
    }
  };

  // Auto-detect country flag helper
  const getCountryBadge = (code: string) => {
    if (code === 'MY') return { flag: '🇲🇾', label: 'Malaysia', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' };
    if (code === 'SG') return { flag: '🇸🇬', label: 'Singapura', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' };
    if (code === 'TH') return { flag: '🇹🇭', label: 'Thailand', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' };
    return { flag: '🇮🇩', label: 'Indonesia', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' };
  };

  const getStatusBadge = (status: LeadStatus) => {
    switch (status) {
      case 'QUEUED':
        return {
          label: 'Perlu Diproses',
          desc: 'Dalam Antrean',
          color: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
          dot: 'bg-amber-400 animate-pulse',
        };
      case 'ON_PROCESS':
        return {
          label: 'On Process',
          desc: 'Sedang Dijoki',
          color: 'bg-blue-500/15 border-blue-500/40 text-blue-300',
          dot: 'bg-blue-400 animate-pulse',
        };
      case 'COMPLETED':
        return {
          label: 'Selesai',
          desc: '100% Beres',
          color: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
          dot: 'bg-emerald-400',
        };
      case 'CANCELLED':
        return {
          label: 'Dibatalkan',
          desc: 'Batal',
          color: 'bg-rose-500/15 border-rose-500/30 text-rose-300',
          dot: 'bg-rose-400',
        };
      default:
        return {
          label: 'Menunggu Bayar',
          desc: 'Pending',
          color: 'bg-zinc-500/15 border-zinc-500/30 text-zinc-300',
          dot: 'bg-zinc-400',
        };
    }
  };

  // Submit manual form
  const handleSaveLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead?.customer_name || !editingLead?.wa_number || !editingLead?.service_name) {
      showNotify('error', 'Mohon lengkapi nama customer, nomor WA, dan layanan joki.');
      return;
    }

    try {
      const country = detectCountryFromPhone(editingLead.wa_number);
      const currency = editingLead.currency || (country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR');

      await onSaveLead({
        ...editingLead,
        customer_name: editingLead.customer_name.trim(),
        wa_number: editingLead.wa_number.trim(),
        country_code: country,
        service_name: editingLead.service_name.trim(),
        category: editingLead.category || 'JOKI FISCH',
        price: Number(editingLead.price) || 0,
        currency,
        status: editingLead.status || 'QUEUED',
      });

      setIsModalOpen(false);
      showNotify('success', 'Lead / pesanan berhasil disimpan!');

      // If notify checked, offer quick WA launch
      if (editingLead.notify_customer) {
        const fullLead: LeadOrder = {
          id: editingLead.id || `lead_${Date.now()}`,
          customer_name: editingLead.customer_name,
          wa_number: editingLead.wa_number,
          country_code: country,
          service_name: editingLead.service_name,
          category: editingLead.category || 'JOKI FISCH',
          price: Number(editingLead.price) || 0,
          currency,
          status: editingLead.status || 'QUEUED',
          roblox_username: editingLead.roblox_username,
          created_at: new Date().toISOString(),
        };
        let msg = '';
        if (fullLead.status === 'PENDING') {
          msg = buildPaymentInvoiceMessage(fullLead, settings);
        } else {
          msg = buildLeadNotificationMessage(fullLead, fullLead.status, settings);
        }
        const waUrl = buildWhatsAppNotificationUrl(fullLead, msg);
        window.open(waUrl, '_blank');
      }
    } catch (err) {
      console.error(err);
      showNotify('error', 'Gagal menyimpan lead.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Fast Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white uppercase font-mono tracking-tight flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#60a5fa]" />
            Leads & Antrean Joki ({leads.length})
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Manajemen antrean pesanan, notifikasi otomatis WhatsApp, dan histori customer
          </p>
        </div>

        <button
          onClick={openNewLeadModal}
          className="px-4 py-2.5 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-bold text-xs uppercase tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-[#3058ae]/25 transition-all hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tambah Order / Lead Manual
        </button>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Antrean / Perlu Diproses */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'QUEUED' ? 'ALL' : 'QUEUED')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'QUEUED'
              ? 'bg-[#2a2416] border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
              : 'bg-[#232428] border-[#2e3036] hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 font-mono flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Perlu Diproses
            </span>
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          </div>
          <div className="text-2xl font-black text-white font-mono">{queuedCount}</div>
          <p className="text-[10px] text-zinc-400 mt-1">Sudah bayar, siap dikerjakan</p>
        </div>

        {/* On Process / Sedang Joki */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'ON_PROCESS' ? 'ALL' : 'ON_PROCESS')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'ON_PROCESS'
              ? 'bg-[#16233b] border-blue-500 shadow-[0_0_20px_rgba(48,88,174,0.2)]'
              : 'bg-[#232428] border-[#2e3036] hover:border-blue-500/50'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400 font-mono flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" /> Sedang Dijoki
            </span>
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          </div>
          <div className="text-2xl font-black text-white font-mono">{onProcessCount}</div>
          <p className="text-[10px] text-zinc-400 mt-1">Akun sedang diproses worker</p>
        </div>

        {/* Selesai / Completed */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'COMPLETED' ? 'ALL' : 'COMPLETED')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'COMPLETED'
              ? 'bg-[#14291e] border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
              : 'bg-[#232428] border-[#2e3036] hover:border-emerald-500/50'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 font-mono flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> Selesai (Done)
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">{completedCount}</div>
          <p className="text-[10px] text-zinc-400 mt-1">Siap dijadikan testimoni web</p>
        </div>

        {/* Menunggu Bayar / Pending */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            statusFilter === 'PENDING'
              ? 'bg-[#252528] border-zinc-400'
              : 'bg-[#232428] border-[#2e3036] hover:border-zinc-500'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 font-mono">
              Menunggu Bayar
            </span>
          </div>
          <div className="text-2xl font-black text-white font-mono">{pendingCount}</div>
          <p className="text-[10px] text-zinc-400 mt-1">Tanya-tanya / belum bayar</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#232428] p-3 rounded-2xl border border-[#2e3036]">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, no. WA, layanan, username Roblox..."
            className="w-full pl-9 pr-3 py-2 bg-[#1c1c21] rounded-xl text-xs text-white border border-[#2e3036] focus:border-[#3058ae] outline-none"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {/* Country Filter */}
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value as any)}
            className="px-3 py-2 bg-[#1c1c21] rounded-xl text-xs text-zinc-300 border border-[#2e3036] focus:border-[#3058ae] outline-none cursor-pointer"
          >
            <option value="ALL">🌐 Semua Negara</option>
            <option value="ID">🇮🇩 Indonesia</option>
            <option value="MY">🇲🇾 Malaysia</option>
            <option value="SG">🇸🇬 Singapura</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-[#1c1c21] rounded-xl text-xs text-zinc-300 border border-[#2e3036] focus:border-[#3058ae] outline-none cursor-pointer"
          >
            <option value="ALL">⚡ Semua Status</option>
            <option value="QUEUED">⏳ Perlu Diproses (Antrean)</option>
            <option value="ON_PROCESS">🚀 Sedang Dijoki</option>
            <option value="COMPLETED">🟢 Selesai</option>
            <option value="PENDING">⚪ Menunggu Bayar</option>
          </select>
        </div>
      </div>

      {/* Leads Table / Card List */}
      <div className="bg-[#232428] border border-[#2e3036] rounded-2xl overflow-hidden shadow-xl">
        {filteredLeads.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Users className="w-10 h-10 text-zinc-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-zinc-300">Belum ada data pesanan / lead</p>
            <p className="text-xs text-zinc-500 mt-1">
              {searchQuery ? 'Coba ubah kata kunci pencarian Anda' : 'Klik tombol Tambah Order Manual di atas untuk memulai'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#2e3036] bg-[#1a1a1e] text-[10px] font-bold text-zinc-400 font-mono uppercase tracking-wider">
                  <th className="py-3 px-4">Customer & Kontak</th>
                  <th className="py-3 px-4">Layanan & Nominal</th>
                  <th className="py-3 px-4">Status Antrean</th>
                  <th className="py-3 px-4">Roblox & Catatan</th>
                  <th className="py-3 px-4 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2e3036]/60">
                {filteredLeads.map((lead) => {
                  const country = getCountryBadge(lead.country_code);
                  const statusInfo = getStatusBadge(lead.status);

                  return (
                    <tr key={lead.id} className="hover:bg-[#282a30] transition-colors group">
                      {/* Customer Info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2.5">
                          <span className="text-base leading-none mt-0.5" title={country.label}>
                            {country.flag}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-white text-xs">{lead.customer_name}</span>
                              {lead.is_repeat_customer && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold flex items-center gap-0.5">
                                  <Flame className="w-2.5 h-2.5" /> Langganan
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-400 font-mono mt-0.5 flex items-center gap-1.5">
                              <span>+{lead.wa_number}</span>
                              <span className="text-zinc-600">•</span>
                              <span className="text-[10px] text-zinc-500">
                                {new Date(lead.created_at).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Layanan & Nominal */}
                      <td className="py-3.5 px-4">
                        <div>
                          <span className="font-semibold text-zinc-200 block">{lead.service_name}</span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono font-bold text-[#60a5fa]">
                              {lead.price_formatted || formatRupiah(lead.price)}
                            </span>
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#1c1c21] text-zinc-400 border border-[#2e3036] uppercase font-mono">
                              {lead.category}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono border flex items-center gap-1.5 whitespace-nowrap ${statusInfo.color}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                            {statusInfo.label}
                          </span>
                        </div>
                      </td>

                      {/* Roblox Username & Notes */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <div>
                          {lead.roblox_username ? (
                            <span className="font-mono text-[11px] text-zinc-300 bg-[#1a1b20] px-2 py-0.5 rounded border border-[#2e3036] inline-block truncate max-w-full">
                              🎮 {lead.roblox_username}
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-500">-</span>
                          )}
                          {lead.notes && (
                            <p className="text-[10px] text-zinc-400 mt-1 truncate" title={lead.notes}>
                              {lead.notes}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Aksi Cepat */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {/* Quick Workflow Action Buttons */}
                          {lead.status === 'QUEUED' && (
                            <button
                              onClick={() => onUpdateStatus(lead.id, 'ON_PROCESS', true)}
                              className="px-2.5 py-1 rounded-lg bg-[#3058ae] hover:bg-[#2563eb] text-white text-[11px] font-bold flex items-center gap-1 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                              title="Ubah status ke On Process & langsung buka WhatsApp customer"
                            >
                              <Zap className="w-3 h-3" /> Mulai Joki
                            </button>
                          )}

                          {lead.status === 'ON_PROCESS' && (
                            <button
                              onClick={() => onUpdateStatus(lead.id, 'COMPLETED', true)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                              title="Tandai Selesai & langsung kirim notifikasi selesai ke WA customer"
                            >
                              <Check className="w-3 h-3" /> Joki Selesai
                            </button>
                          )}

                          {lead.status === 'COMPLETED' && (
                            <button
                              onClick={() => onOpenTestimonialGenerator(lead)}
                              className="px-2.5 py-1 rounded-lg bg-[#2a2416] hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-[11px] font-bold flex items-center gap-1 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                              title="Buka Generator Kartu Testimoni dengan nama & layanan customer ini"
                            >
                              <Sparkles className="w-3 h-3 text-amber-400" /> Buat Testi
                            </button>
                          )}

                          {/* 1-Click WhatsApp Notification Center Popover */}
                          <div className="relative" ref={activeWaDropdownId === lead.id ? waDropdownRef : undefined}>
                            <button
                              onClick={() => setActiveWaDropdownId(activeWaDropdownId === lead.id ? null : lead.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shadow-sm"
                              title="Kirim pesan otomatis via WhatsApp resmi"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Notif WA</span>
                              <ChevronDown className="w-3 h-3 text-emerald-400/80" />
                            </button>

                            {activeWaDropdownId === lead.id && (
                              <div className="absolute right-0 top-full mt-1.5 w-64 bg-[#181920] border border-[#2e3036] rounded-xl p-2 shadow-2xl z-50 text-left space-y-1 animate-in fade-in zoom-in-95 duration-100">
                                <div className="text-[10px] font-mono text-zinc-400 px-2 py-1 font-bold border-b border-[#272933] uppercase flex items-center justify-between">
                                  <span>PILIH NOTIFIKASI WA</span>
                                  <span className="text-emerald-400">+{lead.wa_number}</span>
                                </div>

                                {/* Option 1: Kirim Tagihan / QRIS */}
                                <button
                                  onClick={() => {
                                    const msg = buildPaymentInvoiceMessage(lead, settings);
                                    const waUrl = buildWhatsAppNotificationUrl(lead, msg);
                                    window.open(waUrl, '_blank');
                                    setActiveWaDropdownId(null);
                                    showNotify('success', 'Membuka WA: Pesan Tagihan & QRIS siap dikirim!');
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-200 hover:bg-[#252833] flex items-center gap-2 cursor-pointer transition-colors text-left"
                                >
                                  <CreditCard className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <span className="block font-bold text-white text-[11px]">Tagihan &amp; QRIS Pembayaran</span>
                                    <span className="text-[10px] text-zinc-400 block truncate">
                                      {lead.country_code === 'MY' || lead.country_code === 'SG' ? 'QR GoPay Merchant (MY/SG)' : 'QR DANA Bisnis (ID)'}
                                    </span>
                                  </div>
                                </button>

                                {/* Option 2: Info Antrean (QUEUED) */}
                                <button
                                  onClick={() => {
                                    const msg = buildLeadNotificationMessage(lead, 'QUEUED', settings);
                                    const waUrl = buildWhatsAppNotificationUrl(lead, msg);
                                    window.open(waUrl, '_blank');
                                    setActiveWaDropdownId(null);
                                    showNotify('success', 'Membuka WA: Info antrean siap dikirim!');
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-200 hover:bg-[#252833] flex items-center gap-2 cursor-pointer transition-colors text-left"
                                >
                                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <span className="block font-bold text-white text-[11px]">Info: Masuk Antrean</span>
                                    <span className="text-[10px] text-zinc-400 block truncate">Status Perlu Diproses</span>
                                  </div>
                                </button>

                                {/* Option 3: Info Sedang Dijoki (ON_PROCESS) */}
                                <button
                                  onClick={() => {
                                    const msg = buildLeadNotificationMessage(lead, 'ON_PROCESS', settings);
                                    const waUrl = buildWhatsAppNotificationUrl(lead, msg);
                                    window.open(waUrl, '_blank');
                                    setActiveWaDropdownId(null);
                                    showNotify('success', 'Membuka WA: Info proses joki siap dikirim!');
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-200 hover:bg-[#252833] flex items-center gap-2 cursor-pointer transition-colors text-left"
                                >
                                  <Zap className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <span className="block font-bold text-white text-[11px]">Info: Sedang Dijoki</span>
                                    <span className="text-[10px] text-zinc-400 block truncate">Peringatan dilarang login</span>
                                  </div>
                                </button>

                                {/* Option 4: Info Joki Selesai (COMPLETED) */}
                                <button
                                  onClick={() => {
                                    const msg = buildLeadNotificationMessage(lead, 'COMPLETED', settings);
                                    const waUrl = buildWhatsAppNotificationUrl(lead, msg);
                                    window.open(waUrl, '_blank');
                                    setActiveWaDropdownId(null);
                                    showNotify('success', 'Membuka WA: Info joki selesai siap dikirim!');
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-200 hover:bg-[#252833] flex items-center gap-2 cursor-pointer transition-colors text-left"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <span className="block font-bold text-white text-[11px]">Info: Joki Selesai 100%</span>
                                    <span className="text-[10px] text-zinc-400 block truncate">Ganti pass &amp; minta review</span>
                                  </div>
                                </button>

                                {/* Option 5: Chat Langsung */}
                                <div className="border-t border-[#272933] pt-1 mt-1">
                                  <button
                                    onClick={() => {
                                      const cleanPhone = formatCleanInternationalPhone(lead.wa_number);
                                      window.open(`https://wa.me/${cleanPhone}`, '_blank');
                                      setActiveWaDropdownId(null);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-[#252833] flex items-center gap-2 cursor-pointer transition-colors text-left"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                    <span>Buka Chat Kosong (Bebas)</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Edit Lead */}
                          <button
                            onClick={() => openEditLeadModal(lead)}
                            className="p-1.5 rounded-lg bg-[#1e2026] hover:bg-[#252830] text-zinc-300 hover:text-white border border-[#2e3036] transition-colors cursor-pointer"
                            title="Edit data pesanan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Lead */}
                          <button
                            onClick={() => {
                              if (confirm(`Hapus data pesanan dari "${lead.customer_name}"?`)) {
                                onDeleteLead(lead.id);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-[#1e2026] hover:bg-rose-950/40 text-zinc-400 hover:text-rose-400 border border-[#2e3036] transition-colors cursor-pointer"
                            title="Hapus data pesanan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Tambah / Edit Lead Manual */}
      {isModalOpen && editingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#1c1c21] border border-[#2e3036] shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e3036] bg-[#232428]">
              <h3 className="text-base font-bold font-mono uppercase text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#60a5fa]" />
                {editingLead.id ? 'Edit Data Lead / Pesanan' : 'Tambah Order / Lead Manual'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-[#1a1b20] hover:bg-[#2a2c35] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLeadSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {/* Customer Name & WA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Nama Customer: *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingLead.customer_name || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, customer_name: e.target.value })}
                    placeholder="Contoh: Farhan / Amirul"
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono flex items-center justify-between">
                    <span>No. WhatsApp: *</span>
                    {editingLead.wa_number && (
                      <span className="text-[10px] text-blue-400 lowercase">
                        {getCountryBadge(detectCountryFromPhone(editingLead.wa_number)).flag}{' '}
                        {getCountryBadge(detectCountryFromPhone(editingLead.wa_number)).label}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    value={editingLead.wa_number || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, wa_number: e.target.value })}
                    placeholder="0812... atau 601..."
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none font-mono"
                  />
                </div>
              </div>

              {/* Preset Product Dropdown */}
              <div>
                <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                  Pilih Cepat dari Katalog (Opsional):
                </label>
                <select
                  value={selectedProductPreset}
                  onChange={(e) => handleProductPresetChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-zinc-300 focus:border-[#3058ae] outline-none cursor-pointer"
                >
                  <option value="">-- Pilih Layanan Katalog --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.category}] {p.name} - {formatRupiah(p.price)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Service Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Layanan / Item: *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingLead.service_name || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, service_name: e.target.value })}
                    placeholder="Contoh: Rod of the Depths"
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Kategori:
                  </label>
                  <select
                    value={editingLead.category || 'JOKI FISCH'}
                    onChange={(e) => setEditingLead({ ...editingLead, category: e.target.value as ProductCategory })}
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none cursor-pointer"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Price & Currency */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Nominal Harga (Rp): *
                  </label>
                  <input
                    type="number"
                    required
                    value={editingLead.price || 0}
                    onChange={(e) => setEditingLead({ ...editingLead, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Mata Uang Pembeli:
                  </label>
                  <select
                    value={editingLead.currency || 'IDR'}
                    onChange={(e) => setEditingLead({ ...editingLead, currency: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none cursor-pointer font-mono"
                  >
                    <option value="IDR">🇮🇩 IDR (Rupiah)</option>
                    <option value="MYR">🇲🇾 MYR (Ringgit)</option>
                    <option value="SGD">🇸🇬 SGD (Dollar SG)</option>
                  </select>
                </div>
              </div>

              {/* Status & Repeat Customer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Status Order Awal:
                  </label>
                  <select
                    value={editingLead.status || 'QUEUED'}
                    onChange={(e) => setEditingLead({ ...editingLead, status: e.target.value as LeadStatus })}
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none cursor-pointer"
                  >
                    <option value="QUEUED">⏳ Perlu Diproses (Dalam Antrean)</option>
                    <option value="ON_PROCESS">🚀 Sedang Dijoki (On Process)</option>
                    <option value="COMPLETED">🟢 Selesai (Done)</option>
                    <option value="PENDING">⚪ Menunggu Pembayaran</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                    Username Roblox (Opsional):
                  </label>
                  <input
                    type="text"
                    value={editingLead.roblox_username || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, roblox_username: e.target.value })}
                    placeholder="Username akun joki"
                    className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none font-mono"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-zinc-300 font-bold mb-1 uppercase font-mono">
                  Catatan Tambahan (Opsional):
                </label>
                <textarea
                  rows={2}
                  value={editingLead.notes || ''}
                  onChange={(e) => setEditingLead({ ...editingLead, notes: e.target.value })}
                  placeholder="Misal: Sudah bayar via DuitNow GoPay, request rod enchant khusus..."
                  className="w-full px-3 py-2 rounded-xl bg-[#121316] border border-[#2e3036] text-white focus:border-[#3058ae] outline-none resize-none"
                />
              </div>

              {/* Checkboxes: Repeat customer & Send Notification */}
              <div className="p-3 bg-[#16171d] rounded-xl border border-[#2e3036] space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-zinc-300 select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(editingLead.is_repeat_customer)}
                    onChange={(e) => setEditingLead({ ...editingLead, is_repeat_customer: e.target.checked })}
                    className="rounded accent-[#3058ae]"
                  />
                  <span>Tandai sebagai <strong>Customer Langganan</strong> (Pernah order sebelumnya)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-zinc-300 select-none">
                  <input
                    type="checkbox"
                    checked={editingLead.notify_customer !== false}
                    onChange={(e) => setEditingLead({ ...editingLead, notify_customer: e.target.checked })}
                    className="rounded accent-[#3058ae]"
                  />
                  <span>Buka pesan WhatsApp otomatis ke customer setelah disimpan</span>
                </label>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-[#2e3036] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#232428] hover:bg-[#2a2c33] text-zinc-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3058ae] hover:bg-[#2563eb] text-white text-xs font-bold uppercase tracking-wider shadow-md shadow-[#3058ae]/25 cursor-pointer"
                >
                  Simpan Pesanan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
