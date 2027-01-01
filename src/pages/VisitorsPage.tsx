import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Check,
  ExternalLink,
  Globe,
  LocateFixed,
  MapPin,
  MapPinOff,
  Phone,
  Search,
  Settings2,
  Smartphone,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBnDateTime, toBnNumber } from '../utils/bn';
import { haversineKm, reverseGeocodeArea } from '../utils/visitorInfo';
import { AdminHeader } from '../components/AdminHeaderMenu';

type FilterMode = 'all' | 'inside' | 'outside' | 'untracked';

export function VisitorsPage() {
  const { user, visitorLogs, deliveryZone, updateDeliveryZone, clearVisitorLogs } = useStore();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const [areaLabel, setAreaLabel] = useState(deliveryZone.areaLabel);
  const [centerLat, setCenterLat] = useState(String(deliveryZone.centerLat));
  const [centerLng, setCenterLng] = useState(String(deliveryZone.centerLng));
  const [radiusKm, setRadiusKm] = useState(String(deliveryZone.radiusKm));
  const [savedMsg, setSavedMsg] = useState('');
  const [locatingShop, setLocatingShop] = useState(false);

  const stats = useMemo(() => {
    const total = visitorLogs.length;
    const tracked = visitorLogs.filter((v) => v.locationStatus === 'tracked').length;
    const inside = visitorLogs.filter(
      (v) => v.locationStatus === 'tracked' && v.inDeliveryArea === true
    ).length;
    const outside = visitorLogs.filter(
      (v) => v.locationStatus === 'tracked' && v.inDeliveryArea === false
    ).length;
    return { total, tracked, inside, outside };
  }, [visitorLogs]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visitorLogs.filter((v) => {
      if (filter === 'inside' && !(v.locationStatus === 'tracked' && v.inDeliveryArea === true)) {
        return false;
      }
      if (filter === 'outside' && !(v.locationStatus === 'tracked' && v.inDeliveryArea === false)) {
        return false;
      }
      if (filter === 'untracked' && v.locationStatus === 'tracked') {
        return false;
      }
      if (!q) return true;
      return [
        v.areaName,
        v.customerName,
        v.customerUsername,
        v.phone,
        v.browser,
        v.device,
        v.os,
        v.networkType,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [filter, query, visitorLogs]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') return <Navigate to="/dashboard" replace />;

  const handleOpenSettings = () => {
    if (!settingsOpen) {
      setAreaLabel(deliveryZone.areaLabel);
      setCenterLat(String(deliveryZone.centerLat));
      setCenterLng(String(deliveryZone.centerLng));
      setRadiusKm(String(deliveryZone.radiusKm));
      setSavedMsg('');
    }
    setSettingsOpen((prev) => !prev);
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setSavedMsg('এই ডিভাইসে লোকেশন সেবা উপলব্ধ নয়।');
      return;
    }
    setLocatingShop(true);
    setSavedMsg('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCenterLat(String(lat));
        setCenterLng(String(lng));
        const area = await reverseGeocodeArea(lat, lng);
        if (area) setAreaLabel(area);
        setLocatingShop(false);
        setSavedMsg('বর্তমান লোকেশন সেট হয়েছে — এখন সংরক্ষণ করুন।');
      },
      () => {
        setLocatingShop(false);
        setSavedMsg('লোকেশন অনুমতি পাওয়া যায়নি।');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveZone = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(centerLat);
    const lng = Number(centerLng);
    const rad = Number(radiusKm);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(rad) || rad <= 0) {
      setSavedMsg('সঠিক অক্ষাংশ, দ্রাঘিমাংশ ও ব্যাসার্ধ (কি.মি.) দিন।');
      return;
    }
    updateDeliveryZone({
      areaLabel: areaLabel.trim() || 'ঢাকা',
      centerLat: lat,
      centerLng: lng,
      radiusKm: rad,
    });
    setSavedMsg('ডেলিভারি এরিয়া সেটিংস সংরক্ষিত হয়েছে।');
    window.setTimeout(() => setSavedMsg(''), 3000);
  };

  const getDeliveryBadge = (
    status: 'tracked' | 'denied' | 'unsupported' | 'pending',
    inside?: boolean,
    dist?: number
  ) => {
    if (status === 'tracked') {
      return (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            inside
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          <MapPin className="w-3 h-3" />
          <span>{inside ? 'এরিয়ার মধ্যে' : 'এরিয়ার বাইরে'}</span>
          {typeof dist === 'number' && (
            <span className="tabular-nums opacity-80">({toBnNumber(dist)} কি.মি.)</span>
          )}
        </span>
      );
    }
    if (status === 'denied') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
          <MapPinOff className="w-3 h-3" />
          <span>অনুমতি দেয়নি</span>
        </span>
      );
    }
    if (status === 'unsupported') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
          <MapPinOff className="w-3 h-3" />
          <span>সমর্থিত নয়</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
        <span>যাচাই হচ্ছে</span>
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="ভিজিটর" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {/* KPI Summary Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-neutral-500">মোট ভিজিটর</div>
            <div className="text-2xl font-bold text-neutral-900 mt-1 tabular-nums">
              {toBnNumber(stats.total)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-emerald-700">ডেলিভারি এরিয়ার মধ্যে</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {toBnNumber(stats.inside)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-amber-700">এরিয়ার বাইরে</div>
            <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
              {toBnNumber(stats.outside)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-blue-700">ট্র্যাকড লোকেশন</div>
            <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
              {toBnNumber(stats.tracked)}
            </div>
          </div>
        </section>

        {/* Delivery Zone Settings Banner & Collapsible Form */}
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] text-[#DC0015] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 truncate">
                  ডেলিভারি এরিয়া: {deliveryZone.areaLabel}
                </div>
                <div className="text-xs text-neutral-500 tabular-nums">
                  ব্যাসার্ধ: {toBnNumber(deliveryZone.radiusKm)} কি.মি. · কেন্দ্র:{' '}
                  {deliveryZone.centerLat.toFixed(4)}, {deliveryZone.centerLng.toFixed(4)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 cursor-pointer shrink-0"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{settingsOpen ? 'বন্ধ করুন' : 'ডেলিভারি এরিয়া সেটিংস'}</span>
            </button>
          </div>

          {settingsOpen && (
            <form
              onSubmit={handleSaveZone}
              className="border-t border-neutral-200 bg-neutral-50/70 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    এরিয়ার নাম
                  </label>
                  <input
                    type="text"
                    value={areaLabel}
                    onChange={(e) => setAreaLabel(e.target.value)}
                    placeholder="যেমন: মিরপুর, ঢাকা"
                    className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    অক্ষাংশ (Lat)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={centerLat}
                    onChange={(e) => setCenterLat(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    দ্রাঘিমাংশ (Lng)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={centerLng}
                    onChange={(e) => setCenterLng(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    ব্যাসার্ধ (কি.মি.)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="500"
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={locatingShop}
                    onClick={handleUseCurrentLocation}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-800 disabled:opacity-60 cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5 text-[#DC0015]" />
                    <span>
                      {locatingShop ? 'লোকেশন নেওয়া হচ্ছে...' : 'আমার বর্তমান লোকেশন সেট করুন'}
                    </span>
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B40011] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>সংরক্ষণ করুন</span>
                  </button>
                </div>
                {savedMsg && <span className="text-xs font-medium text-emerald-700">{savedMsg}</span>}
              </div>
            </form>
          )}
        </section>

        {/* Honest browser privacy notice */}
        <p className="text-xs text-neutral-500 px-1">
          নোট: ব্রাউজারের নিরাপত্তার কারণে অতিথি ভিজিটরের ফোন নাম্বার স্বয়ংক্রিয়ভাবে পাওয়া যায় না।
          কোনো মেম্বার লগইন অবস্থায় ভিজিট করলে তার সংরক্ষিত নাম ও ফোন নাম্বার স্বয়ংক্রিয়ভাবে এখানে
          রেকর্ড হয়।
        </p>

        {/* Search, Filter Chips & Clear Button */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="এলাকা, নাম, ফোন, ব্রাউজার বা ডিভাইস খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'সব' },
                { id: 'inside', label: 'এরিয়ার মধ্যে' },
                { id: 'outside', label: 'এরিয়ার বাইরে' },
                { id: 'untracked', label: 'ট্র্যাক হয়নি' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  filter === chip.id
                    ? 'bg-[#DC0015] border-[#DC0015] text-white'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                {chip.label}
              </button>
            ))}

            {visitorLogs.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-[#FEF2F2] hover:text-[#DC0015] hover:border-[#DC0015]/40 text-xs font-medium text-neutral-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>সব লগ মুছুন</span>
              </button>
            )}
            {confirmClear && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    clearVisitorLogs();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#DC0015] text-white text-xs font-semibold cursor-pointer"
                >
                  নিশ্চিত মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-xs font-medium cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Logs List */}
        {filteredLogs.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-neutral-900">কোনো ভিজিটর রেকর্ড পাওয়া যায়নি</p>
            <p className="text-xs text-neutral-500">
              হোমপেজে কেউ প্রবেশ করলে তার লোকেশন ও ডিভাইস তথ্য এখানে স্বয়ংক্রিয়ভাবে যুক্ত হবে।
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block bg-white border border-neutral-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">সময়</th>
                      <th className="py-3 px-4 font-semibold">কাস্টমার / ফোন</th>
                      <th className="py-3 px-4 font-semibold">লোকেশন ও ডেলিভারি</th>
                      <th className="py-3 px-4 font-semibold">ডিভাইস ও ব্রাউজার</th>
                      <th className="py-3 px-4 font-semibold">নেটওয়ার্ক</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredLogs.map((v) => {
                      const liveDist =
                        v.locationStatus === 'tracked' &&
                        v.lat !== undefined &&
                        v.lng !== undefined
                          ? haversineKm(
                              v.lat,
                              v.lng,
                              deliveryZone.centerLat,
                              deliveryZone.centerLng
                            )
                          : v.distanceKm;
                      const liveInside =
                        liveDist !== undefined ? liveDist <= deliveryZone.radiusKm : v.inDeliveryArea;

                      return (
                        <tr key={v.id} className="hover:bg-neutral-50/70 align-top">
                          <td className="py-3 px-4 text-xs text-neutral-600 whitespace-nowrap tabular-nums">
                            {formatBnDateTime(v.visitedAt)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-neutral-900">
                              {v.customerName || 'অতিথি'}
                              {v.customerUsername && (
                                <span className="text-xs font-normal text-neutral-500 ml-1">
                                  @{v.customerUsername}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-600 flex items-center gap-1 mt-0.5 tabular-nums">
                              <Phone className="w-3 h-3 text-neutral-400" />
                              <span>{v.phone || 'অতিথি / পাওয়া যায়নি'}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 space-y-1">
                            <div>{getDeliveryBadge(v.locationStatus, liveInside, liveDist)}</div>
                            {v.areaName && (
                              <div className="text-xs text-neutral-700 font-medium">
                                {v.areaName}
                              </div>
                            )}
                            {v.lat !== undefined && v.lng !== undefined && (
                              <a
                                href={`https://www.google.com/maps?q=${v.lat},${v.lng}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#DC0015] hover:underline"
                              >
                                <span>ম্যাপে দেখুন</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-neutral-700 space-y-0.5">
                            <div className="flex items-center gap-1.5 font-medium text-neutral-900">
                              <Smartphone className="w-3.5 h-3.5 text-neutral-400" />
                              <span>
                                {v.device} · {v.os}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-neutral-600">
                              <Globe className="w-3.5 h-3.5 text-neutral-400" />
                              <span>{v.browser}</span>
                            </div>
                            <div className="text-[11px] text-neutral-500 tabular-nums">
                              স্ক্রিন: {v.screenSize}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-neutral-700 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <Wifi className="w-3.5 h-3.5 text-neutral-400" />
                              <span className="tabular-nums">
                                {v.networkType || 'অজানা'}
                                {v.downlinkMbps !== undefined ? ` · ${v.downlinkMbps} Mbps` : ''}
                              </span>
                            </div>
                            <div className="text-[11px] text-neutral-500 mt-0.5">
                              ভাষা: {v.language}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {filteredLogs.map((v) => {
                const liveDist =
                  v.locationStatus === 'tracked' && v.lat !== undefined && v.lng !== undefined
                    ? haversineKm(v.lat, v.lng, deliveryZone.centerLat, deliveryZone.centerLng)
                    : v.distanceKm;
                const liveInside =
                  liveDist !== undefined ? liveDist <= deliveryZone.radiusKm : v.inDeliveryArea;

                return (
                  <article
                    key={v.id}
                    className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-neutral-900">
                          {v.customerName || 'অতিথি'}
                        </div>
                        <div className="text-xs text-neutral-600 tabular-nums flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-neutral-400" />
                          <span>{v.phone || 'অতিথি / পাওয়া যায়নি'}</span>
                        </div>
                      </div>
                      <span className="text-[11px] text-neutral-500 tabular-nums text-right shrink-0">
                        {formatBnDateTime(v.visitedAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100">
                      {getDeliveryBadge(v.locationStatus, liveInside, liveDist)}
                      {v.lat !== undefined && v.lng !== undefined && (
                        <a
                          href={`https://www.google.com/maps?q=${v.lat},${v.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC0015]"
                        >
                          <span>ম্যাপ</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {v.areaName && (
                      <div className="text-xs font-medium text-neutral-800">{v.areaName}</div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100 text-[11px] text-neutral-600">
                      <div>
                        <span className="text-neutral-400 block">ডিভাইস / ব্রাউজার</span>
                        <span className="text-neutral-800 font-medium">
                          {v.device} · {v.os} · {v.browser}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block">নেটওয়ার্ক / স্ক্রিন</span>
                        <span className="text-neutral-800 font-medium tabular-nums">
                          {v.networkType || 'অজানা'}
                          {v.downlinkMbps !== undefined ? ` · ${v.downlinkMbps} Mbps` : ''} ·{' '}
                          {v.screenSize}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
