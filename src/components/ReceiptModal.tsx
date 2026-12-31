import { Printer, X } from 'lucide-react';
import type { OnlineOrder, PosSale } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { BrandLogo } from './BrandLogo';

interface ReceiptModalProps {
  order?: OnlineOrder | null;
  sale?: PosSale | null;
  onClose: () => void;
}

export function ReceiptModal({ order, sale, onClose }: ReceiptModalProps) {
  if (!order && !sale) return null;

  const isSale = Boolean(sale);
  const title = isSale ? 'বিক্রয় রশিদ' : 'অর্ডার রশিদ';
  const refNo = sale ? sale.invoiceNo : order?.orderNo ?? '';
  const createdAt = sale ? sale.createdAt : order?.createdAt ?? '';
  const items = sale ? sale.items : order?.items ?? [];
  const subtotal = sale ? sale.subtotal : order?.subtotal ?? 0;
  const total = sale ? sale.total : order?.total ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-neutral-200 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200">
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

        <div id="print-receipt-area" className="p-5 text-sm text-neutral-800 space-y-4">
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
                <span className="text-neutral-500">ক্রেতা</span>
                <span className="font-medium text-neutral-900 text-right">{order.customerName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-neutral-500">মোবাইল</span>
                <span className="tabular-nums text-neutral-900">{toBnNumber(order.customerPhone)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-neutral-500">ঠিকানা</span>
                <span className="text-neutral-900 text-right">{order.customerAddress}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-neutral-500">অবস্থা</span>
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

        <div className="flex items-center gap-3 px-5 py-3.5 border-t border-neutral-200 bg-neutral-50">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            বন্ধ
          </button>
        </div>
      </div>
    </div>
  );
}
