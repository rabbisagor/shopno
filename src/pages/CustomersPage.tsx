import { FormEvent, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ExternalLink, Eye, EyeOff, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AccountRecord } from '../types';
import { formatBnDateTime, toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';

export function CustomersPage() {
  const { user, accounts, addAccount, updateAccount, deleteAccount } = useStore();

  const [search, setSearch] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountRecord | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [points, setPoints] = useState('0');
  const [error, setError] = useState('');

  const customers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts
      .filter((a) => a.role === 'customer')
      .filter(
        (a) =>
          !q ||
          a.name.toLowerCase().includes(q) ||
          a.username.toLowerCase().includes(q) ||
          (a.phone ?? '').toLowerCase().includes(q) ||
          (a.whatsapp ?? '').toLowerCase().includes(q) ||
          (a.email ?? '').toLowerCase().includes(q) ||
          (a.location ?? '').toLowerCase().includes(q)
      );
  }, [accounts, search]);

  const totalPoints = useMemo(
    () => accounts.filter((a) => a.role === 'customer').reduce((s, a) => s + a.points, 0),
    [accounts]
  );

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setUsername('');
    setPassword('');
    setPhone('');
    setWhatsapp('');
    setEmail('');
    setLocation('');
    setPoints('0');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (acc: AccountRecord) => {
    setEditing(acc);
    setName(acc.name);
    setUsername(acc.username);
    setPassword(acc.password);
    setPhone(acc.phone ?? '');
    setWhatsapp(acc.whatsapp ?? '');
    setEmail(acc.email ?? '');
    setLocation(acc.location ?? '');
    setPoints(String(acc.points));
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const numPoints = Math.max(0, Number(points) || 0);
    if (editing) {
      const res = updateAccount(editing.username, {
        username,
        name,
        password,
        phone,
        whatsapp,
        email,
        location,
        points: numPoints,
        role: 'customer',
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
        whatsapp,
        email,
        location,
        points: numPoints,
        role: 'customer',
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
      <AdminHeader title="কাস্টমার" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        <section className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট কাস্টমার</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{toBnNumber(customers.length)}</div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট পয়েন্ট</div>
            <div className="mt-1 text-2xl font-bold text-[#DC0015] tabular-nums">
              {toBnNumber(totalPoints)}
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
              placeholder="নাম, ইউজারনেম বা ফোন..."
              className="w-full pl-10 pr-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
            />
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন কাস্টমার</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {customers.map((acc) => {
            const isShown = !!revealed[acc.username];
            return (
              <div
                key={acc.username}
                className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {acc.avatar ? (
                      <img
                        src={acc.avatar}
                        alt={acc.name}
                        className="w-10 h-10 rounded-full object-cover border border-neutral-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#FEF2F2] text-[#DC0015] font-bold flex items-center justify-center shrink-0">
                        {acc.name.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-neutral-900 truncate">{acc.name}</div>
                      <div className="text-xs text-neutral-500 truncate">
                        /{acc.username}
                        {acc.memberNumber ? ` · ${acc.memberNumber}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-neutral-500">পয়েন্ট</div>
                    <div className="text-sm font-bold text-[#DC0015] tabular-nums">
                      {toBnNumber(acc.points)}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-neutral-600 space-y-1.5 pt-2.5 border-t border-neutral-100">
                  {acc.phone && (
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500">ফোন</span>
                      <span className="tabular-nums font-medium">{acc.phone}</span>
                    </div>
                  )}
                  {acc.whatsapp && (
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-500">হোয়াটসঅ্যাপ</span>
                      <span className="tabular-nums font-medium">{acc.whatsapp}</span>
                    </div>
                  )}
                  {acc.email && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">ইমেইল</span>
                      <span className="font-medium truncate">{acc.email}</span>
                    </div>
                  )}
                  {acc.location && (
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">ঠিকানা</span>
                      <span className="font-medium text-right">{acc.location}</span>
                    </div>
                  )}
                  {acc.lastLat !== undefined && acc.lastLng !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">GPS লোকেশন</span>
                      <a
                        href={`https://www.google.com/maps?q=${acc.lastLat},${acc.lastLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium tabular-nums"
                        title={
                          acc.locationUpdatedAt ? formatBnDateTime(acc.locationUpdatedAt) : undefined
                        }
                      >
                        <MapPin className="w-3 h-3" />
                        <span>
                          {acc.lastLat.toFixed(4)}, {acc.lastLng.toFixed(4)}
                        </span>
                      </a>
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

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100">
                  <Link
                    to={`/${acc.username}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC0015] hover:underline whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>
                      কার্ড ও হিস্টরি
                      {acc.changeHistory && acc.changeHistory.length > 0
                        ? ` (${toBnNumber(acc.changeHistory.length)})`
                        : ''}
                    </span>
                  </Link>
                  <div className="flex items-center gap-1.5">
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
                {editing ? 'কাস্টমার সম্পাদনা' : 'নতুন কাস্টমার যোগ করুন'}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ফোন</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">হোয়াটসঅ্যাপ</label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ইমেইল</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">পয়েন্ট</label>
                  <input
                    type="number"
                    min={0}
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-neutral-600 mb-1">লোকেশন / ঠিকানা</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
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
