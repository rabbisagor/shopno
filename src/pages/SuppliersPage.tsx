import { FormEvent, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { MapPin, Pencil, Phone, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Supplier } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { printSuppliersReport } from '../utils/printReport';
import { AdminHeader } from '../components/AdminHeaderMenu';

export function SuppliersPage() {
  const { user, suppliers, addSupplier, updateSupplier, deleteSupplier } = useStore();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [productsNote, setProductsNote] = useState('');
  const [dueAmount, setDueAmount] = useState('0');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.company.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.productsNote ?? '').toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const totalDue = useMemo(
    () => suppliers.reduce((sum, s) => sum + (s.dueAmount || 0), 0),
    [suppliers]
  );

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCompany('');
    setPhone('');
    setAddress('');
    setProductsNote('');
    setDueAmount('0');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setName(s.name);
    setCompany(s.company);
    setPhone(s.phone);
    setAddress(s.address ?? '');
    setProductsNote(s.productsNote ?? '');
    setDueAmount(String(s.dueAmount));
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim() || !phone.trim()) {
      setError('নাম, কোম্পানি ও ফোন নম্বর দিন');
      return;
    }
    const payload = {
      name: name.trim(),
      company: company.trim(),
      phone: phone.trim(),
      address: address.trim() || undefined,
      productsNote: productsNote.trim() || undefined,
      dueAmount: Math.max(0, Number(dueAmount) || 0),
    };
    if (editing) {
      updateSupplier(editing.id, payload);
    } else {
      addSupplier(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="সরবরাহকারী" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <section className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট সরবরাহকারী</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{toBnNumber(suppliers.length)}</div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট বকেয়া</div>
            <div className="mt-1 text-2xl font-bold text-[#DC0015] tabular-nums">
              {formatTaka(totalDue)}
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম, কোম্পানি বা পণ্য..."
              className="w-full pl-10 pr-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              void printSuppliersReport(filtered, {
                title: search.trim()
                  ? `ফিল্টারকৃত সরবরাহকারীর তালিকা (${search.trim()})`
                  : 'সকল সরবরাহকারীর তালিকা',
              })
            }
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>{search.trim() ? `প্রিন্ট (${toBnNumber(filtered.length)})` : 'সব প্রিন্ট'}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন সরবরাহকারী</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-neutral-900 truncate">{s.company}</div>
                  <div className="text-xs text-neutral-500 truncate">{s.name}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-neutral-500">বকেয়া</div>
                  <div
                    className={`text-sm font-bold tabular-nums ${
                      s.dueAmount > 0 ? 'text-[#DC0015]' : 'text-emerald-700'
                    }`}
                  >
                    {s.dueAmount > 0 ? formatTaka(s.dueAmount) : 'পরিশোধিত'}
                  </div>
                </div>
              </div>

              <div className="text-xs text-neutral-600 space-y-1.5 pt-2.5 border-t border-neutral-100">
                <div className="flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  <span>{s.phone}</span>
                </div>
                {s.address && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span className="truncate">{s.address}</span>
                  </div>
                )}
                {s.productsNote && (
                  <div className="text-neutral-500 pt-1">পণ্য: {s.productsNote}</div>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => void printSuppliersReport([s], { single: true })}
                  aria-label="প্রিন্ট"
                  title="প্রিন্ট করুন"
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  aria-label="সম্পাদনা"
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteSupplier(s.id)}
                  aria-label="মুছুন"
                  className="p-2 rounded-lg border border-neutral-200 text-neutral-500 hover:text-[#DC0015] hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
              <h2 className="text-base font-bold text-neutral-900">
                {editing ? 'সরবরাহকারী সম্পাদনা' : 'নতুন সরবরাহকারী যোগ করুন'}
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
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs text-neutral-600 mb-1">কোম্পানির নাম</label>
                <input
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">প্রতিনিধির নাম</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ফোন</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-neutral-600 mb-1">ঠিকানা</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">সরবরাহকৃত পণ্য</label>
                  <input
                    value={productsNote}
                    onChange={(e) => setProductsNote(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">বকেয়া (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={dueAmount}
                    onChange={(e) => setDueAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>
              {error && <p className="text-xs text-[#DC0015]">{error}</p>}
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
    </div>
  );
}
