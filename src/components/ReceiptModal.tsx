import { Download, Printer, X } from 'lucide-react';
import type { PosSale } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';

/**
 * Generates deterministic crisp barcode bar widths from an invoice number
 * so receipts render an authentic scannable-style barcode offline.
 */
function buildBarcodePattern(code: string): number[] {
  const safe = code || '2001';
  const bars: number[] = [2, 1, 1, 2]; // start guard
  for (let i = 0; i < safe.length; i++) {
    const c = safe.charCodeAt(i);
    bars.push(((c + i) % 3) + 1);
    bars.push(((c * 3 + i) % 2) + 1);
    bars.push(((c * 7) % 3) + 1);
    bars.push(1);
  }
  bars.push(1, 2, 1, 1, 2, 1, 2); // end guard
  return bars;
}

function ReceiptBarcode({ code }: { code: string }) {
  const bars = buildBarcodePattern(code);
  const totalUnits = bars.reduce((s, w) => s + w, 0);
  const unitW = 2;
  const height = 42;
  let x = 0;

  return (
    <div className="flex flex-col items-center gap-1 pt-2">
      <svg
        width={totalUnits * unitW}
        height={height}
        viewBox={`0 0 ${totalUnits * unitW} ${height}`}
        className="max-w-full h-10"
        aria-label={`ইনভয়েস বারকোড ${code}`}
      >
        {bars.map((w, idx) => {
          const rectX = x;
          x += w * unitW;
          if (idx % 2 !== 0) return null;
          return (
            <rect
              key={idx}
              x={rectX}
              y={0}
              width={w * unitW}
              height={height}
              fill="#111827"
            />
          );
        })}
      </svg>
      <div className="text-[11px] tracking-[0.22em] text-neutral-600 tabular-nums font-medium">
        *INV-{code}*
      </div>
    </div>
  );
}

