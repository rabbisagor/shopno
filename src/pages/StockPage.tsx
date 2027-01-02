import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Loader2,
  Minus,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { compressImageFile, formatTaka, toBnNumber } from '../utils/bn';
import { printProductsReport } from '../utils/printReport';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { ProductThumb } from '../components/ProductThumb';

const UNIT_OPTIONS = ['পিস', 'কেজি', 'গ্রাম', 'লিটার', 'প্যাকেট', 'ডজন', 'বোতল'];

function getExpiryMeta(expiryDate?: string): {
  status: 'expired' | 'soon' | 'ok' | 'none';
  label: string;
  className: string;
} {
  if (!expiryDate) {
    return { status: 'none', label: '—', className: 'text-neutral-400' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { status: 'none', label: expiryDate, className: 'text-neutral-500' };
  }
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) {
    return {
      status: 'expired',
      label: `মেয়াদোত্তীর্ণ (${toBnNumber(expiryDate)})`,
      className: 'bg-[#FEF2F2] text-[#DC0015] border border-[#DC0015]/25 px-2 py-0.5 rounded font-semibold',
    };
  }
  if (diffDays <= 30) {
    return {
      status: 'soon',
      label: `${toBnNumber(diffDays)} দিন বাকি`,
      className: 'bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded font-semibold',
    };
  }
  return {
    status: 'ok',
    label: toBnNumber(expiryDate),
    className: 'text-neutral-600',
  };
}

