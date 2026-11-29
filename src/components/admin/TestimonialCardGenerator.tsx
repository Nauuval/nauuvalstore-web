'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  Download,
  RotateCcw,
  Globe,
  Share2,
  Copy,
  Check,
  X,
  Sparkles,
  Layers,
  Crop,
  Radio,
  ExternalLink,
  Image as ImageIcon
} from 'lucide-react';
import { StoreSettings } from '@/types';

interface TestimonialCardGeneratorProps {
  isOpen?: boolean;
  onClose?: () => void;
  isInline?: boolean;
  settings: StoreSettings;
  initialData?: {
    buyer_name?: string;
    service_name?: string;
    amount?: number;
  };
  onSaveToWeb?: (proof: {
    buyer_name: string;
    service_name: string;
    image_url: string;
    amount: number;
    rating: number;
  }) => Promise<boolean>;
}

type TemplateType = 'ring' | 'spotlight' | 'plate' | 'eclipse';
type RatioType = 'portrait' | 'square' | 'story';

const PAYMENT_METHODS = ['QRIS', 'BCA', 'DANA', 'GOPAY', 'OVO', 'SHOPEEPAY'];
const PERMANENT_HEADLINE = 'JOKI & KEBUTUHAN ROBLOX';

export default function TestimonialCardGenerator({
  isOpen = true,
  onClose,
  isInline = false,
  settings,
  initialData,
  onSaveToWeb,
}: TestimonialCardGeneratorProps) {
  const [buyerItem, setBuyerItem] = useState(initialData?.service_name || 'Joki Fabulous Rod');
  const [buyerName, setBuyerName] = useState(initialData?.buyer_name || 'Customer');
  const [amount, setAmount] = useState<number>(initialData?.amount || 120000);
  const [template, setTemplate] = useState<TemplateType>('ring');
  const [ratio, setRatio] = useState<RatioType>('portrait');
  const [zoom, setZoom] = useState<number>(100);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [isCopied, setIsCopied] = useState(false);
  const [isSavingWeb, setIsSavingWeb] = useState(false);
  const [saveWebSuccess, setSaveWebSuccess] = useState(false);
  const [isPostingChannel, setIsPostingChannel] = useState(false);
  const [postChannelSuccess, setPostChannelSuccess] = useState(false);
  const [isPublishingAll, setIsPublishingAll] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  // Position & drag states for photo repositioning
  const stateRef = useRef({
    imgScale: 1,
    imgOffsetX: 0,
    imgOffsetY: 0,
    frameRect: { x: 0, y: 0, w: 1080, h: 1080 },
    dragging: false,
    dragStart: { x: 0, y: 0 },
    startOffset: { x: 0, y: 0 },
  });

  // Preload logo
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/logo-store.png';
    img.onload = () => {
      logoImgRef.current = img;
      render();
    };
  }, []);

  // Update initial data if changed
  useEffect(() => {
    if (initialData?.service_name) setBuyerItem(initialData.service_name);
    if (initialData?.buyer_name) setBuyerName(initialData.buyer_name);
    if (initialData?.amount) setAmount(initialData.amount);
  }, [initialData]);

  // Generate caption
  const generateCaption = useCallback(() => {
    const item = buyerItem.trim() || 'Jasa Joki & Kebutuhan Roblox';
    const waDisplay = settings.wa_number
      ? settings.wa_number.replace(/[^0-9]/g, '')
      : '6289529834425';
    const waLink = `wa.me/${waDisplay}`;

    const hashtags = ['#Nauuvalstore', '#TermurahTercepatTerpercaya'];
    const lower = item.toLowerCase();
    if (lower.includes('blox')) {
      hashtags.push('#JokiBloxFruits', '#BloxFruits');
    }
    if (lower.includes('fisch')) {
      hashtags.push('#JokiFisch', '#Fisch');
    }
    if (!lower.includes('blox') && !lower.includes('fisch')) {
      hashtags.push('#JokiRoblox', '#BloxFruits', '#JokiFisch');
    }

    const lines = [
      `✅ ${item} — Beres! Makasih kepercayaannya 🙏`,
      `Order: ${waLink}`,
      settings.wa_channel_url ? `📢 Saluran: ${settings.wa_channel_url}` : '',
      hashtags.join(' '),
    ].filter(Boolean);

    setCaption(lines.join('\n'));
  }, [buyerItem, settings]);

  useEffect(() => {
    generateCaption();
  }, [generateCaption]);

  // Canvas helper drawing functions
  const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const drawRingArc = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    width: number,
    alpha: number
  ) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#dfe1e8';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius, radius * 0.32, -0.35, startAngle, endAngle);
    ctx.stroke();
    ctx.restore();
  };

  const drawBackground = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const g = ctx.createRadialGradient(w * 0.82, h * 0.05, 0, w * 0.82, h * 0.05, w * 1.05);
    g.addColorStop(0, '#1c1c24');
    g.addColorStop(0.5, '#0c0c12');
    g.addColorStop(1, '#050507');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  const drawWordmark = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, align: CanvasTextAlign) => {
    ctx.save();
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f1f2f6';
    ctx.font = `700 ${size}px Rajdhani, sans-serif`;
    ctx.fillText(settings.store_name?.toUpperCase() || 'NAUUVALSTORE', x, y);
    ctx.restore();
  };

  const drawTagline = (ctx: CanvasRenderingContext2D, cx: number, y: number, size: number, color?: string) => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = color || '#f1f2f6';
    ctx.font = `700 ${size}px Rajdhani, sans-serif`;
    ctx.fillText(settings.tagline?.toUpperCase() || 'TERMURAH-TERCEPAT-TERPERCAYA', cx, y);
    ctx.restore();
  };

  const drawPaymentRow = (ctx: CanvasRenderingContext2D, cx: number, y: number, chipH: number, gap: number) => {
    ctx.save();
    ctx.font = `600 ${chipH * 0.52}px Inter, sans-serif`;
    const paddingX = chipH * 0.55;
    const widths = PAYMENT_METHODS.map((t) => ctx.measureText(t).width + paddingX * 2);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (PAYMENT_METHODS.length - 1);
    let x = cx - totalW / 2;

    PAYMENT_METHODS.forEach((label, i) => {
      const w = widths[i];
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.3;
      roundRect(ctx, x, y, w, chipH, chipH * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#c7c9d2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w / 2, y + chipH / 2 + 1);
      x += w + gap;
    });
    ctx.restore();
  };

  const drawIgIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => {
    ctx.save();
    ctx.strokeStyle = '#c7c9d2';
    ctx.lineWidth = Math.max(1.6, s * 0.1);
    roundRect(ctx, x, y, s, s, s * 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + s / 2, y + s / 2, s * 0.26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + s * 0.78, y + s * 0.22, s * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = '#c7c9d2';
    ctx.fill();
    ctx.restore();
  };

  const drawTiktokIcon = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => {
    ctx.save();
    ctx.strokeStyle = '#c7c9d2';
    ctx.fillStyle = '#c7c9d2';
    ctx.lineWidth = Math.max(1.6, s * 0.1);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.62, y + s * 0.04);
    ctx.lineTo(x + s * 0.62, y + s * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + s * 0.62, y + s * 0.04);
    ctx.quadraticCurveTo(x + s * 1.08, y + s * 0.16, x + s * 0.96, y + s * 0.44);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + s * 0.42, y + s * 0.84, s * 0.24, s * 0.16, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const drawSocialRow = (ctx: CanvasRenderingContext2D, cx: number, y: number, size: number, gap: number) => {
    ctx.save();
    ctx.font = `600 ${Math.round(size * 0.62)}px Inter, sans-serif`;
    ctx.textBaseline = 'middle';
    const label = '@nauuvalstore';
    const labelW = ctx.measureText(label).width;
    const blockW = size + 8 + labelW;
    const totalW = blockW * 2 + gap;
    let x = cx - totalW / 2;

    drawIgIcon(ctx, x, y - size / 2, size);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c7c9d2';
    ctx.fillText(label, x + size + 8, y);
    x += blockW + gap;

    drawTiktokIcon(ctx, x, y - size / 2, size);
    ctx.fillStyle = '#c7c9d2';
    ctx.fillText(label, x + size + 8, y);
    ctx.restore();
  };

  const wrapTextCenter = (
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    y: number,
    maxWidth: number,
    lineHeight: number
  ) => {
    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'center';
    const words = text.split(' ');
    let line = '';
    const lines: string[] = [];
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + ' ';
      if (ctx.measureText(test).width > maxWidth && line !== '') {
        lines.push(line.trim());
        line = words[i] + ' ';
      } else {
        line = test;
      }
    }
    lines.push(line.trim());
    lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineHeight));
    ctx.textAlign = prevAlign;
  };

  const drawServiceBlockLeft = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f1f2f6';
    ctx.font = '700 48px Rajdhani, sans-serif';
    ctx.fillText(PERMANENT_HEADLINE, x, y);

    const service = buyerItem.trim();
    if (service) {
      ctx.fillStyle = '#aeb1bd';
      ctx.font = '600 30px Inter, sans-serif';
      ctx.fillText(service, x, y + 42);
    }
  };

  const drawServiceBlockCenter = (ctx: CanvasRenderingContext2D, cx: number, y: number, maxWidth: number) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f1f2f6';
    ctx.font = '700 44px Rajdhani, sans-serif';
    wrapTextCenter(ctx, PERMANENT_HEADLINE, cx, y, maxWidth, 50);

    const service = buyerItem.trim();
    if (service) {
      ctx.fillStyle = '#aeb1bd';
      ctx.font = '600 28px Inter, sans-serif';
      ctx.fillText(service, cx, y + 46);
    }
  };

  const drawPhotoAdjustable = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    stateRef.current.frameRect = { x, y, w, h };
    const ir = image.width / image.height;
    const r = w / h;
    let baseW: number, baseH: number;
    if (ir > r) {
      baseH = h;
      baseW = h * ir;
    } else {
      baseW = w;
      baseH = w / ir;
    }

    const drawW = baseW * stateRef.current.imgScale;
    const drawH = baseH * stateRef.current.imgScale;

    let dx = x - (drawW - w) / 2 + stateRef.current.imgOffsetX;
    let dy = y - (drawH - h) / 2 + stateRef.current.imgOffsetY;

    const minDx = x - (drawW - w),
      maxDx = x;
    const minDy = y - (drawH - h),
      maxDy = y;
    dx = Math.min(maxDx, Math.max(minDx, dx));
    dy = Math.min(maxDy, Math.max(minDy, dy));

    ctx.drawImage(image, dx, dy, drawW, drawH);
  };

  // Main Render Routine (Original Nauuvalstore Template)
  const render = useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const w = cvs.width;
    const h = cvs.height;

    drawBackground(ctx, w, h);
    const logo = logoImgRef.current;

    if (template === 'ring') {
      drawRingArc(ctx, w * 0.86, 92, w * 0.3, 0.6, 5.4, 3, 0.5);
      drawRingArc(ctx, w * 0.86, 92, w * 0.24, 1.1, 4.6, 1.5, 0.3);

      const pad = 76;
      const logoSize = 80;
      if (logo) ctx.drawImage(logo, pad, 54, logoSize, logoSize);
      drawWordmark(ctx, pad + logoSize + 18, 54 + logoSize * 0.62, 38, 'left');

      drawServiceBlockLeft(ctx, pad, 172);

      const frameTop = 300;
      const reserveBottom = 215;
      const frameH = Math.max(260, h - frameTop - reserveBottom);
      const frameW = w - pad * 2;

      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad - 1, frameTop - 1, frameW + 2, frameH + 2);
      ctx.restore();

      if (photo) {
        ctx.save();
        roundRect(ctx, pad, frameTop, frameW, frameH, 4);
        ctx.clip();
        drawPhotoAdjustable(ctx, photo, pad, frameTop, frameW, frameH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#111116';
        ctx.fillRect(pad, frameTop, frameW, frameH);
        ctx.fillStyle = '#55555f';
        ctx.font = '500 26px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Screenshot bukti transaksi', w / 2, frameTop + frameH / 2);
        stateRef.current.frameRect = { x: pad, y: frameTop, w: frameW, h: frameH };
      }

      drawPaymentRow(ctx, w / 2, h - 170, 34, 16);
      drawSocialRow(ctx, w / 2, h - 100, 28, 22);
      drawTagline(ctx, w / 2, h - 44, 30, '#f1f2f6');
    } else if (template === 'spotlight') {
      if (photo) {
        ctx.save();
        roundRect(ctx, 0, 0, w, h, 0);
        ctx.clip();
        drawPhotoAdjustable(ctx, photo, 0, 0, w, h);
        ctx.restore();
      } else {
        ctx.fillStyle = '#111116';
        ctx.fillRect(0, 0, w, h);
        stateRef.current.frameRect = { x: 0, y: 0, w, h };
      }

      const gTop = ctx.createLinearGradient(0, 0, 0, 260);
      gTop.addColorStop(0, 'rgba(4,4,7,0.92)');
      gTop.addColorStop(1, 'rgba(4,4,7,0)');
      ctx.fillStyle = gTop;
      ctx.fillRect(0, 0, w, 260);

      const blockTop = h - 360;
      const gBot = ctx.createLinearGradient(0, blockTop - 40, 0, h);
      gBot.addColorStop(0, 'rgba(4,4,7,0)');
      gBot.addColorStop(1, 'rgba(4,4,7,0.97)');
      ctx.fillStyle = gBot;
      ctx.fillRect(0, blockTop - 40, w, h - (blockTop - 40));

      const pad = 66;
      const logoSize = 74;
      if (logo) ctx.drawImage(logo, pad, 46, logoSize, logoSize);
      drawWordmark(ctx, pad + logoSize + 16, 46 + logoSize * 0.62, 34, 'left');

      drawRingArc(ctx, w * 0.5, h - 40, w * 0.9, 3.5, 6.0, 2, 0.25);

      drawServiceBlockLeft(ctx, pad, blockTop + 70);
      drawPaymentRow(ctx, w / 2, h - 170, 30, 14);
      drawSocialRow(ctx, w / 2, h - 100, 26, 20);
      drawTagline(ctx, w / 2, h - 46, 26, '#f1f2f6');
    } else if (template === 'eclipse') {
      const cx = w / 2;
      const cy = 300;
      const R = 195;

      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const logoSize = R * 0.62;
      if (logo) ctx.drawImage(logo, cx - logoSize / 2, cy - R * 0.62, logoSize, logoSize);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f1f2f6';
      ctx.font = '700 28px Rajdhani, sans-serif';
      ctx.fillText(settings.store_name?.toUpperCase() || 'NAUUVALSTORE', cx, cy + R * 0.34);

      const ringBottom = cy + R * 1.16;
      drawServiceBlockCenter(ctx, cx, ringBottom + 66, w * 0.84);

      const frameTop = ringBottom + 176;
      const pad = 96;
      const reserveBottom = 215;
      const frameW = w - pad * 2;
      const frameH = Math.max(220, h - frameTop - reserveBottom);

      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad - 1, frameTop - 1, frameW + 2, frameH + 2);
      ctx.restore();

      if (photo) {
        ctx.save();
        roundRect(ctx, pad, frameTop, frameW, frameH, 0);
        ctx.clip();
        drawPhotoAdjustable(ctx, photo, pad, frameTop, frameW, frameH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#111116';
        ctx.fillRect(pad, frameTop, frameW, frameH);
        ctx.fillStyle = '#55555f';
        ctx.font = '500 24px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Screenshot bukti transaksi', w / 2, frameTop + frameH / 2);
        stateRef.current.frameRect = { x: pad, y: frameTop, w: frameW, h: frameH };
      }

      drawPaymentRow(ctx, w / 2, h - 168, 30, 15);
      drawSocialRow(ctx, w / 2, h - 100, 26, 20);
      drawTagline(ctx, w / 2, h - 40, 26, '#f1f2f6');
    } else {
      // Classic Plate
      const pad = 86;
      const bannerH = 124;
      ctx.fillStyle = '#101014';
      ctx.fillRect(0, 0, w, bannerH);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, bannerH);
      ctx.lineTo(w, bannerH);
      ctx.stroke();

      const logoSize = 70;
      if (logo) ctx.drawImage(logo, w / 2 - logoSize * 1.9, bannerH * 0.22, logoSize, logoSize);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f1f2f6';
      ctx.font = '700 42px Rajdhani, sans-serif';
      ctx.fillText(settings.store_name?.toUpperCase() || 'NAUUVALSTORE', w / 2 - logoSize * 0.65, bannerH * 0.62);

      drawServiceBlockCenter(ctx, w / 2, bannerH + 78, w - pad * 2);

      const frameTop = bannerH + 190;
      const reserveBottom = 215;
      const frameH = Math.max(240, h - frameTop - reserveBottom);
      const frameW = w - pad * 2;

      ctx.fillStyle = '#0c0c10';
      ctx.fillRect(pad - 16, frameTop - 16, frameW + 32, frameH + 32);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad - 16, frameTop - 16, frameW + 32, frameH + 32);

      if (photo) {
        ctx.save();
        roundRect(ctx, pad, frameTop, frameW, frameH, 0);
        ctx.clip();
        drawPhotoAdjustable(ctx, photo, pad, frameTop, frameW, frameH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#16161c';
        ctx.fillRect(pad, frameTop, frameW, frameH);
        ctx.fillStyle = '#55555f';
        ctx.font = '500 26px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Screenshot bukti transaksi', w / 2, frameTop + frameH / 2);
        stateRef.current.frameRect = { x: pad, y: frameTop, w: frameW, h: frameH };
      }

      drawPaymentRow(ctx, w / 2, h - 170, 32, 16);
      drawSocialRow(ctx, w / 2, h - 100, 28, 22);
      drawTagline(ctx, w / 2, h - 42, 28, '#f1f2f6');
    }
  }, [template, photo, buyerItem, settings]);

  // Adjust canvas size when ratio changes
  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    if (ratio === 'square') {
      cvs.width = 1080;
      cvs.height = 1080;
    } else if (ratio === 'story') {
      cvs.width = 1080;
      cvs.height = 1920;
    } else {
      cvs.width = 1080;
      cvs.height = 1350;
    }
    stateRef.current.imgScale = 1;
    stateRef.current.imgOffsetX = 0;
    stateRef.current.imgOffsetY = 0;
    setZoom(100);
    render();
  }, [ratio, render]);

  // Re-render when template or photo changes
  useEffect(() => {
    render();
  }, [render]);

  // Image upload handler
  const loadPhoto = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        setPhoto(img);
        stateRef.current.imgScale = 1;
        stateRef.current.imgOffsetX = 0;
        stateRef.current.imgOffsetY = 0;
        setZoom(100);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Drag-and-pan on canvas
  const getCanvasPointerPos = (e: React.MouseEvent | React.TouchEvent) => {
    const cvs = canvasRef.current;
    if (!cvs) return { x: 0, y: 0 };
    const rect = cvs.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const scaleX = cvs.width / rect.width;
    const scaleY = cvs.height / rect.height;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  };

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (!photo) return;
    const s = stateRef.current;
    s.dragging = true;
    s.dragStart = getCanvasPointerPos(e);
    s.startOffset = { x: s.imgOffsetX, y: s.imgOffsetY };
  };

  const handlePointerMove = (e: React.MouseEvent | React.TouchEvent) => {
    const s = stateRef.current;
    if (!s.dragging || !photo) return;
    const p = getCanvasPointerPos(e);
    s.imgOffsetX = s.startOffset.x + (p.x - s.dragStart.x);
    s.imgOffsetY = s.startOffset.y + (p.y - s.dragStart.y);
    render();
  };

  const handlePointerUp = () => {
    stateRef.current.dragging = false;
  };

  // Download card as PNG
  const handleDownload = () => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const link = document.createElement('a');
    const slug = (buyerItem || 'testimoni').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `nauuvalstore-${slug}-${Date.now()}.png`;
    link.href = cvs.toDataURL('image/png');
    link.click();
  };

  // Save to Web
  const handleSaveToWeb = async () => {
    const cvs = canvasRef.current;
    if (!cvs || !onSaveToWeb) return;

    try {
      setIsSavingWeb(true);
      const dataUrl = cvs.toDataURL('image/jpeg', 0.9);
      const ok = await onSaveToWeb({
        buyer_name: buyerName.trim() || 'Customer',
        service_name: buyerItem.trim() || 'Joki Roblox Fisch',
        image_url: dataUrl,
        amount: Number(amount) || 120000,
        rating: 5,
      });

      if (ok) {
        setSaveWebSuccess(true);
        setTimeout(() => setSaveWebSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingWeb(false);
    }
  };

  const copyCaption = () => {
    navigator.clipboard.writeText(caption);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Posting otomatis ke Saluran WhatsApp (Unduh Card + Salin Caption + Buka Saluran WA)
  const handlePostToChannel = async () => {
    if (!photo) return;
    setIsPostingChannel(true);

    try {
      // 1. Salin caption otomatis ke clipboard
      await navigator.clipboard.writeText(caption);
      setIsCopied(true);

      // 2. Unduh kartu testimoni PNG otomatis
      handleDownload();

      // 3. Optional: Coba Web Share API jika didukung oleh browser/OS
      const cvs = canvasRef.current;
      if (cvs && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
        try {
          const blob = await new Promise<Blob | null>((resolve) =>
            cvs.toBlob(resolve, 'image/png')
          );
          if (blob) {
            const file = new File([blob], `testimoni-${Date.now()}.png`, { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({
                title: `Testimoni ${settings.store_name || 'NauuvalStore'} - ${buyerItem}`,
                text: caption,
                files: [file],
              });
              setPostChannelSuccess(true);
              setTimeout(() => setPostChannelSuccess(false), 3000);
              return;
            }
          }
        } catch {
          // Fallback ke membuka tab saluran WhatsApp
        }
      }

      // 4. Buka Link Saluran WhatsApp resmi
      const channelUrl = settings.wa_channel_url || 'https://web.whatsapp.com';
      window.open(channelUrl, '_blank');

      setPostChannelSuccess(true);
      setTimeout(() => setPostChannelSuccess(false), 4000);
    } catch (err) {
      console.error('Error saat posting ke saluran:', err);
    } finally {
      setIsPostingChannel(false);
    }
  };

  // 1-Klik: Publikasikan ke Bukti Web DAN Posting ke Saluran WhatsApp
  const handlePublishAll = async () => {
    if (!photo) return;
    setIsPublishingAll(true);
    try {
      if (onSaveToWeb) {
        await handleSaveToWeb();
      }
      await handlePostToChannel();
    } finally {
      setIsPublishingAll(false);
    }
  };

  if (!isInline && !isOpen) return null;

  const content = (
    <div
      className={`relative w-full rounded-2xl bg-[#0d0e12] border border-[#232733] shadow-[0_20px_70px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col ${
        isInline ? 'min-h-[720px]' : 'max-w-5xl max-h-[92vh]'
      }`}
    >
      {/* Modal / Section Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#232733] bg-[#12141a]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#3058ae]/20 border border-[#3058ae]/40 flex items-center justify-center text-[#60a5fa]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black font-mono uppercase text-white tracking-wide flex items-center gap-2">
              Editor Kartu Testimoni &amp; Saluran
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#3058ae]/30 border border-[#3058ae]/50 text-blue-300 font-sans font-bold">
                HD 1080p
              </span>
            </h2>
            <p className="text-xs text-zinc-400">
              Buat kartu testimoni profesional dalam 3 detik untuk Publikasi Web &amp; Saluran WhatsApp
            </p>
          </div>
        </div>
        {onClose && !isInline && (
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#1a1d26] hover:bg-[#252936] text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Modal Body: Left Controls, Right Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* LEFT: Controls (5 cols) */}
          <div className="lg:col-span-5 p-5 border-r border-[#232733] space-y-4 bg-[#0e1015]">
            {/* 1. Detail Order */}
            <div className="space-y-3">
              <label className="text-xs font-bold font-mono text-zinc-300 uppercase tracking-wider block">
                1. Detail Transaksi
              </label>
              <div>
                <span className="text-[11px] text-zinc-400 mb-1 block">Nama Layanan / Produk:</span>
                <input
                  type="text"
                  value={buyerItem}
                  onChange={(e) => setBuyerItem(e.target.value)}
                  placeholder="Contoh: Joki Quest Rod of the Depths"
                  className="w-full px-3 py-2 rounded-xl bg-[#161820] border border-[#232733] focus:border-[#3058ae] text-white text-xs outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[11px] text-zinc-400 mb-1 block">Nama Pembeli:</span>
                  <input
                    type="text"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Contoh: Amirul (MY)"
                    className="w-full px-3 py-2 rounded-xl bg-[#161820] border border-[#232733] focus:border-[#3058ae] text-white text-xs outline-none"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400 mb-1 block">Nominal (Rp):</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#161820] border border-[#232733] focus:border-[#3058ae] text-white text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 2. Upload Screenshot */}
            <div className="space-y-2">
              <label className="text-xs font-bold font-mono text-zinc-300 uppercase tracking-wider block">
                2. Foto Screenshot Transaksi
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files?.[0]) loadPhoto(e.dataTransfer.files[0]);
                }}
                className="border-2 border-dashed border-[#2e3342] hover:border-[#3058ae] bg-[#14161f]/50 hover:bg-[#161924] rounded-xl p-4 text-center cursor-pointer transition-colors"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files?.[0]) loadPhoto(e.target.files[0]);
                  }}
                  className="hidden"
                />
                <Upload className="w-6 h-6 text-[#60a5fa] mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-white">Klik atau Drop Screenshot di sini</p>
                <p className="text-[10px] text-zinc-500 mt-0.5">Bisa juga tekan CTRL + V untuk paste langsung</p>
              </div>

              {photo && (
                <div className="flex items-center justify-between text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-lg">
                  <span>✓ Foto berhasil dimuat. Drag pada canvas untuk geser posisi.</span>
                </div>
              )}
            </div>

            {/* 3. Pilihan Template & Rasio */}
            <div className="space-y-3">
              <div>
                <span className="text-xs font-bold font-mono text-zinc-300 uppercase tracking-wider mb-1.5 block">
                  3. Pilihan Frame Desain
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'ring', label: 'Ring Frame' },
                    { id: 'spotlight', label: 'Spotlight' },
                    { id: 'plate', label: 'Classic Plate' },
                    { id: 'eclipse', label: 'Eclipse Badge' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTemplate(t.id as TemplateType)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                        template === t.id
                          ? 'bg-[#22242e] text-white shadow-md border border-[#f1f2f6]'
                          : 'bg-[#14161f] text-zinc-400 hover:text-white border border-[#232733]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[11px] text-zinc-400 mb-1.5 block">Aspek Rasio:</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'portrait', label: '4:5 Feed' },
                    { id: 'square', label: '1:1 Square' },
                    { id: 'story', label: '9:16 Story' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setRatio(r.id as RatioType)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        ratio === r.id
                          ? 'bg-[#22242e] text-white border border-[#f1f2f6]'
                          : 'bg-[#14161f] text-zinc-400 hover:text-white border border-[#232733]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Zoom Slider */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Zoom Foto: {zoom}%</span>
                  <button
                    onClick={() => {
                      stateRef.current.imgScale = 1;
                      stateRef.current.imgOffsetX = 0;
                      stateRef.current.imgOffsetY = 0;
                      setZoom(100);
                      render();
                    }}
                    className="text-[10px] text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> Reset Posisi
                  </button>
                </div>
                <input
                  type="range"
                  min="50"
                  max="250"
                  value={zoom}
                  onChange={(e) => {
                    const z = Number(e.target.value);
                    setZoom(z);
                    stateRef.current.imgScale = z / 100;
                    render();
                  }}
                  className="w-full accent-[#3058ae] h-1.5 bg-[#1e222e] rounded-lg cursor-pointer"
                />
              </div>
            </div>

            {/* 4. Action Buttons */}
            <div className="pt-2 border-t border-[#232733] space-y-2">
              {/* Primary 1-Click All-in-One Button */}
              <button
                onClick={handlePublishAll}
                disabled={!photo || isPublishingAll}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-[#3058ae] to-blue-600 hover:from-emerald-500 hover:to-blue-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-950/40 cursor-pointer"
                title="Simpan testimoni ke Web dan otomatis download & buka Saluran WhatsApp"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  {isPublishingAll
                    ? 'Memproses Publikasi & Saluran...'
                    : '⚡ 1-Klik: Publikasikan ke Web & Saluran WA'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                {/* Button A: Post to Channel */}
                <button
                  onClick={handlePostToChannel}
                  disabled={!photo || isPostingChannel}
                  className="py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  title="Unduh gambar, salin caption, dan buka Saluran WhatsApp"
                >
                  <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {postChannelSuccess ? '✓ Terbuka!' : '📢 Buka Saluran WA'}
                  </span>
                </button>

                {/* Button B: Save to Web Only */}
                {onSaveToWeb && (
                  <button
                    onClick={handleSaveToWeb}
                    disabled={!photo || isSavingWeb}
                    className="py-2.5 rounded-xl bg-[#3058ae]/20 hover:bg-[#3058ae]/30 text-blue-300 border border-[#3058ae]/40 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title="Simpan gambar testimoni ke bagian Bukti Web"
                  >
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <span>
                      {saveWebSuccess ? '✓ Tersimpan!' : '🌐 Simpan ke Web'}
                    </span>
                  </button>
                )}
              </div>

              {/* Button C: Download PNG */}
              <button
                onClick={handleDownload}
                disabled={!photo}
                className="w-full py-2.5 rounded-xl bg-[#1c1f2b] hover:bg-[#252a3a] text-zinc-300 hover:text-white border border-[#2e3342] font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Download className="w-4 h-4" /> Unduh Kartu PNG Saja
              </button>
            </div>
          </div>

          {/* RIGHT: Live Canvas Preview & Caption Box (7 cols) */}
          <div className="lg:col-span-7 p-5 flex flex-col justify-between space-y-4 bg-[#08090c]">
            {/* Live Canvas Holder */}
            <div className="flex-1 flex flex-col items-center justify-center min-h-[360px] bg-[#0c0d12] border border-[#1f222d] rounded-xl p-4 overflow-hidden relative select-none">
              <canvas
                ref={canvasRef}
                width={1080}
                height={1350}
                onMouseDown={handlePointerDown}
                onMouseMove={handlePointerMove}
                onMouseUp={handlePointerUp}
                onTouchStart={handlePointerDown}
                onTouchMove={handlePointerMove}
                onTouchEnd={handlePointerUp}
                className="max-w-full max-h-[50vh] sm:max-h-[55vh] w-auto h-auto rounded shadow-[0_15px_40px_rgba(0,0,0,0.85)] border border-[#2e3342]/60 cursor-grab active:cursor-grabbing transition-transform"
              />
              <span className="text-[10px] text-zinc-500 mt-2 block">
                💡 Tips: Geser foto langsung pada canvas untuk menyesuaikan posisi.
              </span>
            </div>

            {/* Caption Generator for WhatsApp Channel / Socials */}
            <div className="bg-[#12141c] border border-[#232733] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold font-mono text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-[#60a5fa]" /> Caption Saluran WhatsApp
                </span>
                <div className="flex items-center gap-1.5">
                  {settings.wa_channel_url && (
                    <a
                      href={settings.wa_channel_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      title="Buka link Saluran WhatsApp toko"
                    >
                      <ExternalLink className="w-3 h-3 text-emerald-400" />
                      <span>Buka Saluran</span>
                    </a>
                  )}
                  <button
                    onClick={copyCaption}
                    className="px-2.5 py-1 rounded-lg bg-[#252936] hover:bg-[#3058ae] text-white text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" /> Tersalin!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Salin Caption
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={4}
                className="w-full p-2.5 rounded-lg bg-[#0a0b0e] border border-[#1e222d] text-zinc-300 text-xs font-mono leading-relaxed outline-none resize-none focus:border-[#3058ae]"
              />
            </div>
          </div>
        </div>
      </div>
  );

  if (isInline) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md overflow-y-auto">
      {content}
    </div>
  );
}
