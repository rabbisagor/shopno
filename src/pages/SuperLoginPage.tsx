import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSafeBack } from '../utils/navigation';
import { BrandLogo } from '../components/BrandLogo';

export function SuperLoginPage() {
  const { user, authReady, loginWithGoogle } = useStore();
  const navigate = useNavigate();
  const goBack = useSafeBack('/');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const getRedirectPath = (role: string) =>
    role === 'super_admin' ? '/admin' : role === 'cashier' ? '/pos' : '/';

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-600 text-sm">
        লোড হচ্ছে...
      </div>
    );
  }

  if (user) {
    return <Navigate to={getRedirectPath(user.role)} replace />;
  }

  const handleGoogleLogin = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await loginWithGoogle();
      if (!res.user) {
        setError(res.error ?? 'লগইন করা যায়নি');
        return;
      }
      navigate(getRedirectPath(res.user.role), { replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-14 sm:pt-16">
      <header className="fixed top-0 inset-x-0 z-30 h-14 sm:h-16 bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ফিরে যান</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center gap-3">
            <BrandLogo size="lg" />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-neutral-900">
                সুপার এডমিন লগইন
              </h1>
              <p className="text-xs text-neutral-500 mt-1">স্বপ্ন সুপার শপ</p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.5 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.05 21.2 7.21 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.03 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.02 5.18l4.01-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.83c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.13 6.97-5.13z"
              />
            </svg>
            <span>{busy ? 'অপেক্ষা করুন...' : 'Google দিয়ে লগইন'}</span>
          </button>

          {error && (
            <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2 text-center">
              {error}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
