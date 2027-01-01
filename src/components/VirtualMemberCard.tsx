import { useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, ShieldCheck, X } from 'lucide-react';
import type { AccountRecord } from '../types';
import { toBnNumber } from '../utils/bn';

function formatValidThruBn(validThru?: string): string {
  const safe = validThru || '01/2029';
  return toBnNumber(safe);
}

function buildMemberQrPayload(account: AccountRecord): string {
  const lines = [
    'স্বপ্ন সুপার শপ — মেম্বার কার্ড',
    `নাম: ${account.name}`,
    `মেম্বার নং: ${account.memberNumber || '-'}`,
    `ইউজারনেম: @${account.username}`,
    `পয়েন্ট: ${account.points}`,
    `ভ্যালিড টিল: ${account.validThru || '-'}`,
  ];
  if (account.phone) lines.push(`ফোন: ${account.phone}`);
  if (account.whatsapp) lines.push(`হোয়াটসঅ্যাপ: ${account.whatsapp}`);
  if (account.email) lines.push(`ইমেইল: ${account.email}`);
  if (account.location) lines.push(`ঠিকানা: ${account.location}`);
  if (account.lastLat !== undefined && account.lastLng !== undefined) {
    lines.push(`GPS: ${account.lastLat.toFixed(5)}, ${account.lastLng.toFixed(5)}`);
  }
  lines.push(`প্রোফাইল: https://shopno1-eta.vercel.app/${account.username}`);
  return lines.join('\n');
}

