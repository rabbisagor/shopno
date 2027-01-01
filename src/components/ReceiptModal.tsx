import { Download, Printer, X } from 'lucide-react';
import type { PosSale } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';

export function ReceiptModal({
  sale,
  onClose,
}: {
  sale: PosSale | null;
  onClose: () => void;
}) {
  if (!sale) return null;

  const downloadPng = () => {
    const width = 420;
    const lineH = 26;
    const height = Math.max(460, 290 + sale.items.length * lineH + 140);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#171717';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px SolaimanLipi, sans-serif';
    ctx.fillText('স্বপ্ন সুপার শপ', width / 2, 42);

    ctx.font = '14px SolaimanLipi, sans-serif';
    ctx.fillStyle = '#525252';
    ctx.fillText(`রশিদ #${toBnNumber(sale.invoiceNo)}`, width / 2, 68);
    ctx.fillText(formatBnDateTime(sale.createdAt), width / 2, 90);

    let y = 122;
    ctx.strokeStyle = '#e5e5e5';
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
    y += 24;

    ctx.textAlign = 'left';
    ctx.font = '14px SolaimanLipi, sans-serif';
    ctx.fillStyle = '#171717';
    for (const item of sale.items) {
      ctx.textAlign = 'left';
      ctx.fillText(`${item.name} × ${toBnNumber(item.quantity)}`, 24, y);
      ctx.textAlign = 'right';
      ctx.fillText(formatTaka(item.total), width - 24, y);
      y += lineH;
    }

    y += 8;
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
    y += 24;

    const row = (label: string, value: string, bold = false) => {
      ctx.font = bold
        ? 'bold 16px SolaimanLipi, sans-serif'
        : '14px SolaimanLipi, sans-serif';
      ctx.fillStyle = bold ? '#171717' : '#525252';
      ctx.textAlign = 'left';
      ctx.fillText(label, 24, y);
      ctx.fillStyle = '#171717';
      ctx.textAlign = 'right';
      ctx.fillText(value, width - 24, y);
      y += 24;
    };

    row('মোট', formatTaka(sale.subtotal));
    if (sale.discount > 0) row('ছাড়', `-${formatTaka(sale.discount)}`);
    if (sale.pointsDiscount && sale.pointsDiscount > 0)
      row('পয়েন্ট ছাড়', `-${formatTaka(sale.pointsDiscount)}`);
    row('সর্বমোট', formatTaka(sale.total), true);
    row('পেমেন্ট', `${getPaymentMethodLabel(sale.paymentMethod)} · ${formatTaka(sale.paid)}`);
    if (sale.change > 0) row('ফেরত', formatTaka(sale.change));
    if (sale.refunded) row('অবস্থা', 'রিফান্ডকৃত', true);

    y += 16;
    ctx.textAlign = 'center';
    ctx.font = '13px SolaimanLipi, sans-serif';
    ctx.fillStyle = '#737373';
    ctx.fillText('ধন্যবাদ, আবার আসবেন!', width / 2, y);

    const link = document.createElement('a');
    link.download = `shwapno-receipt-${sale.invoiceNo}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="receipt-print-area w-full max-w-sm bg-white rounded-2xl border border-neutral-200 max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 shrink-0">
          <span className="text-sm font-bold text-neutral-900">বিক্রয় রশিদ</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 text-sm">
          <div className="text-center space-y-1">
            <div className="text-xl font-bold text-neutral-900">স্বপ্ন সুপার শপ</div>
            <div className="text-xs text-neutral-500 tabular-nums">
              ইনভয়েস #{toBnNumber(sale.invoiceNo)} · {formatBnDateTime(sale.createdAt)}
            </div>
            <div className="text-xs text-neutral-500">ক্যাশিয়ার: {sale.cashierUsername}</div>
            {sale.refunded && (
              <div className="mt-2 py-1.5 px-3 rounded-lg bg-[#FEF2F2] text-[#DC0015] text-xs font-semibold">
                রিফান্ডকৃত{sale.refundReason ? ` · ${sale.refundReason}` : ''}
              </div>
            )}
          </div>

          <div className="border-t border-b border-dashed border-neutral-300 py-3 space-y-2">
            {sale.items.map((item) => (
              <div key={item.productId} className="flex justify-between gap-2 tabular-nums">
                <div className="min-w-0">
                  <div className="text-neutral-900 truncate">{item.name}</div>
                  <div className="text-xs text-neutral-500">
                    {toBnNumber(item.quantity)} {item.unit} × {formatTaka(item.price)}
                  </div>
                </div>
                <div className="font-medium text-neutral-900 shrink-0">
                  {formatTaka(item.total)}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 tabular-nums">
            <div className="flex justify-between text-neutral-600">
              <span>মোট</span>
              <span>{formatTaka(sale.subtotal)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>
                  ছাড়
                  {sale.discountType === 'percent'
                    ? ` (${toBnNumber(sale.discountInputValue)}%)`
                    : ''}
                </span>
                <span>-{formatTaka(sale.discount)}</span>
              </div>
            )}
            {sale.pointsDiscount && sale.pointsDiscount > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>পয়েন্ট ছাড় ({toBnNumber(sale.pointsRedeemed ?? 0)})</span>
                <span>-{formatTaka(sale.pointsDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-neutral-900 pt-2 border-t border-neutral-200">
              <span>সর্বমোট</span>
              <span>{formatTaka(sale.total)}</span>
            </div>
            <div className="flex justify-between text-xs text-neutral-600">
              <span>পরিশোধ ({getPaymentMethodLabel(sale.paymentMethod)})</span>
              <span>{formatTaka(sale.paid)}</span>
            </div>
            {sale.change > 0 && (
              <div className="flex justify-between text-xs text-neutral-600">
                <span>ফেরত</span>
                <span>{formatTaka(sale.change)}</span>
              </div>
            )}
            {sale.memberName && (
              <div className="pt-2 border-t border-neutral-100 text-xs text-neutral-600 flex justify-between">
                <span>মেম্বার: {sale.memberName}</span>
                <span>+{toBnNumber(sale.pointsEarned ?? 0)} পয়েন্ট</span>
              </div>
            )}
          </div>
        </div>

        <div className="no-print grid grid-cols-2 gap-2.5 p-4 border-t border-neutral-200 shrink-0 bg-neutral-50">
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-900 text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট</span>
          </button>
        </div>
      </div>
    </div>
  );
}
