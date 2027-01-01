import { FormEvent, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AccountRecord } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';

export function CashiersPage() {
  const { user, accounts, sales, addAccount, updateAccount, deleteAccount } = useStore();

  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountRecord | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  const cashiers = useMemo(() => accounts.filter((a) => a.role === 'cashier'), [accounts]);

  const salesByCashier = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    for (const s of sales) {
      if (s.refunded) continue;
      const key = s.cashierUsername.toLowerCase();
      if (!map[key]) map[key] = { count: 0, total: 0 };
      map[key].count += 1;
      map[key].total += s.total;
    }
    return map;
  }, [sales]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setUsername('');
    setPassword('');
    setPhone('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (acc: AccountRecord) => {
    setEditing(acc);
    setName(acc.name);
    setUsername(acc.username);
    setPassword(acc.password);
    setPhone(acc.phone ?? '');
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (editing) {
      const res = updateAccount(editing.username, {
        username,
        name,
        password,
        phone,
        role: 'cashier',
      });
      if (!res.ok) {
        setError(res.error ?? 'আপডেট করা যায়নি');
        return;
      }
    } else {
      const res = addAccount({
        username,
        password,
        name,
        phone,
        points: 0,
        role: 'cashier',
      });
      if (!res.ok) {
        setError(res.error ?? 'যোগ করা যায়নি');
        return;
      }
    }
    setModalOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="ক্যাশিয়ার" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="bg-white border border-neutral-200 rounded-xl px-5 py-3.5">
            <div className="text-xs text-neutral-500">মোট ক্যাশিয়ার</div>
            <div className="text-2xl font-bold tabular-nums">{toBnNumber(cashiers.length)}</div>
          </div>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন ক্যাশিয়ার</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {cashiers.map((acc) => {
            const isShown = !!revealed[acc.username];
            const stats = salesByCashier[acc.username.toLowerCase()] ?? { count: 0, total: 0 };
            return (
              <div
                key={acc.username}
                className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-neutral-900 truncate">{acc.name}</div>
                    <div className="text-xs text-neutral-500 truncate">@{acc.username}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-neutral-500">বিক্রয়</div>
                    <div className="text-sm font-bold text-[#DC0015] tabular-nums">
                      {formatTaka(stats.total)}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-neutral-600 space-y-1.5 pt-2.5 border-t border-neutral-100">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500">মোট বিল</span>
                    <span className="tabular-nums font-medium">{toBnNumber(stats.count)}টি</span>
                  </div>
                  {acc.phone && (
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500">ফোন</span>
                      <span className="tabular-nums font-medium">{acc.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500">পাসওয়ার্ড</span>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-medium tabular-nums">
                        {isShown ? acc.password : '••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealed((prev) => ({ ...prev, [acc.username]: !prev[acc.username] }))
                        }
                        aria-label={isShown ? 'লুকান' : 'দেখুন'}
                        className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
                      >
                        {isShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    aria-label="সম্পাদনা"
                    className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-neutral-900 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAccount(acc.username)}
                    aria-label="মুছুন"
                    className="p-2 rounded-lg border border-neutral-200 text-neutral-500 hover:text-[#DC0015] hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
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
                {editing ? 'ক্যাশিয়ার সম্পাদনা' : 'নতুন ক্যাশিয়ার যোগ করুন'}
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
                <label className="block text-xs text-neutral-600 mb-1">নাম</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ইউজারনেম</label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">পাসওয়ার্ড</label>
                  <input
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-neutral-600 mb-1">ফোন</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                />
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
