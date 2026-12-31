import { Download, Printer, X } from 'lucide-react';
import { useState } from 'react';
import type { OnlineOrder, PosSale } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { BrandLogo, LOGO_SRC } from './BrandLogo';

interface ReceiptModalProps {
  order?: OnlineOrder | null;
  sale?: PosSale | null;
  onClose: () => void;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function downloadReceiptAsPng(params: {
  isSale: boolean;
  refNo: string;
  createdAt: string;
  order?: OnlineOrder | null;
  sale?: PosSale | null;
}) {
  const { isSale, refNo, createdAt, order, sale } = params;
  const items = sale ? sale.items : order?.items ?? [];
  const subtotal = sale ? sale.subtotal : order?.subtotal ?? 0;
  const total = sale ? sale.total : order?.total ?? 0;

  const width = 560;
  const pad = 36;
  const innerW = width - pad * 2;
  const fontFamily = '"SolaimanLipi", system-ui, sans-serif';

  // Ensure font is ready before drawing Bengali text
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const metaRows: Array<[string, string]> = [];
  if (order) {
    metaRows.push(['ক্রেতা', order.customerName]);
    metaRows.push(['মোবাইল', toBnNumber(order.customerPhone)]);
    metaRows.push(['ঠিকানা', order.customerAddress]);
    metaRows.push(['অবস্থা', getOrderStatusLabel(order.status)]);
  }
  if (sale) {
    metaRows.push(['ক্যাশিয়ার', sale.cashierUsername]);
    metaRows.push(['পেমেন্ট', getPaymentMethodLabel(sale.paymentMethod)]);
  }

  const headerH = 158;
  const metaH = metaRows.length > 0 ? metaRows.length * 28 + 20 : 0;
  const itemsHeaderH = 38;
  const itemsH = items.length * 50 + 14;
  const totalsH =
    68 + (sale && sale.discount > 0 ? 28 : 0) + (sale ? 52 : 0) + 28;
  const height = pad + headerH + metaH + itemsHeaderH + itemsH + totalsH + pad;

  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  let y = pad;

  // Logo
  const logoImg = await loadImage(LOGO_SRC);
  if (logoImg) {
    const logoSize = 54;
    ctx.drawImage(logoImg, (width - logoSize) / 2, y, logoSize, logoSize);
  }
  y += 66;

  // Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#111827';
  ctx.font = `700 24px ${fontFamily}`;
  ctx.fillText('স্বপ্ন সুপার শপ', width / 2, y + 18);
  y += 32;

  ctx.fillStyle = '#6B7280';
  ctx.font = `400 14px ${fontFamily}`;
  ctx.fillText(
    `${isSale ? 'ইনভয়েস' : 'অর্ডার'}: #${toBnNumber(refNo)}`,
    width / 2,
    y + 14
  );
  y += 22;
  ctx.fillText(formatBnDateTime(createdAt), width / 2, y + 14);
  y += 28;

  const drawDashedLine = (lineY: number) => {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, lineY);
    ctx.lineTo(width - pad, lineY);
    ctx.stroke();
    ctx.restore();
  };

  drawDashedLine(y);
  y += 18;

  // Meta rows
  if (metaRows.length > 0) {
    for (const [label, value] of metaRows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B7280';
      ctx.font = `400 14px ${fontFamily}`;
      ctx.fillText(label, pad, y + 12);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#111827';
      ctx.font = `600 14px ${fontFamily}`;
      const clipped = value.length > 34 ? `${value.slice(0, 33)}…` : value;
      ctx.fillText(clipped, width - pad, y + 12);
      y += 28;
    }
    y += 4;
    drawDashedLine(y);
    y += 16;
  }

