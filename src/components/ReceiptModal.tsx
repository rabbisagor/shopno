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
    if (sale.memberName) {
      metaRows.push([
        'মেম্বার',
        `${sale.memberName} (${sale.memberUsername ?? ''})`,
      ]);
    }
    if (sale.refunded) {
      metaRows.push(['অবস্থা', 'রিফান্ডকৃত']);
      if (sale.refundReason) {
        metaRows.push(['কারণ', sale.refundReason]);
      }
    }
  }

  const extraTotalsRows =
    (sale && sale.discount > 0 ? 1 : 0) +
    (sale && sale.pointsDiscount && sale.pointsDiscount > 0 ? 1 : 0) +
    (sale ? 2 : 0) +
    (sale && sale.memberUsername ? 1 : 0);

  const headerH = 162;
  const metaH = metaRows.length > 0 ? metaRows.length * 28 + 20 : 0;
  const itemsHeaderH = 38;
  const itemsH = items.length * 50 + 16;
  const totalsH = 82 + extraTotalsRows * 28 + 24;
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

  const logoImg = await loadImage(LOGO_SRC);
  if (logoImg) {
    const logoSize = 54;
    ctx.drawImage(logoImg, (width - logoSize) / 2, y, logoSize, logoSize);
  }
  y += 66;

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

  if (metaRows.length > 0) {
    for (const [label, value] of metaRows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6B7280';
      ctx.font = `400 14px ${fontFamily}`;
      ctx.fillText(label, pad, y + 12);

      ctx.textAlign = 'right';
      ctx.fillStyle = label === 'অবস্থা' && value === 'রিফান্ডকৃত' ? '#DC0015' : '#111827';
      ctx.font = `600 14px ${fontFamily}`;
      const clipped = value.length > 34 ? `${value.slice(0, 33)}…` : value;
      ctx.fillText(clipped, width - pad, y + 12);
      y += 28;
    }
    y += 4;
    drawDashedLine(y);
    y += 16;
  }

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

  const drawTotalRow = (label: string, val: string, bold = false, size = 15, color?: string) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = color ?? (bold ? '#111827' : '#4B5563');
    ctx.font = `${bold ? '700' : '400'} ${size}px ${fontFamily}`;
    ctx.fillText(label, pad, y + 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = color ?? (bold ? '#111827' : '#374151');
    ctx.font = `${bold ? '700' : '600'} ${size}px ${fontFamily}`;
    ctx.fillText(val, width - pad, y + 12);
    y += bold ? 32 : 26;
  };

  drawTotalRow('উপ-মোট', formatTaka(subtotal));
  if (sale && sale.discount > 0) {
    const discountLabel =
      sale.discountType === 'percent' && sale.discountInputValue
        ? `ছাড় (${toBnNumber(sale.discountInputValue)}%)`
        : 'ছাড়';
    drawTotalRow(discountLabel, `-${formatTaka(sale.discount)}`);
  }
  if (sale && sale.pointsDiscount && sale.pointsDiscount > 0) {
    drawTotalRow(
      `পয়েন্ট ছাড় (${toBnNumber(sale.pointsRedeemed ?? 0)})`,
      `-${formatTaka(sale.pointsDiscount)}`
    );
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
    if (sale.memberUsername) {
      drawTotalRow(
        'অর্জিত পয়েন্ট',
        `+${toBnNumber(sale.pointsEarned ?? 0)}`,
        false,
        14,
        '#15803D'
      );
    }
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
              {sale?.refunded && (
                <div className="mt-1 px-3 py-1 rounded-md bg-red-50 border border-red-200 text-xs font-semibold text-[#DC0015]">
                  রিফান্ডকৃত{sale.refundReason ? ` · ${sale.refundReason}` : ''}
                </div>
              )}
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
                {sale.memberName && (
                  <div className="flex justify-between gap-4">
                    <span className="text-neutral-500">মেম্বার</span>
                    <span className="font-medium text-neutral-900 text-right">
                      {sale.memberName} ({sale.memberUsername})
                    </span>
                  </div>
                )}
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
                  <span>
                    ছাড়
                    {sale.discountType === 'percent' && sale.discountInputValue
                      ? ` (${toBnNumber(sale.discountInputValue)}%)`
                      : ''}
                  </span>
                  <span className="tabular-nums">-{formatTaka(sale.discount)}</span>
                </div>
              )}
              {sale && sale.pointsDiscount && sale.pointsDiscount > 0 ? (
                <div className="flex justify-between text-neutral-600">
                  <span>পয়েন্ট ছাড় ({toBnNumber(sale.pointsRedeemed ?? 0)})</span>
                  <span className="tabular-nums">-{formatTaka(sale.pointsDiscount)}</span>
                </div>
              ) : null}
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
                  {sale.memberUsername && (
                    <div className="flex justify-between text-green-700 text-xs font-medium pt-1">
                      <span>অর্জিত পয়েন্ট</span>
                      <span className="tabular-nums">
                        +{toBnNumber(sale.pointsEarned ?? 0)}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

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
