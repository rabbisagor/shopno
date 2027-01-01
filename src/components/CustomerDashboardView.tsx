import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  History,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Receipt,
  Store,
  User as UserIcon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AccountChangeField, PosSale } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { BrandLogo } from './BrandLogo';
import { HeroOffers } from './HeroOffers';
import { ReceiptModal } from './ReceiptModal';
import { VirtualMemberCard } from './VirtualMemberCard';

type GeoState = 'idle' | 'tracking' | 'saved' | 'denied' | 'unsupported';

const FIELD_LABELS: Record<AccountChangeField, string> = {
  name: 'নাম',
  avatar: 'প্রোফাইল ছবি',
  phone: 'ফোন নাম্বার',
  whatsapp: 'হোয়াটসঅ্যাপ',
  email: 'ইমেইল',
  location: 'ঠিকানা',
};

function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('সঠিক ছবি ফাইল দিন'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ছবি প্রসেস করা যায়নি'));
          return;
        }
        // Center-crop square cover fit
        const scale = Math.max(size / img.width, size / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (size - drawW) / 2;
        const dy = (size - drawH) / 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, dx, dy, drawW, drawH);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function CustomerDashboardView({ targetUsername }: { targetUsername?: string }) {
  const { user, accounts, offers, sales, updateAccount, logout } = useStore();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveUsername = targetUsername ?? user?.username ?? '';
  const isAdminPreview =
    user?.role === 'super_admin' &&
    effectiveUsername.toLowerCase() !== user.username.toLowerCase();

  const account = useMemo(
    () =>
      effectiveUsername
        ? accounts.find((a) => a.username.toLowerCase() === effectiveUsername.toLowerCase()) ??
          null
        : null,
    [accounts, effectiveUsername]
  );

  const activeOffers = useMemo(() => offers.filter((o) => o.active), [offers]);

  const mySales = useMemo(() => {
    if (!account) return [];
    return sales.filter(
      (s) => s.memberUsername && s.memberUsername.toLowerCase() === account.username.toLowerCase()
    );
  }, [sales, account]);

  const totalSpent = useMemo(
    () => mySales.filter((s) => !s.refunded).reduce((sum, s) => sum + s.total, 0),
    [mySales]
  );

  const [geoState, setGeoState] = useState<GeoState>('idle');
  const [geoMessage, setGeoMessage] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);

  // Editable profile fields
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(account?.name ?? '');
  const [avatarDraft, setAvatarDraft] = useState<string | undefined>(account?.avatar);
  const [phoneInput, setPhoneInput] = useState(account?.phone ?? '');
  const [waInput, setWaInput] = useState(account?.whatsapp ?? '');
  const [emailInput, setEmailInput] = useState(account?.email ?? '');
  const [locationInput, setLocationInput] = useState(account?.location ?? '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  useEffect(() => {
    setNameInput(account?.name ?? '');
    setAvatarDraft(account?.avatar);
    setPhoneInput(account?.phone ?? '');
    setWaInput(account?.whatsapp ?? '');
    setEmailInput(account?.email ?? '');
    setLocationInput(account?.location ?? '');
  }, [
    account?.avatar,
    account?.email,
    account?.location,
    account?.name,
    account?.phone,
    account?.whatsapp,
  ]);

  const requestLocation = useCallback(() => {
    if (!account || isAdminPreview) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoState('unsupported');
      setGeoMessage('আপনার ব্রাউজারে লোকেশন ট্র্যাকিং সমর্থিত নয়');
      return;
    }
    setGeoState('tracking');
    setGeoMessage('আপনার বর্তমান লোকেশন ট্র্যাক করা হচ্ছে...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100000) / 100000;
        const lng = Math.round(pos.coords.longitude * 100000) / 100000;
        const now = new Date().toISOString();
        updateAccount(account.username, {
          lastLat: lat,
          lastLng: lng,
          locationUpdatedAt: now,
        });
        setGeoState('saved');
        setGeoMessage(`লোকেশন সংরক্ষিত হয়েছে (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      },
      (err) => {
        setGeoState('denied');
        setGeoMessage(
          err.code === err.PERMISSION_DENIED
            ? 'লোকেশন অনুমতি দেওয়া হয়নি — নিচে বাটনে ক্লিক করে আবার চেষ্টা করুন'
            : 'এই মুহূর্তে লোকেশন পাওয়া যায়নি'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [account, isAdminPreview, updateAccount]);

  // Automatically track customer location upon first login in this session
  useEffect(() => {
    if (!account || isAdminPreview) return;
    const key = `shopno_geo_tracked_${account.username}`;
    try {
      if (window.sessionStorage.getItem(key)) {
        if (account.lastLat !== undefined && account.lastLng !== undefined) {
          setGeoState('saved');
        }
        return;
      }
      window.sessionStorage.setItem(key, '1');
    } catch {
      // ignore storage errors
    }
    requestLocation();
  }, [account, isAdminPreview, requestLocation]);

  if (!user || !account) return null;

  const handleAvatarFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileErr('');
    if (!file.type.startsWith('image/')) {
      setProfileErr('শুধুমাত্র ছবি ফাইল নির্বাচন করুন');
      return;
    }
    try {
      const compressed = await compressAvatarToDataUrl(file);
      setAvatarDraft(compressed);
      if (!editingProfile) {
        updateAccount(account.username, { avatar: compressed });
        setProfileMsg('প্রোফাইল ছবি আপডেট হয়েছে');
      }
    } catch {
      setProfileErr('ছবি আপলোড করা যায়নি');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setProfileErr('নাম খালি রাখা যাবে না');
      return;
    }
    const res = updateAccount(account.username, {
      name: cleanName,
      avatar: avatarDraft,
      phone: phoneInput,
      whatsapp: waInput,
      email: emailInput,
      location: locationInput,
    });
    if (!res.ok) {
      setProfileErr(res.error ?? 'সংরক্ষণ করা যায়নি');
      return;
    }
    setProfileMsg('প্রোফাইল আপডেট হয়েছে ও চেঞ্জ হিস্টরিতে সংরক্ষিত হয়েছে');
    setEditingProfile(false);
  };

  const handleLogout = () => {
    try {
      window.sessionStorage.removeItem(`shopno_geo_tracked_${account.username}`);
    } catch {
      // ignore
    }
    logout();
    navigate('/login', { replace: true });
  };

  const mapUrl =
    account.lastLat !== undefined && account.lastLng !== undefined
      ? `https://www.google.com/maps?q=${account.lastLat},${account.lastLng}`
      : null;

  const historyList = account.changeHistory ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <header className="fixed top-0 inset-x-0 z-30 h-16 bg-white border-b border-neutral-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link to={`/${account.username}`} className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <div className="text-base font-bold text-neutral-900 truncate leading-tight">
                {account.name}
              </div>
              <div className="text-[11px] text-neutral-500 truncate">/{account.username}</div>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {isAdminPreview && (
              <Link
                to="/customers"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs sm:text-sm font-medium text-neutral-800 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">কাস্টমার তালিকা</span>
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs sm:text-sm font-medium text-neutral-800 whitespace-nowrap"
            >
              <Store className="w-4 h-4 text-[#DC0015]" />
              <span className="hidden sm:inline">অনলাইন শপ</span>
            </Link>
            {!isAdminPreview && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">লগআউট</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {/* Location Tracking Status Banner */}
        <section
          aria-label="লোকেশন ট্র্যাকিং"
          className={`rounded-2xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
            geoState === 'saved' || (account.lastLat !== undefined && geoState !== 'denied')
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : geoState === 'denied' || geoState === 'unsupported'
                ? 'bg-[#FEF2F2] border-[#DC0015]/25 text-[#991B1B]'
                : 'bg-white border-neutral-200 text-neutral-800'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {geoState === 'saved' || (account.lastLat !== undefined && geoState !== 'denied') ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <MapPin className="w-5 h-5 text-[#DC0015] shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 text-xs sm:text-sm">
              <div className="font-bold">
                {geoState === 'tracking'
                  ? 'আপনার লোকেশন ট্র্যাক করা হচ্ছে...'
                  : account.lastLat !== undefined && account.lastLng !== undefined
                    ? 'লোকেশন সংরক্ষিত আছে'
                    : 'লোকেশন ট্র্যাকিং'}
              </div>
              <div className="text-xs opacity-85 mt-0.5 tabular-nums">
                {geoMessage ? (
                  geoMessage
                ) : account.lastLat !== undefined && account.lastLng !== undefined ? (
                  <>
                    কোঅর্ডিনেট: {account.lastLat.toFixed(4)}, {account.lastLng.toFixed(4)}
                    {account.locationUpdatedAt
                      ? ` · ${formatBnDateTime(account.locationUpdatedAt)}`
                      : ''}
                  </>
                ) : (
                  'দ্রুত ডেলিভারির জন্য বর্তমান লোকেশন শেয়ার করুন'
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mapUrl && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-medium whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>ম্যাপে দেখুন</span>
              </a>
            )}
            {!isAdminPreview && (
              <button
                type="button"
                onClick={requestLocation}
                disabled={geoState === 'tracking'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>{geoState === 'tracking' ? 'ট্র্যাক হচ্ছে...' : 'লোকেশন আপডেট'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Virtual Member Card + Quick KPIs */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 flex justify-center lg:justify-start">
            <div className="w-full max-w-md">
              <VirtualMemberCard account={account} />
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-4">
            <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-neutral-500">মোট পয়েন্ট</div>
              <div className="mt-1 text-2xl font-bold text-[#DC0015] tabular-nums">
                {toBnNumber(account.points)}
              </div>
              <div className="text-[11px] text-neutral-500 mt-0.5">১০০০ পয়েন্ট = ৳১</div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-neutral-500">মোট কেনাকাটা</div>
              <div className="mt-1 text-2xl font-bold text-neutral-900 tabular-nums">
                {formatTaka(totalSpent)}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-neutral-500">মোট ইনভয়েস</div>
              <div className="mt-1 text-2xl font-bold text-neutral-900 tabular-nums">
                {toBnNumber(mySales.length)}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-neutral-500">প্রোফাইল লিংক</div>
              <div className="mt-1 text-sm font-bold text-neutral-900 truncate">
                /{account.username}
              </div>
              <div className="text-[11px] text-neutral-500 mt-0.5 truncate">
                {account.memberNumber || '—'}
              </div>
            </div>
          </div>
        </section>

        {/* Online Shop Offers (120fps motion graphics) */}
        {activeOffers.length > 0 && (
          <section aria-label="চলমান অফার" className="space-y-2.5">
            <h2 className="text-base sm:text-lg font-bold text-neutral-900">অনলাইন শপের অফার</h2>
            <HeroOffers offers={activeOffers} />
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left column: Profile Edit + Change History */}
          <div className="lg:col-span-4 space-y-5">
            <section className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-[#DC0015]" />
                  <h2 className="text-sm font-bold text-neutral-900">আমার প্রোফাইল</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile((v) => !v);
                    setProfileMsg('');
                    setProfileErr('');
                    setNameInput(account.name);
                    setAvatarDraft(account.avatar);
                  }}
                  className="text-xs font-semibold text-[#DC0015] hover:underline cursor-pointer"
                >
                  {editingProfile ? 'বাতিল' : 'এডিট'}
                </button>
              </div>

              {/* Avatar uploader */}
              <div className="flex items-center gap-3.5 pb-3 border-b border-neutral-100">
                <div className="relative shrink-0">
                  {(editingProfile ? avatarDraft : account.avatar) ? (
                    <img
                      src={editingProfile ? avatarDraft : account.avatar}
                      alt={account.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#DC0015]/30"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#FEF2F2] border-2 border-[#DC0015]/20 flex items-center justify-center text-xl font-bold text-[#DC0015]">
                      {account.name.slice(0, 1)}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="ছবি পরিবর্তন করুন"
                    className="w-7 h-7 rounded-full bg-[#DC0015] hover:bg-[#B80012] text-white border-2 border-white flex items-center justify-center absolute -bottom-0.5 -right-0.5 cursor-pointer shadow-sm"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFile}
                    className="hidden"
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-neutral-900 truncate">{account.name}</div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-[#DC0015] font-medium hover:underline cursor-pointer mt-0.5"
                  >
                    ছবি পরিবর্তন করুন
                  </button>
                </div>
              </div>

              {editingProfile ? (
                <form onSubmit={handleSaveProfile} className="space-y-3 text-xs sm:text-sm">
                  <div>
                    <label className="block text-xs text-neutral-600 mb-1">নাম *</label>
                    <input
                      required
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-600 mb-1">ফোন নাম্বার</label>
                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-600 mb-1">হোয়াটসঅ্যাপ</label>
                    <input
                      type="tel"
                      value={waInput}
                      onChange={(e) => setWaInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-600 mb-1">ইমেইল</label>
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-600 mb-1">ঠিকানা / লোকেশন</label>
                    <input
                      type="text"
                      value={locationInput}
                      onChange={(e) => setLocationInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white font-semibold cursor-pointer"
                  >
                    সংরক্ষণ করুন
                  </button>
                </form>
              ) : (
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
                    <span className="text-neutral-500 text-xs">ইউজারনেম</span>
                    <span className="font-medium text-neutral-900">@{account.username}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
                    <span className="inline-flex items-center gap-1.5 text-neutral-500 text-xs">
                      <Phone className="w-3.5 h-3.5" /> ফোন
                    </span>
                    <span className="font-medium text-neutral-900 tabular-nums">
                      {account.phone || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
                    <span className="text-neutral-500 text-xs">হোয়াটসঅ্যাপ</span>
                    <span className="font-medium text-neutral-900 tabular-nums">
                      {account.whatsapp || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100">
                    <span className="inline-flex items-center gap-1.5 text-neutral-500 text-xs">
                      <Mail className="w-3.5 h-3.5" /> ইমেইল
                    </span>
                    <span className="font-medium text-neutral-900 truncate max-w-[180px]">
                      {account.email || '—'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-neutral-500 text-xs shrink-0">
                      <MapPin className="w-3.5 h-3.5" /> ঠিকানা
                    </span>
                    <span className="font-medium text-neutral-900 text-right">
                      {account.location || '—'}
                    </span>
                  </div>
                </div>
              )}
              {profileErr && (
                <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2">
                  {profileErr}
                </p>
              )}
              {profileMsg && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {profileMsg}
                </p>
              )}
            </section>

            {/* Change History */}
            <section className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#DC0015]" />
                  <h2 className="text-sm font-bold text-neutral-900">চেঞ্জ হিস্টরি</h2>
                </div>
                <span className="text-xs text-neutral-500 tabular-nums">
                  {toBnNumber(historyList.length)}টি
                </span>
              </div>

              {historyList.length === 0 ? (
                <p className="text-xs text-neutral-500 py-3 text-center">
                  এখনো কোনো প্রোফাইল পরিবর্তন হয়নি।
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {historyList.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-neutral-900">
                          {FIELD_LABELS[entry.field]} পরিবর্তিত
                        </span>
                        <span className="text-[11px] text-neutral-500 tabular-nums shrink-0">
                          {formatBnDateTime(entry.changedAt)}
                        </span>
                      </div>
                      <div className="text-neutral-700 break-words">
                        <span className="text-neutral-400 line-through">
                          {entry.oldValue || 'খালি'}
                        </span>
                        <span className="mx-1.5 text-neutral-400">→</span>
                        <span className="font-semibold text-neutral-900">
                          {entry.newValue || 'খালি'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right column: Purchase History */}
          <section className="lg:col-span-8 bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-200 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#DC0015]" />
              <h2 className="text-sm font-bold text-neutral-900">আমার কেনাকাটার ইতিহাস</h2>
            </div>

            {mySales.length === 0 ? (
              <div className="p-10 text-center space-y-2 text-sm text-neutral-500">
                <p>এখনো কোনো কেনাকাটার রশিদ নেই।</p>
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-xs font-semibold"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>অনলাইন শপ দেখুন</span>
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 text-xs">
                    <tr>
                      <th className="text-left font-semibold px-4 py-3">ইনভয়েস</th>
                      <th className="text-left font-semibold px-4 py-3">তারিখ</th>
                      <th className="text-left font-semibold px-4 py-3">পেমেন্ট</th>
                      <th className="text-right font-semibold px-4 py-3">মোট</th>
                      <th className="text-right font-semibold px-4 py-3">পয়েন্ট</th>
                      <th className="text-right font-semibold px-4 py-3">রশিদ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {mySales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-medium whitespace-nowrap">
                          #{toBnNumber(s.invoiceNo)}
                          {s.refunded && (
                            <span className="ml-1.5 text-xs text-[#DC0015]">রিফান্ড</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-600 whitespace-nowrap">
                          {formatBnDateTime(s.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-700 whitespace-nowrap">
                          {getPaymentMethodLabel(s.paymentMethod)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold whitespace-nowrap">
                          {formatTaka(s.total)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-700 whitespace-nowrap">
                          +{toBnNumber(s.pointsEarned ?? 0)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setReceiptSale(s)}
                            className="px-2.5 py-1 text-xs rounded-md border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                          >
                            দেখুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
}