export function VirtualMemberCard({ account }: { account: AccountRecord }) {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [generating, setGenerating] = useState(false);

  const memberNo = account.memberNumber || 'SHW-0000-0000';
  const validThru = formatValidThruBn(account.validThru);

  const handleGenerateQr = async () => {
    setGenerating(true);
    try {
      const payload = buildMemberQrPayload(account);
      const url = await QRCode.toDataURL(payload, {
        width: 512,
        margin: 2,
        color: {
          dark: '#111827',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      });
      setQrDataUrl(url);
      setQrOpen(true);
    } catch {
      setQrOpen(false);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadQrPoster = () => {
    if (!qrDataUrl) return;
    const scale = 2;
    const w = 420;
    const h = 580;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);

    // Background card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Top crimson header band
    const grad = ctx.createLinearGradient(0, 0, w, 120);
    grad.addColorStop(0, '#DC0015');
    grad.addColorStop(1, '#7A000B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, 120);

    const drawPoster = (logoImg?: HTMLImageElement) => {
      if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(24, 24, 52, 52, 12);
        ctx.clip();
        ctx.drawImage(logoImg, 24, 24, 52, 52);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 22px SolaimanLipi, sans-serif';
      ctx.fillText('স্বপ্ন সুপার শপ', 90, 48);
      ctx.font = '13px SolaimanLipi, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.86)';
      ctx.fillText('অফিসিয়াল মেম্বার কিউআর কার্ড', 90, 69);

      // Member name pill bar
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px SolaimanLipi, sans-serif';
      ctx.fillText(account.name, w / 2, 156);

      ctx.fillStyle = '#525252';
      ctx.font = '13px SolaimanLipi, sans-serif';
      ctx.fillText(`${memberNo}  ·  ভ্যালিড টিল: ${validThru}`, w / 2, 178);

      const qrImg = new Image();
      qrImg.onload = () => {
        const qrSize = 240;
        const qrX = (w - qrSize) / 2;
        const qrY = 200;

        ctx.strokeStyle = '#e5e5e5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24, 16);
        ctx.stroke();

        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

        // Details footer
        let y = 478;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#DC0015';
        ctx.font = 'bold 16px SolaimanLipi, sans-serif';
        ctx.fillText(`মোট পয়েন্ট: ${toBnNumber(account.points)}`, w / 2, y);
        y += 24;

        ctx.fillStyle = '#404040';
        ctx.font = '12.5px SolaimanLipi, sans-serif';
        const subLine = [account.phone, `@${account.username}`].filter(Boolean).join('  ·  ');
        ctx.fillText(subLine, w / 2, y);
        y += 22;

        if (account.location) {
          ctx.fillStyle = '#737373';
          ctx.font = '11.5px SolaimanLipi, sans-serif';
          const loc =
            account.location.length > 42
              ? `${account.location.slice(0, 41)}…`
              : account.location;
          ctx.fillText(loc, w / 2, y);
          y += 20;
        }

        ctx.fillStyle = '#737373';
        ctx.font = '11px sans-serif';
        ctx.fillText(`shopno1-eta.vercel.app/${account.username}`, w / 2, h - 22);

        const link = document.createElement('a');
        link.download = `shwapno-member-qr-${account.username}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      };
      qrImg.src = qrDataUrl;
    };

    const logo = new Image();
    logo.crossOrigin = 'anonymous';
    logo.onload = () => drawPoster(logo);
    logo.onerror = () => drawPoster(undefined);
    logo.src = '/assets/aistudio/unnamed_247a979a.png';
  };

  return (
    <div className="space-y-3">
      {/* Virtual Loyalty Card */}
      <div className="relative overflow-hidden rounded-2xl aspect-[1.586/1] w-full max-w-md bg-gradient-to-br from-[#DC0015] via-[#9E0010] to-[#1A0508] text-white p-5 sm:p-6 shadow-xl flex flex-col justify-between select-none">
        {/* Subtle geometric decorative arcs */}
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-12 w-48 h-48 rounded-full border border-white/15 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -bottom-24 w-64 h-64 rounded-full bg-white/5 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute left-0 right-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-200/60 to-transparent pointer-events-none"
        />

        {/* Card Top: Shop Logo + Name + Points */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/unnamed_247a979a.png"
              alt="স্বপ্ন"
              className="w-10 h-10 rounded-xl object-cover border border-white/30 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-bold tracking-tight leading-tight truncate">
                স্বপ্ন সুপার শপ
              </div>
              <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-amber-200/90 font-semibold">
                Member Card
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] text-white/75 uppercase tracking-wider">পয়েন্ট</div>
            <div className="text-xl sm:text-2xl font-bold text-amber-300 tabular-nums leading-none mt-0.5">
              {toBnNumber(account.points)}
            </div>
          </div>
        </div>

        {/* Card Middle: Member Avatar + Name + Verified badge */}
        <div className="relative z-10 flex items-center gap-3 my-auto">
          {account.avatar ? (
            <img
              src={account.avatar}
              alt={account.name}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border-2 border-amber-300/80 shadow-md shrink-0"
            />
          ) : (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/15 border-2 border-amber-300/60 flex items-center justify-center text-lg sm:text-xl font-bold shrink-0">
              {account.name.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-lg sm:text-xl font-bold tracking-tight truncate">
                {account.name}
              </span>
              <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
            </div>
            <div className="text-xs text-white/75 truncate">@{account.username}</div>
          </div>
        </div>

        {/* Card Bottom: Unique Number + Valid Till */}
        <div className="relative z-10 flex items-end justify-between gap-4 pt-2 border-t border-white/15">
          <div>
            <div className="text-[9px] sm:text-[10px] text-white/65 uppercase tracking-widest">
              কার্ড নাম্বার
            </div>
            <div className="text-sm sm:text-base font-bold tracking-[0.14em] tabular-nums mt-0.5">
              {memberNo}
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[9px] sm:text-[10px] text-white/65 uppercase tracking-widest">
              ভ্যালিড টিল
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums mt-0.5">
              {validThru}
            </div>
          </div>
        </div>
      </div>

      {/* One-click QR Code action */}
      <div className="flex flex-wrap gap-2.5 max-w-md">
        <button
          type="button"
          onClick={handleGenerateQr}
          disabled={generating}
          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
        >
          <QrCode className="w-4 h-4 text-amber-300" />
          <span>{generating ? 'তৈরি হচ্ছে...' : 'কিউআর কোড বানান'}</span>
        </button>
      </div>

      {/* QR Code Modal */}
      {qrOpen && qrDataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden anim-popup-card-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#DC0015]" />
                <h3 className="text-sm font-bold text-neutral-900">মেম্বার কিউআর কোড</h3>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col items-center text-center space-y-3">
              <div className="p-3 rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${account.name}`}
                  className="w-56 h-56 block"
                />
              </div>
              <div className="space-y-0.5">
                <div className="font-bold text-neutral-900">{account.name}</div>
                <div className="text-xs text-neutral-500 tabular-nums">
                  {memberNo} · ভ্যালিড টিল: {validThru}
                </div>
                <div className="text-xs font-semibold text-[#DC0015] tabular-nums">
                  পয়েন্ট: {toBnNumber(account.points)}
                </div>
              </div>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                এই কিউআর কোডে আপনার নাম, মেম্বার নং, ফোন, ইমেইল, লোকেশন, পয়েন্ট ও প্রোফাইল লিংক যুক্ত আছে।
              </p>
              <button
                type="button"
                onClick={handleDownloadQrPoster}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>কিউআর কোড ডাউনলোড করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
