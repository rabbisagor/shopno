import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useSafeBack } from '../utils/navigation';
import { BrandLogo } from '../components/BrandLogo';
import { FIREBASE_CONSOLE_AUTH_URL } from '../firebase';

export function LoginPage() {
  const { user, authReady, login } = useStore();
  const navigate = useNavigate();
  const goBack = useSafeBack('/');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorCode('');
    setBusy(true);
    try {
      const res = await login(username, password);
      if (!res.user) {
        setError(res.error ?? 'ইউজারনেম বা পাসওয়ার্ড ভুল');
        setErrorCode(res.code ?? '');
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
        <div className="w-full max-w-sm bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <BrandLogo size="lg" />
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
              স্বপ্ন সুপার শপ
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                ইউজারনেম বা ইমেইল
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/20 focus:border-[#DC0015]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/20 focus:border-[#DC0015]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'লুকান' : 'দেখুন'}
                  className="p-2 text-neutral-500 hover:text-neutral-800 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2 space-y-1">
                <p>{error}</p>
                {errorCode === 'auth/operation-not-allowed' && (
                  <a
                    href={FIREBASE_CONSOLE_AUTH_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block underline font-semibold"
                  >
                    Firebase Console খুলুন
                  </a>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? 'অপেক্ষা করুন...' : 'লগইন'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