export function ReceiptModal({
  sale,
  onClose,
}: {
  sale: PosSale | null;
  onClose: () => void;
}) {
  if (!sale) return null;

  const totalUnits = sale.items.reduce((s, i) => s + i.quantity, 0);
  const cashierDisplay = sale.cashierName || sale.cashierUsername;

  const downloadPng = () => {
    const scale = 2;
    const width = 400;
    const padX = 24;
    const lineCount = sale.items.length;
    const extraMemberH = sale.memberName ? 68 : 0;
    const extraDiscH =
      (sale.discount > 0 ? 22 : 0) +
      (sale.pointsDiscount && sale.pointsDiscount > 0 ? 22 : 0);
    const height = Math.max(560, 360 + lineCount * 38 + extraMemberH + extraDiscH + 130);

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);

    // Crisp white paper background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Top crimson accent bar
    ctx.fillStyle = '#DC0015';
    ctx.fillRect(0, 0, width, 6);

    const drawDashed = (yPos: number) => {
      ctx.save();
      ctx.strokeStyle = '#d4d4d4';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(padX, yPos);
      ctx.lineTo(width - padX, yPos);
      ctx.stroke();
      ctx.restore();
    };

    const drawContent = (logoImg?: HTMLImageElement) => {
      let y = 26;

      if (logoImg) {
        const logoSize = 46;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect((width - logoSize) / 2, y, logoSize, logoSize, 10);
        ctx.clip();
        ctx.drawImage(logoImg, (width - logoSize) / 2, y, logoSize, logoSize);
        ctx.restore();
        y += logoSize + 10;
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 22px SolaimanLipi, sans-serif';
      ctx.fillText('স্বপ্ন সুপার শপ', width / 2, y + 14);
      y += 26;

      ctx.fillStyle = '#525252';
      ctx.font = '12px SolaimanLipi, sans-serif';
      ctx.fillText('shopno1-eta.vercel.app', width / 2, y + 6);
      y += 18;

      ctx.fillStyle = '#111827';
      ctx.font = 'bold 12px SolaimanLipi, sans-serif';
      ctx.fillText('ক্যাশ মেমো / বিক্রয় রশিদ', width / 2, y + 6);
      y += 20;

      drawDashed(y);
      y += 18;

      // Meta grid
      ctx.font = '12px SolaimanLipi, sans-serif';
      const metaRow = (l1: string, v1: string, l2: string, v2: string) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#737373';
        ctx.fillText(l1, padX, y);
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 12px SolaimanLipi, sans-serif';
        ctx.fillText(v1, padX + 54, y);

        ctx.font = '12px SolaimanLipi, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#737373';
        ctx.fillText(l2, width - padX - 70, y);
        ctx.fillStyle = '#111827';
        ctx.fillText(v2, width - padX, y);
        y += 20;
      };

      metaRow('ইনভয়েস:', `#${toBnNumber(sale.invoiceNo)}`, 'পেমেন্ট:', getPaymentMethodLabel(sale.paymentMethod));

      ctx.textAlign = 'left';
      ctx.fillStyle = '#737373';
      ctx.font = '12px SolaimanLipi, sans-serif';
      ctx.fillText('তারিখ:', padX, y);
      ctx.fillStyle = '#111827';
      ctx.fillText(formatBnDateTime(sale.createdAt), padX + 54, y);
      y += 19;

      ctx.fillStyle = '#737373';
      ctx.fillText('ক্যাশিয়ার:', padX, y);
      ctx.fillStyle = '#111827';
      ctx.fillText(cashierDisplay, padX + 54, y);
      y += 18;

      if (sale.memberName) {
        ctx.fillStyle = '#fef2f2';
        ctx.strokeStyle = '#fecaca';
        ctx.beginPath();
        ctx.roundRect(padX, y, width - padX * 2, 54, 8);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 12px SolaimanLipi, sans-serif';
        ctx.fillText(`মেম্বার: ${sale.memberName}`, padX + 10, y + 20);
        if (sale.memberPhone) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#525252';
          ctx.font = '11px SolaimanLipi, sans-serif';
          ctx.fillText(sale.memberPhone, width - padX - 10, y + 20);
        }
        ctx.textAlign = 'left';
        ctx.fillStyle = '#b80012';
        ctx.font = '11px SolaimanLipi, sans-serif';
        ctx.fillText(`অর্জিত পয়েন্ট: +${toBnNumber(sale.pointsEarned ?? 0)}`, padX + 10, y + 40);
        if (sale.memberPointsAfter !== undefined) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#111827';
          ctx.fillText(
            `মোট পয়েন্ট: ${toBnNumber(sale.memberPointsAfter)}`,
            width - padX - 10,
            y + 40
          );
        }
        y += 66;
      }

      drawDashed(y);
      y += 16;

      // Table header
      ctx.font = 'bold 12px SolaimanLipi, sans-serif';
      ctx.fillStyle = '#404040';
      ctx.textAlign = 'left';
      ctx.fillText('পণ্য ও দর', padX, y);
      ctx.textAlign = 'right';
      ctx.fillText('পরিমাণ', width - padX - 88, y);
      ctx.fillText('মোট', width - padX, y);
      y += 10;

      ctx.strokeStyle = '#e5e5e5';
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(width - padX, y);
      ctx.stroke();
      y += 18;

      for (const item of sale.items) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 12.5px SolaimanLipi, sans-serif';
        const nameText = item.name.length > 26 ? `${item.name.slice(0, 25)}…` : item.name;
        ctx.fillText(nameText, padX, y);

        ctx.textAlign = 'right';
        ctx.font = '12px SolaimanLipi, sans-serif';
        ctx.fillText(`${toBnNumber(item.quantity)} ${item.unit}`, width - padX - 88, y);
        ctx.font = 'bold 12.5px SolaimanLipi, sans-serif';
        ctx.fillText(formatTaka(item.total), width - padX, y);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#737373';
        ctx.font = '11px SolaimanLipi, sans-serif';
        ctx.fillText(`দর: ${formatTaka(item.price)} / ${item.unit}`, padX, y + 15);
        y += 36;
      }

      drawDashed(y);
      y += 18;

      const sumRow = (label: string, value: string, bold = false, accent = false) => {
        ctx.font = bold
          ? 'bold 15px SolaimanLipi, sans-serif'
          : '12.5px SolaimanLipi, sans-serif';
        ctx.fillStyle = bold ? '#111827' : '#525252';
        ctx.textAlign = 'left';
        ctx.fillText(label, padX, y);
        ctx.fillStyle = accent ? '#DC0015' : '#111827';
        ctx.textAlign = 'right';
        ctx.fillText(value, width - padX, y);
        y += bold ? 26 : 20;
      };

      sumRow(
        `উপমোট (${toBnNumber(sale.items.length)} আইটেম, ${toBnNumber(totalUnits)} পিস)`,
        formatTaka(sale.subtotal)
      );
      if (sale.discount > 0) {
        sumRow(
          `ডিসকাউন্ট${sale.discountType === 'percent' ? ` (${toBnNumber(sale.discountInputValue)}%)` : ''}`,
          `-${formatTaka(sale.discount)}`
        );
      }
      if (sale.pointsDiscount && sale.pointsDiscount > 0) {
        sumRow(`পয়েন্ট ছাড় (${toBnNumber(sale.pointsRedeemed ?? 0)})`, `-${formatTaka(sale.pointsDiscount)}`);
      }

      y += 4;
      ctx.fillStyle = '#f5f5f5';
      ctx.beginPath();
      ctx.roundRect(padX - 4, y - 16, width - padX * 2 + 8, 30, 6);
      ctx.fill();
      y += 4;
      sumRow('সর্বমোট বিল', formatTaka(sale.total), true, true);

      sumRow(`পরিশোধ (${getPaymentMethodLabel(sale.paymentMethod)})`, formatTaka(sale.paid));
      if (sale.change > 0) sumRow('ফেরত (চেঞ্জ)', formatTaka(sale.change));
      if (sale.refunded) sumRow('অবস্থা', 'রিফান্ডকৃত', true, true);

      y += 8;
      // Barcode
      const bars = buildBarcodePattern(sale.invoiceNo);
      const barUnit = 2;
      const barW = bars.reduce((s, w) => s + w, 0) * barUnit;
      let bx = (width - barW) / 2;
      ctx.fillStyle = '#111827';
      bars.forEach((w, idx) => {
        if (idx % 2 === 0) ctx.fillRect(bx, y, w * barUnit, 34);
        bx += w * barUnit;
      });
      y += 48;

      ctx.textAlign = 'center';
      ctx.fillStyle = '#525252';
      ctx.font = '10.5px sans-serif';
      ctx.fillText(`*INV-${sale.invoiceNo}*`, width / 2, y);
      y += 22;

      ctx.fillStyle = '#111827';
      ctx.font = 'bold 12px SolaimanLipi, sans-serif';
      ctx.fillText('স্বপ্ন সুপার শপ থেকে কেনাকাটার জন্য ধন্যবাদ!', width / 2, y);
      y += 17;
      ctx.fillStyle = '#737373';
      ctx.font = '10.5px SolaimanLipi, sans-serif';
      ctx.fillText('পণ্য পরিবর্তনের ক্ষেত্রে ৩ দিনের মধ্যে এই রশিদসহ আসুন।', width / 2, y);

      const link = document.createElement('a');
      link.download = `shwapno-receipt-${sale.invoiceNo}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => drawContent(img);
    img.onerror = () => drawContent(undefined);
    img.src = '/assets/aistudio/unnamed_247a979a.png';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
      onClick={onClose}
    >
      <div
        className="receipt-print-area w-full max-w-[385px] bg-white rounded-2xl border border-neutral-200 shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden anim-popup-card-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between px-4 py-3 border-b border-neutral-200 shrink-0">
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

        {/* Brand top strip */}
        <div className="h-1.5 bg-[#DC0015] w-full shrink-0" />

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3.5 text-sm bg-white">
          {/* Header */}
          <div className="text-center space-y-1">
            <img
              src="/assets/aistudio/unnamed_247a979a.png"
              alt="স্বপ্ন"
              className="w-12 h-12 rounded-xl object-cover mx-auto shadow-sm border border-neutral-200"
            />
            <div className="text-xl font-bold text-neutral-900 leading-tight pt-1">
              স্বপ্ন সুপার শপ
            </div>
            <div className="text-[11px] text-neutral-500 tracking-wide">
              shopno1-eta.vercel.app
            </div>
            <div className="inline-block mt-1 px-2.5 py-0.5 rounded bg-neutral-100 text-[11px] font-bold text-neutral-700">
              ক্যাশ মেমো / বিক্রয় রশিদ
            </div>
            {sale.refunded && (
              <div className="mt-2 py-1.5 px-3 rounded-lg bg-[#FEF2F2] border border-[#DC0015]/25 text-[#DC0015] text-xs font-semibold">
                রিফান্ডকৃত{sale.refundReason ? ` · ${sale.refundReason}` : ''}
              </div>
            )}
          </div>

          {/* Invoice metadata */}
          <div className="border-t border-b border-dashed border-neutral-300 py-2.5 grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs tabular-nums">
            <div className="flex justify-between gap-1">
              <span className="text-neutral-500">ইনভয়েস:</span>
              <span className="font-bold text-neutral-900">#{toBnNumber(sale.invoiceNo)}</span>
            </div>
            <div className="flex justify-between gap-1">
              <span className="text-neutral-500">পেমেন্ট:</span>
              <span className="font-semibold text-neutral-900">
                {getPaymentMethodLabel(sale.paymentMethod)}
              </span>
            </div>
            <div className="col-span-2 flex justify-between gap-2">
              <span className="text-neutral-500 shrink-0">তারিখ ও সময়:</span>
              <span className="font-medium text-neutral-900 text-right">
                {formatBnDateTime(sale.createdAt)}
              </span>
            </div>
            <div className="col-span-2 flex justify-between gap-2">
              <span className="text-neutral-500 shrink-0">ক্যাশিয়ার:</span>
              <span className="font-medium text-neutral-900 text-right truncate">
                {cashierDisplay}
              </span>
            </div>
          </div>

          {/* Member loyalty card */}
          {sale.memberName && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#DC0015]/20 px-3 py-2.5 text-xs space-y-1 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-neutral-900 truncate">
                  মেম্বার: {sale.memberName}
                </span>
                {sale.memberPhone && (
                  <span className="text-neutral-600 shrink-0">{sale.memberPhone}</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#B80012] font-semibold">
                  অর্জিত: +{toBnNumber(sale.pointsEarned ?? 0)} পয়েন্ট
                </span>
                {sale.memberPointsAfter !== undefined && (
                  <span className="text-neutral-800 font-semibold">
                    মোট পয়েন্ট: {toBnNumber(sale.memberPointsAfter)}
                  </span>
                )}
              </div>
              {sale.pointsRedeemed && sale.pointsRedeemed > 0 && (
                <div className="text-[11px] text-neutral-600">
                  রিডিমকৃত পয়েন্ট: {toBnNumber(sale.pointsRedeemed)}
                </div>
              )}
            </div>
          )}

          {/* Itemized table */}
          <div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-300 text-neutral-600">
                  <th className="text-left font-bold pb-1.5">পণ্য ও দর</th>
                  <th className="text-center font-bold pb-1.5 whitespace-nowrap">পরিমাণ</th>
                  <th className="text-right font-bold pb-1.5 whitespace-nowrap">মোট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-neutral-200 tabular-nums">
                {sale.items.map((item) => (
                  <tr key={item.productId}>
                    <td className="py-2 pr-2 align-top">
                      <div className="font-semibold text-neutral-900 leading-snug">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        দর: {formatTaka(item.price)} / {item.unit}
                      </div>
                    </td>
                    <td className="py-2 px-1 text-center align-top text-neutral-800 whitespace-nowrap">
                      {toBnNumber(item.quantity)} {item.unit}
                    </td>
                    <td className="py-2 pl-2 text-right align-top font-bold text-neutral-900 whitespace-nowrap">
                      {formatTaka(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals summary */}
          <div className="border-t border-dashed border-neutral-300 pt-2.5 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between text-neutral-600">
              <span>
                উপমোট ({toBnNumber(sale.items.length)} আইটেম, {toBnNumber(totalUnits)} পিস)
              </span>
              <span className="font-medium text-neutral-900">{formatTaka(sale.subtotal)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>
                  ডিসকাউন্ট
                  {sale.discountType === 'percent'
                    ? ` (${toBnNumber(sale.discountInputValue)}%)`
                    : ''}
                </span>
                <span className="font-medium text-emerald-700">
                  -{formatTaka(sale.discount)}
                </span>
              </div>
            )}
            {sale.pointsDiscount && sale.pointsDiscount > 0 && (
              <div className="flex justify-between text-neutral-600">
                <span>পয়েন্ট ছাড় ({toBnNumber(sale.pointsRedeemed ?? 0)})</span>
                <span className="font-medium text-emerald-700">
                  -{formatTaka(sale.pointsDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-neutral-500 text-[11px]">
              <span>ভ্যাট</span>
              <span>অন্তর্ভুক্ত</span>
            </div>

            <div className="mt-2 px-3 py-2 rounded-lg bg-neutral-100 flex justify-between items-center text-base font-bold text-neutral-900">
              <span>সর্বমোট বিল</span>
              <span className="text-[#DC0015]">{formatTaka(sale.total)}</span>
            </div>

            <div className="pt-1 flex justify-between text-neutral-700">
              <span>পরিশোধ ({getPaymentMethodLabel(sale.paymentMethod)})</span>
              <span className="font-semibold">{formatTaka(sale.paid)}</span>
            </div>
            {sale.change > 0 && (
              <div className="flex justify-between text-neutral-700">
                <span>ফেরত (চেঞ্জ)</span>
                <span className="font-semibold">{formatTaka(sale.change)}</span>
              </div>
            )}
          </div>

          {/* Barcode & Footer */}
          <div className="border-t border-dashed border-neutral-300 pt-2 text-center space-y-1.5">
            <ReceiptBarcode code={sale.invoiceNo} />
            <p className="text-xs font-bold text-neutral-900 pt-1">
              স্বপ্ন সুপার শপ থেকে কেনাকাটার জন্য ধন্যবাদ!
            </p>
            <p className="text-[11px] text-neutral-500">
              পণ্য ফেরত বা পরিবর্তনের ক্ষেত্রে ৩ দিনের মধ্যে এই রশিদসহ আসুন।
            </p>
          </div>
        </div>

        <div className="no-print grid grid-cols-2 gap-2.5 p-3.5 border-t border-neutral-200 shrink-0 bg-neutral-50">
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