export function StockPage() {
  const {
    user,
    products,
    categories,
    addProduct,
    updateProduct,
    adjustStock,
    deleteProduct,
  } = useStore();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [onlyExpiring, setOnlyExpiring] = useState(false);
  const [visibleCount, setVisibleCount] = useState(60);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formUnit, setFormUnit] = useState('পিস');
  const [formStock, setFormStock] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formImage, setFormImage] = useState('');
  const [formExpiry, setFormExpiry] = useState('');
  const [formError, setFormError] = useState('');

  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printScope, setPrintScope] = useState<'all' | 'filtered'>('all');
  const [printWithImages, setPrintWithImages] = useState(true);
  const [printing, setPrinting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (onlyLowStock && p.stock > 5) return false;
      if (onlyExpiring) {
        const meta = getExpiryMeta(p.expiryDate);
        if (meta.status !== 'expired' && meta.status !== 'soon') return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter, onlyLowStock, onlyExpiring]);

  const visibleProducts = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  useEffect(() => {
    setVisibleCount(60);
  }, [search, catFilter, onlyLowStock, onlyExpiring]);

  const stats = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const lowStock = products.filter((p) => p.stock <= 5).length;
    const expiringCount = products.filter((p) => {
      const s = getExpiryMeta(p.expiryDate).status;
      return s === 'expired' || s === 'soon';
    }).length;
    const stockValue = products.reduce((sum, p) => sum + p.price * p.stock, 0);
    return { totalProducts: products.length, totalUnits, lowStock, expiringCount, stockValue };
  }, [products]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== 'cashier' && user.role !== 'super_admin') {
    return <Navigate to="/" replace />;
  }

  const isAdmin = user.role === 'super_admin';

  const openAdd = () => {
    setEditing(null);
    setFormName('');
    setFormBrand('');
    setFormCategory(categories[0] ?? '');
    setFormPrice('');
    setFormUnit('পিস');
    setFormStock('');
    setFormCode('');
    setFormImage('');
    setFormExpiry('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setFormName(p.name);
    setFormBrand(p.brand ?? '');
    setFormCategory(p.category);
    setFormPrice(String(p.price));
    setFormUnit(p.unit);
    setFormStock(String(p.stock));
    setFormCode(p.code);
    setFormImage(p.image ?? '');
    setFormExpiry(p.expiryDate ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setFormImage(dataUrl);
      setFormError('');
    } catch {
      setFormError('ছবি লোড করা যায়নি');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const price = Number(formPrice);
    const stock = Number(formStock);
    if (!formName.trim() || !formCode.trim() || !formCategory.trim()) {
      setFormError('নাম, ক্যাটাগরি ও বারকোড পূরণ করুন');
      return;
    }
    if (Number.isNaN(price) || price < 0 || Number.isNaN(stock) || stock < 0) {
      setFormError('সঠিক দাম ও স্টক সংখ্যা লিখুন');
      return;
    }
    const payload = {
      name: formName.trim(),
      brand: formBrand.trim() || undefined,
      category: formCategory.trim(),
      price,
      unit: formUnit,
      stock: Math.floor(stock),
      code: formCode.trim(),
      image: formImage || undefined,
      expiryDate: formExpiry.trim() || undefined,
    };
    if (editing) {
      updateProduct(editing.id, payload);
    } else {
      addProduct(payload);
    }
    setModalOpen(false);
  };

  const handlePrintProducts = async () => {
    const targetList = printScope === 'filtered' ? filtered : products;
    if (targetList.length === 0) return;
    setPrinting(true);
    try {
      const subtitleParts: string[] = [];
      if (printScope === 'filtered') {
        if (catFilter !== 'all') subtitleParts.push(`ক্যাটাগরি: ${catFilter}`);
        if (onlyLowStock) subtitleParts.push('শুধু কম স্টক');
        if (onlyExpiring) subtitleParts.push('শুধু এক্সপায়ারি সতর্কতা');
        if (search.trim()) subtitleParts.push(`সার্চ: ${search.trim()}`);
      }
      await printProductsReport(targetList, {
        title:
          printScope === 'all'
            ? 'সকল পণ্যের স্টক ও এক্সপায়ারি তালিকা'
            : 'ফিল্টারকৃত পণ্যের স্টক ও এক্সপায়ারি তালিকা',
        subtitle: subtitleParts.join(' · ') || 'পণ্যের ছবি, বিবরণ, দাম, স্টক ও মেয়াদ',
        includeImages: printWithImages,
      });
      setPrintModalOpen(false);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="স্টক" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* KPI Row */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট পণ্য</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {toBnNumber(stats.totalProducts)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট স্টক সংখ্যা</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {toBnNumber(stats.totalUnits)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">কম স্টক (৫ বা কম)</div>
            <div className="mt-1.5 text-2xl font-bold text-[#DC0015] tabular-nums">
              {toBnNumber(stats.lowStock)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">এক্সপায়ারি সতর্কতা</div>
            <div className="mt-1.5 text-2xl font-bold text-amber-600 tabular-nums">
              {toBnNumber(stats.expiringCount)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 col-span-2 md:col-span-1">
            <div className="text-xs sm:text-sm text-neutral-500">মোট স্টক মূল্য</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {formatTaka(stats.stockValue)}
            </div>
          </div>
        </section>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="পণ্য, ব্র্যান্ড বা কোড..."
              className="w-full pl-10 pr-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
          >
            <option value="all">সব ক্যাটাগরি</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOnlyLowStock((prev) => !prev)}
            className={`px-3.5 py-2 text-sm rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              onlyLowStock
                ? 'bg-[#FEF2F2] border-[#DC0015] text-[#DC0015] font-medium'
                : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            কম স্টক ({toBnNumber(stats.lowStock)})
          </button>
          <button
            type="button"
            onClick={() => setOnlyExpiring((prev) => !prev)}
            className={`px-3.5 py-2 text-sm rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              onlyExpiring
                ? 'bg-amber-50 border-amber-500 text-amber-800 font-medium'
                : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            এক্সপায়ারি ({toBnNumber(stats.expiringCount)})
          </button>
          <button
            type="button"
            onClick={() => {
              setPrintScope(filtered.length !== products.length ? 'filtered' : 'all');
              setPrintModalOpen(true);
            }}
            disabled={products.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>পিডিএফ / প্রিন্ট</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন পণ্য</span>
            </button>
          )}
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-3">
          {visibleProducts.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-neutral-200 rounded-xl p-3.5 space-y-3"
            >
              <div className="flex items-center gap-3">
                <ProductThumb src={p.image} alt={p.name} className="w-14 h-14 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-neutral-900 truncate">{p.name}</div>
                  <div className="text-xs text-neutral-500 tabular-nums">
                    {p.brand ? `${p.brand} · ` : ''}
                    {p.code} · {formatTaka(p.price)} / {p.unit}
                  </div>
                  <div className="mt-1 text-[11px] tabular-nums">
                    {(() => {
                      const exp = getExpiryMeta(p.expiryDate);
                      return (
                        <span className={exp.className}>
                          মেয়াদ: {exp.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-neutral-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustStock(p.id, p.stock - 1)}
                    aria-label="স্টক কমান"
                    className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span
                    className={`min-w-[44px] text-center font-bold tabular-nums text-sm ${
                      p.stock <= 5 ? 'text-[#DC0015]' : 'text-neutral-900'
                    }`}
                  >
                    {toBnNumber(p.stock)}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustStock(p.id, p.stock + 1)}
                    aria-label="স্টক বাড়ান"
                    className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      aria-label="সম্পাদনা"
                      className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-neutral-900 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(p.id)}
                      aria-label="মুছুন"
                      className="p-2 rounded-lg border border-neutral-200 text-neutral-500 hover:text-[#DC0015] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                <tr>
                  <th className="text-left font-medium px-4 py-3">পণ্য</th>
                  <th className="text-left font-medium px-4 py-3">কোড</th>
                  <th className="text-left font-medium px-4 py-3">ক্যাটাগরি</th>
                  <th className="text-left font-medium px-4 py-3">এক্সপায়ারি</th>
                  <th className="text-right font-medium px-4 py-3">দাম</th>
                  <th className="text-center font-medium px-4 py-3">স্টক</th>
                  {isAdmin && <th className="text-right font-medium px-4 py-3">অ্যাকশন</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {visibleProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-neutral-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProductThumb src={p.image} alt={p.name} className="w-10 h-10 rounded-lg" />
                        <div className="min-w-0">
                          <div className="font-medium text-neutral-900">{p.name}</div>
                          {p.brand && <div className="text-xs text-neutral-500">{p.brand}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-neutral-600 tabular-nums whitespace-nowrap">
                      {p.code}
                    </td>
                    <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">{p.category}</td>
                    <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap">
                      {(() => {
                        const exp = getExpiryMeta(p.expiryDate);
                        return <span className={exp.className}>{exp.label}</span>;
                      })()}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatTaka(p.price)}
                      <span className="text-xs font-normal text-neutral-500"> / {p.unit}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustStock(p.id, p.stock - 1)}
                          aria-label="কমান"
                          className="w-7 h-7 rounded-md border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span
                          className={`w-10 text-center font-bold tabular-nums ${
                            p.stock <= 5 ? 'text-[#DC0015]' : 'text-neutral-900'
                          }`}
                        >
                          {toBnNumber(p.stock)}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustStock(p.id, p.stock + 1)}
                          aria-label="বাড়ান"
                          className="w-7 h-7 rounded-md border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label="সম্পাদনা"
                            className="p-1.5 rounded-md text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(p.id)}
                            aria-label="মুছুন"
                            className="p-1.5 rounded-md text-neutral-500 hover:text-[#DC0015] hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {filtered.length > visibleCount && (
          <div className="flex flex-col items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 60)}
              className="px-5 py-2 rounded-lg bg-white border border-neutral-300 hover:border-[#DC0015] hover:text-[#DC0015] text-sm font-semibold text-neutral-800 transition-colors cursor-pointer"
            >
              আরও পণ্য দেখুন ({toBnNumber(filtered.length - visibleCount)}টি বাকি)
            </button>
            <span className="text-xs text-neutral-500 tabular-nums">
              দেখানো হচ্ছে {toBnNumber(visibleProducts.length)} / {toBnNumber(filtered.length)}টি
            </span>
          </div>
        )}
      </main>

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 shrink-0">
              <h2 className="text-base font-bold text-neutral-900">
                {editing ? 'পণ্য সম্পাদনা' : 'নতুন পণ্য যোগ করুন'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">পণ্যের নাম</label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ব্র্যান্ড</label>
                  <input
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ক্যাটাগরি</label>
                  <input
                    list="stock-cat-list"
                    required
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                  <datalist id="stock-cat-list">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">বারকোড / কোড</label>
                  <input
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">দাম (৳)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">স্টক</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">একক</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-neutral-600 mb-1">
                  এক্সপায়ারি তারিখ <span className="text-neutral-400">(ঐচ্ছিক)</span>
                </label>
                <input
                  type="date"
                  value={formExpiry}
                  onChange={(e) => setFormExpiry(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:border-[#DC0015]"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 hover:bg-neutral-50 text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{formImage ? 'ছবি পরিবর্তন' : 'ছবি আপলোড'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                {formImage && (
                  <ProductThumb src={formImage} alt="preview" className="w-10 h-10 rounded-lg" />
                )}
              </div>

              {formError && <p className="text-xs text-[#DC0015]">{formError}</p>}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white font-semibold cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Print / PDF Export Modal */}
      {printModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !printing && setPrintModalOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-neutral-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
              <h2 className="text-base font-bold text-neutral-900">
                পিডিএফ ডাউনলোড / প্রিন্ট
              </h2>
              <button
                type="button"
                disabled={printing}
                onClick={() => setPrintModalOpen(false)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm">
              <div className="space-y-2">
                <div className="text-xs font-medium text-neutral-600">কোন তালিকা প্রিন্ট করবেন?</div>
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-neutral-200 cursor-pointer hover:bg-neutral-50">
                  <input
                    type="radio"
                    name="stock-print-scope"
                    checked={printScope === 'all'}
                    onChange={() => setPrintScope('all')}
                    className="accent-[#DC0015]"
                  />
                  <span className="flex-1">সব পণ্য ({toBnNumber(products.length)}টি)</span>
                </label>
                {filtered.length !== products.length && (
                  <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-neutral-200 cursor-pointer hover:bg-neutral-50">
                    <input
                      type="radio"
                      name="stock-print-scope"
                      checked={printScope === 'filtered'}
                      onChange={() => setPrintScope('filtered')}
                      className="accent-[#DC0015]"
                    />
                    <span className="flex-1">ফিল্টারকৃত পণ্য ({toBnNumber(filtered.length)}টি)</span>
                  </label>
                )}
              </div>

              <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-neutral-200 cursor-pointer hover:bg-neutral-50">
                <input
                  type="checkbox"
                  checked={printWithImages}
                  onChange={(e) => setPrintWithImages(e.target.checked)}
                  className="w-4 h-4 accent-[#DC0015]"
                />
                <span>পণ্যের ছবিসহ</span>
              </label>

              <p className="text-xs text-neutral-500">
                প্রিন্ট ডায়ালগ খুললে &ldquo;Save as PDF&rdquo; বেছে নিয়ে পিডিএফ হিসেবে সংরক্ষণ করতে পারবেন।
              </p>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={printing || (printScope === 'filtered' ? filtered.length === 0 : products.length === 0)}
                  onClick={() => void handlePrintProducts()}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {printing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Printer className="w-4 h-4" />
                  )}
                  <span>{printing ? 'প্রস্তুত হচ্ছে...' : 'পিডিএফ / প্রিন্ট'}</span>
                </button>
                <button
                  type="button"
                  disabled={printing}
                  onClick={() => setPrintModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
