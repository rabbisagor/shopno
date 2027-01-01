import { FormEvent, useState } from 'react';
import { Eye, EyeOff, MapPin, UserPlus, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function AddMemberModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (username: string) => void;
}) {
  const { addAccount } = useStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const reset = () => {
    setName('');
    setPhone('');
    setWhatsapp('');
    setEmail('');
    setLocation('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setError('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanUser = username.trim().toLowerCase();

    if (!cleanName) {
      setError('মেম্বারের নাম আবশ্যিক');
      return;
    }
    if (!cleanPhone) {
      setError('ফোন নাম্বার আবশ্যিক');
      return;
    }
    if (!cleanUser) {
      setError('ইউজার নেম আবশ্যিক');
      return;
    }
    if (!password) {
      setError('পাসওয়ার্ড আবশ্যিক');
      return;
    }

    const res = addAccount({
      name: cleanName,
      phone: cleanPhone,
      whatsapp: whatsapp.trim() || undefined,
      email: email.trim() || undefined,
      location: location.trim() || undefined,
      username: cleanUser,
      password,
      role: 'customer',
      points: 0,
    });

    if (!res.ok) {
      setError(res.error ?? 'মেম্বার যোগ করা যায়নি');
      return;
    }

    reset();
    onCreated(cleanUser);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col anim-popup-card-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 shrink-0">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#DC0015]" />
            <h2 className="text-base font-bold text-neutral-900">নতুন মেম্বার যোগ করুন</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-sm overflow-y-auto">
          <div>
            <label htmlFor="member-name" className="block text-xs font-medium text-neutral-700 mb-1">
              নাম <span className="text-[#DC0015]">*</span>
            </label>
            <input
              id="member-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="মেম্বারের পূর্ণ নাম"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="member-phone" className="block text-xs font-medium text-neutral-700 mb-1">
                ফোন নাম্বার <span className="text-[#DC0015]">*</span>
              </label>
              <input
                id="member-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="০১৭xxxxxxxx"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
              />
            </div>

            <div>
              <label htmlFor="member-wa" className="block text-xs font-medium text-neutral-700 mb-1">
                হোয়াটসঅ্যাপ <span className="text-neutral-400 font-normal">(ঐচ্ছিক)</span>
              </label>
              <input
                id="member-wa"
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="০১৭xxxxxxxx"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="member-email" className="block text-xs font-medium text-neutral-700 mb-1">
              ইমেইল <span className="text-neutral-400 font-normal">(ঐচ্ছিক)</span>
            </label>
            <input
              id="member-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
            />
          </div>

          <div>
            <label htmlFor="member-loc" className="block text-xs font-medium text-neutral-700 mb-1">
              লোকেশন / ঠিকানা <span className="text-neutral-400 font-normal">(ঐচ্ছিক)</span>
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="member-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="এলাকা / বাসার ঠিকানা"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
              />
            </div>
            <p className="mt-1 text-[11px] text-neutral-500">
              মেম্বার লগইন করলে প্রথমেই ডিভাইস থেকে তার লোকেশন ট্র্যাক করা হবে।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-neutral-100">
            <div>
              <label htmlFor="member-username" className="block text-xs font-medium text-neutral-700 mb-1">
                ইউজার নেম <span className="text-[#DC0015]">*</span>
              </label>
              <input
                id="member-username"
                type="text"
                required
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="যেমন: rahim01"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
              />
            </div>

            <div>
              <label htmlFor="member-password" className="block text-xs font-medium text-neutral-700 mb-1">
                পাসওয়ার্ড <span className="text-[#DC0015]">*</span>
              </label>
              <div className="relative">
                <input
                  id="member-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="পাসওয়ার্ড দিন"
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="p-1.5 text-neutral-500 hover:text-neutral-900 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white font-semibold cursor-pointer transition-colors"
            >
              মেম্বার যোগ করুন
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