  // Table header
  ctx.fillStyle = '#6B7280';
  ctx.font = `600 14px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText('পণ্য', pad, y + 12);
  ctx.textAlign = 'center';
  ctx.fillText('পরিমাণ', pad + innerW * 0.68, y + 12);
  ctx.textAlign = 'right';
  ctx.fillText('মূল্য', width - pad, y + 12);
  y += 22;

  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 16;

  // Items
  for (const item of items) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = `600 15px ${fontFamily}`;
    const nameText = item.name.length > 28 ? `${item.name.slice(0, 27)}…` : item.name;
    ctx.fillText(nameText, pad, y + 12);

    ctx.fillStyle = '#6B7280';
    ctx.font = `400 13px ${fontFamily}`;
    ctx.fillText(`${formatTaka(item.price)} / ${item.unit}`, pad, y + 31);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1F2937';
    ctx.font = `400 15px ${fontFamily}`;
    ctx.fillText(toBnNumber(item.quantity), pad + innerW * 0.68, y + 18);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#111827';
    ctx.font = `600 15px ${fontFamily}`;
    ctx.fillText(formatTaka(item.total), width - pad, y + 18);
    y += 50;
  }

  drawDashedLine(y);
  y += 22;

  const drawTotalRow = (label: string, val: string, bold = false, size = 15) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? '#111827' : '#4B5563';
    ctx.font = `${bold ? '700' : '400'} ${size}px ${fontFamily}`;
    ctx.fillText(label, pad, y + 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = bold ? '#111827' : '#374151';
    ctx.font = `${bold ? '700' : '600'} ${size}px ${fontFamily}`;
    ctx.fillText(val, width - pad, y + 12);
    y += bold ? 32 : 26;
  };

  drawTotalRow('উপ-মোট', formatTaka(subtotal));
  if (sale && sale.discount > 0) {
    drawTotalRow('ছাড়', `-${formatTaka(sale.discount)}`);
  }

  ctx.strokeStyle = '#E5E7EB';
  ctx.beginPath();
  ctx.moveTo(pad, y - 4);
  ctx.lineTo(width - pad, y - 4);
  ctx.stroke();
  y += 6;

  drawTotalRow('সর্বমোট', formatTaka(total), true, 19);

  if (sale) {
    drawTotalRow('প্রাপ্ত', formatTaka(sale.paid), false, 14);
    drawTotalRow('ফেরত', formatTaka(sale.change), false, 14);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `shwapno-receipt-${refNo}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReceiptModal({ order, sale, onClose }: ReceiptModalProps) {
  const [downloading, setDownloading] = useState(false);

  if (!order && !sale) return null;

  const isSale = Boolean(sale);
  const title = isSale ? 'বিক্রয় রশিদ' : 'অর্ডার রশিদ';
  const refNo = sale ? sale.invoiceNo : order?.orderNo ?? '';
  const createdAt = sale ? sale.createdAt : order?.createdAt ?? '';
  const items = sale ? sale.items : order?.items ?? [];
  const subtotal = sale ? sale.subtotal : order?.subtotal ?? 0;
  const total = sale ? sale.total : order?.total ?? 0;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadReceiptAsPng({ isSale, refNo, createdAt, order, sale });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col bg-white rounded-xl border border-neutral-200 shadow-lg overflow-hidden">
        {/* Modal Header (fixed inside modal) */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-neutral-200 shrink-0">
          <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable receipt body so the full receipt is always visible on mobile */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <div id="print-receipt-area" className="p-4 sm:p-5 text-sm text-neutral-800 space-y-4">
            <div className="flex flex-col items-center text-center gap-1.5 pb-3 border-b border-dashed border-neutral-300">
              <BrandLogo size="md" />
              <div className="text-lg font-bold text-neutral-900">স্বপ্ন সুপার শপ</div>
              <div className="text-xs text-neutral-500 tabular-nums">
                {isSale ? 'ইনভয়েস' : 'অর্ডার'}: #{toBnNumber(refNo)}
              </div>
              <div className="text-xs text-neutral-500 tabular-nums">
                {formatBnDateTime(createdAt)}
              </div>
            </div>

            {order && (
              <div className="space-y-1 text-xs pb-3 border-b border-dashed border-neutral-300">
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500 shrink-0">ক্রেতা</span>
                  <span className="font-medium text-neutral-900 text-right">{order.customerName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500 shrink-0">মোবাইল</span>
                  <span className="tabular-nums text-neutral-900">{toBnNumber(order.customerPhone)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500 shrink-0">ঠিকানা</span>
                  <span className="text-neutral-900 text-right">{order.customerAddress}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500 shrink-0">অবস্থা</span>
                  <span className="font-medium text-neutral-900">{getOrderStatusLabel(order.status)}</span>
                </div>
              </div>
            )}

            {sale && (
              <div className="space-y-1 text-xs pb-3 border-b border-dashed border-neutral-300">
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500">ক্যাশিয়ার</span>
                  <span className="font-medium text-neutral-900">{sale.cashierUsername}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-neutral-500">পেমেন্ট</span>
                  <span className="font-medium text-neutral-900">
                    {getPaymentMethodLabel(sale.paymentMethod)}
                  </span>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="text-left font-medium pb-2">পণ্য</th>
                    <th className="text-center font-medium pb-2">পরিমাণ</th>
                    <th className="text-right font-medium pb-2">মূল্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {items.map((item) => (
                    <tr key={`${item.productId}-${item.name}`}>
                      <td className="py-2 pr-2 text-neutral-900">
                        <div>{item.name}</div>
                        <div className="text-neutral-500 tabular-nums">
                          {formatTaka(item.price)} / {item.unit}
                        </div>
                      </td>
                      <td className="py-2 text-center tabular-nums text-neutral-800 whitespace-nowrap">
                        {toBnNumber(item.quantity)}
                      </td>
                      <td className="py-2 text-right tabular-nums font-medium text-neutral-900 whitespace-nowrap">
                        {formatTaka(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-dashed border-neutral-300 space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>উপ-মোট</span>
                <span className="tabular-nums">{formatTaka(subtotal)}</span>
              </div>
              {sale && sale.discount > 0 && (
                <div className="flex justify-between text-neutral-600">
                  <span>ছাড়</span>
                  <span className="tabular-nums">-{formatTaka(sale.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-neutral-900 text-base pt-1 border-t border-neutral-200">
                <span>সর্বমোট</span>
                <span className="tabular-nums">{formatTaka(total)}</span>
              </div>
              {sale && (
                <>
                  <div className="flex justify-between text-neutral-600 text-xs pt-1">
                    <span>প্রাপ্ত</span>
                    <span className="tabular-nums">{formatTaka(sale.paid)}</span>
                  </div>
                  <div className="flex justify-between text-neutral-600 text-xs">
                    <span>ফেরত</span>
                    <span className="tabular-nums">{formatTaka(sale.change)}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Fixed footer actions: Download + Print + Close */}
        <div className="flex items-center gap-2 px-4 sm:px-5 py-3 border-t border-neutral-200 bg-neutral-50 shrink-0">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#DC0015] hover:bg-[#B80012] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>প্রিন্ট</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-3.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            বন্ধ
          </button>
        </div>
      </div>
    </div>
  );
}
