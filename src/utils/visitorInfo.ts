export interface ClientDeviceInfo {
  browser: string;
  os: string;
  device: string;
  networkType?: string;
  downlinkMbps?: number;
  screenSize: string;
  language: string;
}

interface NetworkInfoLike {
  effectiveType?: string;
  type?: string;
  downlink?: number;
}

export function parseClientInfo(): ClientDeviceInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';

  let browser = 'অন্যান্য';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

  let os = 'অন্যান্য';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let device = 'ডেস্কটপ';
  if (/iPad|Tablet/i.test(ua)) device = 'ট্যাবলেট';
  else if (/Mobi|Android|iPhone/i.test(ua)) device = 'মোবাইল';

  const navWithConn = (typeof navigator !== 'undefined'
    ? navigator
    : {}) as Navigator & { connection?: NetworkInfoLike; mozConnection?: NetworkInfoLike; webkitConnection?: NetworkInfoLike };
  const conn = navWithConn.connection || navWithConn.mozConnection || navWithConn.webkitConnection;

  const rawNet = conn?.effectiveType || conn?.type;
  const networkType = rawNet ? rawNet.toUpperCase() : undefined;
  const downlinkMbps = typeof conn?.downlink === 'number' ? conn.downlink : undefined;

  const screenSize =
    typeof window !== 'undefined' ? `${window.screen.width}×${window.screen.height}` : '—';
  const language = typeof navigator !== 'undefined' ? navigator.language || 'bn' : 'bn';

  return {
    browser,
    os,
    device,
    networkType,
    downlinkMbps,
    screenSize,
    language,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export async function reverseGeocodeArea(lat: number, lng: number): Promise<string | undefined> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=14&accept-language=bn`,
      { signal: controller.signal }
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        road?: string;
        city_district?: string;
        city?: string;
        town?: string;
        village?: string;
        county?: string;
        state?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const parts = [
        addr.neighbourhood || addr.suburb || addr.road || addr.village,
        addr.city_district || addr.city || addr.town || addr.county || addr.state,
      ].filter(Boolean);
      if (parts.length > 0) return parts.join(', ');
    }
    return data.display_name?.split(',').slice(0, 2).join(', ');
  } catch {
    return undefined;
  } finally {
    window.clearTimeout(timer);
  }
}
