import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calculator,
  LayoutDashboard,
  LogOut,
  Store,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { POINTS_PER_TAKA_REDEEM, useStore } from '../context/StoreContext';
import type { PosSale } from '../types';
import {
  compressImageFile,
  formatBnDateTime,
  formatTaka,
  getRoleLabel,
  toBnNumber,
} from '../utils/bn';
import { useSafeBack } from '../utils/navigation';
import { BrandLogo } from '../components/BrandLogo';
import { ReceiptModal } from '../components/ReceiptModal';

export function ProfilePage() {
  const { user, authReady, members, sales, logout, updateUserProfile } = useStore();
  const navigate = useNavigate();
  const backTarget =
    user?.role === 'super_admin' ? '/admin' : user?.role === 'cashier' ? '/pos' : '/';
  const goBack = useSafeBack(backTarget);

  const [name, setName] = useState(user?.name ?? '');
  const [savedMessage, setSavedMessage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);

  const currentMember = useMemo(
    () => (user ? members.find((m) => m.username === user.username) ?? null : null),
    [members, user]
  );

  const memberSales = useMemo(
    () =>
      user
        ? sales.filter((s) => s.memberUsername === user.username)
        : [],
    [sales, user]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-600 text-sm">
        লোড হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setSavedMessage('');
    try {
      const dataUrl = await compressImageFile(file, 320, 0.72);
      setImgFailed(false);
      await updateUserProfile({ avatar: dataUrl });
      setSavedMessage('ছবি আপডেট হয়েছে');
    } catch {
      setUploadError('ছবি লোড হয়নি');
    }
  };

  const handleRemovePhoto = async () => {
    await updateUserProfile({ avatar: '' });
    setImgFailed(false);
    setSavedMessage('ছবি মুছে ফেলা হয়েছে');
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    await updateUserProfile({ name });
    setSavedMessage('সংরক্ষিত হয়েছে');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const points = currentMember?.points ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <header className="fixed top-0 inset-x-0 z-30 h-16 bg-white border-b border-neutral-200">
        <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <BrandLogo size="sm" />
            <span className="text-base font-bold text-neutral-900">স্বপ্ন সুপার শপ</span>
          </Link>

          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ফিরে যান</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-5">
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Avatar + Designation */}
          <div className="flex flex-col sm:flex-row items-center gap-5 pb-6 border-b border-neutral-200">
            <div className="w-20 h-20 rounded-full overflow-hidden border border-neutral-200 bg-neutral-100 flex items-center justify-center shrink-0">
              {user.avatar && !imgFailed ? (
                <img
                  src={user.avatar}
                  alt={user.name || user.username}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-9 h-9 text-neutral-500 stroke-[1.5]" />
              )}
            </div>

            <div className="flex-1 text-center sm:text-left min-w-0">
              <h1 className="text-xl font-bold text-neutral-900 truncate">
                {user.name || user.username}
              </h1>
              <div className="text-sm text-neutral-500 mt-0.5">
                {getRoleLabel(user.role)}
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                <span>{user.username}</span>
              </div>

              <div className="flex items-center justify-center sm:justify-start gap-2 mt-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>ছবি পরিবর্তন</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {user.avatar && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 hover:bg-red-50 hover:text-[#DC0015] text-xs font-medium text-neutral-600 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>মুছুন</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Membership Points Card for Customers */}
          {user.role === 'customer' && (
            <div className="grid grid-cols-2 gap-3 pb-6 border-b border-neutral-200">
              <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4">
                <div className="text-xs text-neutral-500">মোট পয়েন্ট</div>
                <div className="mt-1 text-2xl font-bold text-neutral-900 tabular-nums">
                  {toBnNumber(points)}
                </div>
              </div>
              <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4">
                <div className="text-xs text-neutral-500">টাকায় মূল্য</div>
                <div className="mt-1 text-2xl font-bold text-[#DC0015] tabular-nums">
                  {formatTaka(points / POINTS_PER_TAKA_REDEEM)}
                </div>
              </div>
            </div>
          )}

          {/* Update Name */}
          <form onSubmit={handleSaveName} className="space-y-3">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                নাম
              </label>
              <div className="flex gap-2.5">
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  সংরক্ষণ
                </button>
              </div>
            </div>

            {savedMessage && <p className="text-xs text-green-700">{savedMessage}</p>}
            {uploadError && <p className="text-xs text-[#DC0015]">{uploadError}</p>}
          </form>

          {/* Navigation shortcuts */}
          <div className="pt-4 border-t border-neutral-200 space-y-2">
            {user.role === 'super_admin' && (
              <Link
                to="/admin"
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-sm font-medium text-neutral-800 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-neutral-500" />
                <span>অ্যাডমিন প্যানেল</span>
              </Link>
            )}
            {(user.role === 'super_admin' || user.role === 'cashier') && (
              <Link
                to="/pos"
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-sm font-medium text-neutral-800 transition-colors"
              >
                <Calculator className="w-4 h-4 text-neutral-500" />
                <span>POS</span>
              </Link>
            )}
            <Link
              to="/"
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-sm font-medium text-neutral-800 transition-colors"
            >
              <Store className="w-4 h-4 text-neutral-500" />
              <span>শপ দেখুন</span>
            </Link>
          </div>

          {/* Logout for all user roles */}
          <div className="pt-4 border-t border-neutral-200">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>লগআউট</span>
            </button>
          </div>
        </div>

        {/* Customer Purchase History */}
        {user.role === 'customer' && memberSales.length > 0 && (
          <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-200">
              <h2 className="text-base font-bold text-neutral-900">কেনাকাটার তালিকা</h2>
            </div>
            <div className="divide-y divide-neutral-100">
              {memberSales.map((sale) => (
                <div
                  key={sale.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium tabular-nums text-neutral-900">
                      #{toBnNumber(sale.invoiceNo)}
                      {sale.refunded && (
                        <span className="ml-2 text-xs text-[#DC0015]">রিফান্ডকৃত</span>
                      )}
                    </div>
                    <div className="text-xs text-neutral-500 tabular-nums">
                      {formatBnDateTime(sale.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="font-bold tabular-nums text-neutral-900">
                        {formatTaka(sale.total)}
                      </div>
                      <div className="text-xs text-green-700 tabular-nums">
                        +{toBnNumber(sale.pointsEarned ?? 0)} পয়েন্ট
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReceiptSale(sale)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                    >
                      রশিদ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
}
