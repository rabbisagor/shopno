import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from '../components/BrandLogo';

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function AdminLoginPage() {
  const { user, loginWithGoogle } = useStore();
  const navigate = useNavigate();

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user?.role === 'super_admin') {
    return <Navigate to="/dashboard" replace />;
  }

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    const res = await loginWithGoogle();
    setLoading(false);
    if (!res.ok || !res.user) {
      setError(res.error || 'গুগল লগইন সম্পন্ন হয়নি');
      return;
    }
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <header className="fixed top-0 inset-x-0 z-30 h-16 bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>অনলাইন শপে ফিরুন</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center gap-3">
            <BrandLogo size="lg" />
            <div className="space-y-1">
              <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#DC0015]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>অ্যাডমিন প্যানেল</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                সুপার এডমিন লগইন
              </h1>
              <p className="text-xs text-neutral-500">
                শুধুমাত্র অনুমোদিত গুগল অ্যাকাউন্ট দিয়ে প্রবেশ করুন
              </p>
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2 text-center">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-800 text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
            <span>গুগল দিয়ে লগইন করুন</span>
          </button>
        </div>
      </main>
    </div>
  );
}
