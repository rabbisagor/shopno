import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Offer, OfferTheme } from '../types';
import { ProductThumb } from './ProductThumb';

const THEME_OPTIONS: { value: OfferTheme; label: string; swatch: string }[] = [
  { value: 'crimson', label: 'লাল', swatch: 'bg-gradient-to-br from-[#DC0015] to-[#6E000A]' },
  { value: 'dark', label: 'ডার্ক', swatch: 'bg-gradient-to-br from-neutral-950 to-[#7A000B]' },
  { value: 'amber', label: 'অ্যাম্বার', swatch: 'bg-gradient-to-br from-[#D94E00] to-[#6E000A]' },
];

export function OffersManager({
  modalOpen,
  onCloseModal,
  onOpenNew,
}: {
  modalOpen: boolean;
  onCloseModal: () => void;
  onOpenNew: () => void;
}) {
  const { offers, products, addOffer, updateOffer, toggleOfferActive, deleteOffer } = useStore();

  const [editing, setEditing] = useState<Offer | null>(null);
  const [badge, setBadge] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [highlightText, setHighlightText] = useState('');
  const [theme, setTheme] = useState<OfferTheme>('crimson');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');

  const openEdit = (offer: Offer) => {
    setEditing(offer);
    setBadge(offer.badge);
    setTitle(offer.title);
    setSubtitle(offer.subtitle);
    setHighlightText(offer.highlightText);
    setTheme(offer.theme);
    setSelectedImages(offer.images.slice(0, 2));
    setActive(offer.active);
    setError('');
    onOpenNew();
  };

  const resetAndClose = () => {
    setEditing(null);
    setBadge('');
    setTitle('');
    setSubtitle('');
    setHighlightText('');
    setTheme('crimson');
    setSelectedImages([]);
    setActive(true);
    setError('');
    onCloseModal();
  };

  const toggleImage = (img?: string) => {
    if (!img) return;
    setSelectedImages((prev) => {
      if (prev.includes(img)) return prev.filter((i) => i !== img);
      if (prev.length >= 2) return [prev[1], img];
      return [...prev, img];
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('অফারের শিরোনাম লিখুন');
      return;
    }
    const payload = {
      badge: badge.trim(),
      title: title.trim(),
      subtitle: subtitle.trim(),
      highlightText: highlightText.trim(),
      theme,
      images: selectedImages,
      active,
    };
    if (editing) {
      updateOffer(editing.id, payload);
    } else {
      addOffer(payload);
    }
    resetAndClose();
  };

  return (
    <div className="space-y-4">
      {offers.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-neutral-600">কোনো অফার তৈরি করা হয়নি</p>
          <button
            type="button"
            onClick={onOpenNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন অফার যোগ করুন</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.map((offer) => {
            const themeInfo = THEME_OPTIONS.find((t) => t.value === offer.theme) ?? THEME_OPTIONS[0];
            return (
              <div
                key={offer.id}
                className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div
                  className={`${themeInfo.swatch} text-white p-4 flex items-center justify-between gap-3 min-h-[120px]`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {offer.badge && (
                        <span className="px-2 py-0.5 rounded bg-white/20">{offer.badge}</span>
                      )}
                      {offer.highlightText && (
                        <span className="px-2 py-0.5 rounded bg-amber-300 text-neutral-950 font-bold">
                          {offer.highlightText}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold leading-snug line-clamp-2">{offer.title}</h3>
                    {offer.subtitle && (
                      <p className="text-xs text-white/80 line-clamp-1">{offer.subtitle}</p>
                    )}
                  </div>
                  <div className="flex items-center -space-x-3 shrink-0">
                    {offer.images.slice(0, 2).map((img, i) => (
                      <div
                        key={img + i}
                        className="w-14 h-16 bg-white rounded-lg p-1 shadow-md border border-white"
                      >
                        <ProductThumb src={img} alt={offer.title} className="w-full h-full rounded" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 flex items-center justify-between gap-2 bg-white">
                  <button
                    type="button"
                    onClick={() => toggleOfferActive(offer.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      offer.active
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                    }`}
                  >
                    {offer.active ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>পাবলিশড</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>বন্ধ</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(offer)}
                      aria-label="সম্পাদনা"
                      className="p-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-neutral-900 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOffer(offer.id)}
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
      )}

      {/* Add/Edit Offer Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={resetAndClose}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border border-neutral-200 max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 shrink-0">
              <h2 className="text-base font-bold text-neutral-900">
                {editing ? 'অফার সম্পাদনা' : 'নতুন অফার পাবলিশ করুন'}
              </h2>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ব্যাজ টেক্সট</label>
                  <input
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="যেমন: সাপ্তাহিক স্পেশাল"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-neutral-600 mb-1">ছাড় / হাইলাইট</label>
                  <input
                    value={highlightText}
                    onChange={(e) => setHighlightText(e.target.value)}
                    placeholder="যেমন: ২০% ছাড়"
                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-neutral-600 mb-1">অফারের শিরোনাম</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="যেমন: মি. নুডুলস ও বিস্কুট মেগা অফার"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-600 mb-1">সংক্ষিপ্ত বিবরণ</label>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="যেমন: সীমিত সময়ের জন্য সকল প্যাকে বিশেষ ছাড়"
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                />
              </div>

              <div>
                <label className="block text-xs text-neutral-600 mb-1.5">রঙের থিম</label>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTheme(opt.value)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                        theme === opt.value
                          ? 'border-[#DC0015] bg-[#FEF2F2] text-[#DC0015]'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full shrink-0 ${opt.swatch}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-neutral-600 mb-1.5">
                  পণ্যের ছবি বাছাই করুন (সর্বোচ্চ ২টি)
                </label>
                <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-h-36 overflow-y-auto p-1 border border-neutral-200 rounded-lg">
                  {products
                    .filter((p) => p.image)
                    .map((p) => {
                      const img = p.image!;
                      const selected = selectedImages.includes(img);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleImage(img)}
                          title={p.name}
                          className={`aspect-square rounded-lg p-1 border-2 transition-all cursor-pointer ${
                            selected
                              ? 'border-[#DC0015] bg-[#FEF2F2]'
                              : 'border-neutral-100 hover:border-neutral-300 bg-white'
                          }`}
                        >
                          <ProductThumb
                            src={img}
                            alt={p.name}
                            className="w-full h-full object-contain"
                          />
                        </button>
                      );
                    })}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 accent-[#DC0015]"
                />
                <span className="text-xs font-medium text-neutral-800">
                  এখনই হোমপেজে পাবলিশ করুন
                </span>
              </label>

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
                  onClick={resetAndClose}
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
