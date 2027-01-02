import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AccountChangeEntry,
  AccountChangeField,
  AccountRecord,
  AuthUser,
  CashEventLog,
  CashEventType,
  CashSession,
  DeliveryZoneConfig,
  DiscountType,
  Offer,
  PaymentMethod,
  PosSale,
  Product,
  SaleItem,
  StoreShift,
  Supplier,
  VisitorLog,
} from '../types';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/catalog';
import { INITIAL_OFFERS } from '../data/offers';
import { INITIAL_SUPPLIERS } from '../data/suppliers';

export const POINTS_PER_TAKA_REDEEM = 1000;
export const ADMIN_ALERT_EMAIL = 'rabbisagorbd@gmail.com';

const INITIAL_ACCOUNTS: AccountRecord[] = [
  { username: 'admin', password: 'admin', name: 'এডমিন', role: 'super_admin', points: 0 },
  { username: 'rabbi', password: 'rabbi', name: 'রাব্বি', role: 'cashier', points: 0 },
  { username: 'mitu', password: 'mitu', name: 'মিতু ইসলাম', role: 'customer', points: 0 },
];

const STORAGE_KEYS = {
  auth: 'shopno_v3_auth',
  accounts: 'shopno_v3_accounts',
  products: 'shopno_v3_products',
  categories: 'shopno_v3_categories',
  sales: 'shopno_v3_sales',
  seeded: 'shopno_v7_shwapno_seeded',
  offers: 'shopno_v4_offers',
  offersSeeded: 'shopno_v4_offers_seeded',
  suppliers: 'shopno_v4_suppliers',
  suppliersSeeded: 'shopno_v4_suppliers_seeded',
  cashSessions: 'shopno_v5_cash_sessions',
  cashLogs: 'shopno_v5_cash_logs',
  storeShifts: 'shopno_v6_store_shifts',
  visitorLogs: 'shopno_v6_visitor_logs',
  deliveryZone: 'shopno_v6_delivery_zone',
};

const DEFAULT_DELIVERY_ZONE: DeliveryZoneConfig = {
  areaLabel: 'ঢাকা',
  centerLat: 23.8103,
  centerLng: 90.4125,
  radiusKm: 15,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export const RESERVED_USERNAMES = new Set([
  'login',
  'dashboard',
  'admin',
  'pos',
  'sales-report',
  'stock',
  'customers',
  'cashiers',
  'offers',
  'suppliers',
  'cash-logs',
  'sales-history',
  'shifts',
  'visitors',
  'api',
  'assets',
  'shop',
]);

export function computeValidThru(offsetYears = 2): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear() + offsetYears);
  return `${mm}/${yyyy}`;
}

export function generateMemberNumber(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const positive = Math.abs(h);
  const partA = String(1000 + (positive % 9000));
  const partB = String(1000 + (Math.floor(positive / 9000) % 9000));
  return `SHW-${partA}-${partB}`;
}

function ensureCustomerCardFields(list: AccountRecord[]): AccountRecord[] {
  return list.map((acc) => {
    if (acc.role !== 'customer') return acc;
    const nextMemberNo = acc.memberNumber || generateMemberNumber(acc.username);
    const nextValidThru = acc.validThru || computeValidThru(2);
    if (nextMemberNo === acc.memberNumber && nextValidThru === acc.validThru) {
      return acc;
    }
    return {
      ...acc,
      memberNumber: nextMemberNo,
      validThru: nextValidThru,
    };
  });
}

export function normalizePhone(raw?: string): string {
  if (!raw) return '';
  const ascii = raw.replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
  const digits = ascii.replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length >= 13) return `0${digits.slice(3)}`;
  return digits;
}

export function getLocalDateKey(input?: string | Date): string {
  const d = input ? (input instanceof Date ? input : new Date(input)) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return getLocalDateKey(d);
}

function ensureProductExpiryDates(list: Product[]): Product[] {
  const offsets = [12, 24, 48, 90, 120, 180, 210, 260, 320, 365];
  return list.map((p, idx) => {
    if (p.expiryDate) return p;
    return {
      ...p,
      expiryDate: addDaysKey(offsets[idx % offsets.length]),
    };
  });
}

export interface StoreShiftSummary {
  totalSales: number;
  cashSales: number;
  otherSales: number;
  billCount: number;
  refundCount: number;
  refundAmount: number;
  counterSessionsCount: number;
  topProductName?: string;
  topProductQty?: number;
}

export interface SessionShiftStats {
  totalSales: number;
  cashSales: number;
  otherSales: number;
  billCount: number;
  expectedCash: number;
}

interface StoreContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => AuthUser | null;
  logout: () => void;

  accounts: AccountRecord[];
  addAccount: (input: AccountRecord) => { ok: boolean; error?: string };
  updateAccount: (
    originalUsername: string,
    patch: Partial<Omit<AccountRecord, 'username'>> & { username?: string }
  ) => { ok: boolean; error?: string };
  deleteAccount: (username: string) => void;

  products: Product[];
  addProduct: (input: Omit<Product, 'id' | 'createdAt'>) => void;
  updateProduct: (id: string, input: Omit<Product, 'id' | 'createdAt'>) => void;
  adjustStock: (id: string, nextStock: number) => void;
  deleteProduct: (id: string) => void;

  categories: string[];
  addCategory: (name: string) => boolean;
  deleteCategory: (name: string) => void;

  offers: Offer[];
  addOffer: (input: Omit<Offer, 'id' | 'createdAt'>) => void;
  updateOffer: (id: string, input: Omit<Offer, 'id' | 'createdAt'>) => void;
  toggleOfferActive: (id: string) => void;
  deleteOffer: (id: string) => void;

  suppliers: Supplier[];
  addSupplier: (input: Omit<Supplier, 'id' | 'createdAt'>) => void;
  updateSupplier: (id: string, input: Omit<Supplier, 'id' | 'createdAt'>) => void;
  deleteSupplier: (id: string) => void;

  sales: PosSale[];
  createPosSale: (input: {
    items: SaleItem[];
    discount: number;
    discountType: DiscountType;
    discountInputValue: number;
    memberUsername?: string;
    pointsRedeemed?: number;
    paid: number;
    paymentMethod: PaymentMethod;
  }) => PosSale;
  refundPosSale: (saleId: string, reason?: string) => boolean;

  cashSessions: CashSession[];
  cashLogs: CashEventLog[];
  getActiveSession: (username?: string) => CashSession | null;
  getSessionStats: (session: CashSession) => SessionShiftStats;
  logDrawerToggle: (action: 'open' | 'close', note?: string) => void;
  openCashCounter: (floatCash: number) => CashSession;
  closeCashCounter: (countedCash: number) => {
    ok: boolean;
    error?: string;
    expectedCash?: number;
    log?: CashEventLog;
  };
  markAllCashLogsRead: () => void;

  storeShifts: StoreShift[];
  getTodayShift: () => StoreShift | null;
  getShiftSummary: (shift: StoreShift) => StoreShiftSummary;
  openStoreShift: (note?: string) => { ok: boolean; error?: string; shift?: StoreShift };
  closeStoreShift: (note?: string) => { ok: boolean; error?: string; shift?: StoreShift };

  visitorLogs: VisitorLog[];
  deliveryZone: DeliveryZoneConfig;
  recordVisitorLog: (entry: Omit<VisitorLog, 'id' | 'visitedAt'>) => VisitorLog;
  updateVisitorLog: (id: string, patch: Partial<Omit<VisitorLog, 'id'>>) => void;
  clearVisitorLogs: () => void;
  updateDeliveryZone: (next: DeliveryZoneConfig) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStorage<AuthUser | null>(STORAGE_KEYS.auth, null)
  );
  const [accounts, setAccounts] = useState<AccountRecord[]>(() => {
    const stored = readStorage<AccountRecord[]>(STORAGE_KEYS.accounts, []);
    if (stored.length > 0) return ensureCustomerCardFields(stored);
    const seeded = ensureCustomerCardFields(INITIAL_ACCOUNTS);
    writeStorage(STORAGE_KEYS.accounts, seeded);
    return seeded;
  });
  const [products, setProducts] = useState<Product[]>(() => {
    const seeded = readStorage<boolean>(STORAGE_KEYS.seeded, false);
    if (!seeded) {
      const existing = readStorage<Product[]>(STORAGE_KEYS.products, []);
      const customAdded = existing.filter((p) => p.id.startsWith('prd-'));
      const existingCodes = new Set(customAdded.map((p) => p.code));
      const merged = [
        ...customAdded,
        ...INITIAL_PRODUCTS.filter((p) => !existingCodes.has(p.code)),
      ];
      const initialWithExpiry = ensureProductExpiryDates(merged);
      const mergedCats = Array.from(
        new Set([...INITIAL_CATEGORIES, ...customAdded.map((p) => p.category).filter(Boolean)])
      );
      writeStorage(STORAGE_KEYS.seeded, true);
      writeStorage(STORAGE_KEYS.categories, mergedCats);
      writeStorage(STORAGE_KEYS.products, initialWithExpiry);
      return initialWithExpiry;
    }
    return ensureProductExpiryDates(readStorage<Product[]>(STORAGE_KEYS.products, []));
  });
  const [categories, setCategories] = useState<string[]>(() => {
    const stored = readStorage<string[]>(STORAGE_KEYS.categories, []);
    return stored.length > 0 ? stored : INITIAL_CATEGORIES;
  });
  const [offers, setOffers] = useState<Offer[]>(() => {
    const seeded = readStorage<boolean>(STORAGE_KEYS.offersSeeded, false);
    if (!seeded) {
      writeStorage(STORAGE_KEYS.offersSeeded, true);
      writeStorage(STORAGE_KEYS.offers, INITIAL_OFFERS);
      return INITIAL_OFFERS;
    }
    return readStorage<Offer[]>(STORAGE_KEYS.offers, []);
  });
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const seeded = readStorage<boolean>(STORAGE_KEYS.suppliersSeeded, false);
    if (!seeded) {
      writeStorage(STORAGE_KEYS.suppliersSeeded, true);
      writeStorage(STORAGE_KEYS.suppliers, INITIAL_SUPPLIERS);
      return INITIAL_SUPPLIERS;
    }
    return readStorage<Supplier[]>(STORAGE_KEYS.suppliers, []);
  });
  const [sales, setSales] = useState<PosSale[]>(() =>
    readStorage<PosSale[]>(STORAGE_KEYS.sales, [])
  );
  const [cashSessions, setCashSessions] = useState<CashSession[]>(() =>
    readStorage<CashSession[]>(STORAGE_KEYS.cashSessions, [])
  );
  const [cashLogs, setCashLogs] = useState<CashEventLog[]>(() =>
    readStorage<CashEventLog[]>(STORAGE_KEYS.cashLogs, [])
  );
  const [storeShifts, setStoreShifts] = useState<StoreShift[]>(() =>
    readStorage<StoreShift[]>(STORAGE_KEYS.storeShifts, [])
  );
  const [visitorLogs, setVisitorLogs] = useState<VisitorLog[]>(() =>
    readStorage<VisitorLog[]>(STORAGE_KEYS.visitorLogs, [])
  );
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZoneConfig>(() =>
    readStorage<DeliveryZoneConfig>(STORAGE_KEYS.deliveryZone, DEFAULT_DELIVERY_ZONE)
  );

  useEffect(() => writeStorage(STORAGE_KEYS.auth, user), [user]);
  useEffect(() => writeStorage(STORAGE_KEYS.accounts, accounts), [accounts]);
  useEffect(() => writeStorage(STORAGE_KEYS.products, products), [products]);
  useEffect(() => writeStorage(STORAGE_KEYS.categories, categories), [categories]);
  useEffect(() => writeStorage(STORAGE_KEYS.offers, offers), [offers]);
  useEffect(() => writeStorage(STORAGE_KEYS.suppliers, suppliers), [suppliers]);
  useEffect(() => writeStorage(STORAGE_KEYS.sales, sales), [sales]);
  useEffect(() => writeStorage(STORAGE_KEYS.cashSessions, cashSessions), [cashSessions]);
  useEffect(() => writeStorage(STORAGE_KEYS.cashLogs, cashLogs), [cashLogs]);
  useEffect(() => writeStorage(STORAGE_KEYS.storeShifts, storeShifts), [storeShifts]);
  useEffect(() => writeStorage(STORAGE_KEYS.visitorLogs, visitorLogs), [visitorLogs]);
  useEffect(() => writeStorage(STORAGE_KEYS.deliveryZone, deliveryZone), [deliveryZone]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.auth) setUser(readStorage(STORAGE_KEYS.auth, null));
      if (e.key === STORAGE_KEYS.accounts)
        setAccounts(readStorage(STORAGE_KEYS.accounts, INITIAL_ACCOUNTS));
      if (e.key === STORAGE_KEYS.products)
        setProducts(ensureProductExpiryDates(readStorage(STORAGE_KEYS.products, [])));
      if (e.key === STORAGE_KEYS.categories)
        setCategories(readStorage(STORAGE_KEYS.categories, INITIAL_CATEGORIES));
      if (e.key === STORAGE_KEYS.offers) setOffers(readStorage(STORAGE_KEYS.offers, []));
      if (e.key === STORAGE_KEYS.suppliers) setSuppliers(readStorage(STORAGE_KEYS.suppliers, []));
      if (e.key === STORAGE_KEYS.sales) setSales(readStorage(STORAGE_KEYS.sales, []));
      if (e.key === STORAGE_KEYS.cashSessions)
        setCashSessions(readStorage(STORAGE_KEYS.cashSessions, []));
      if (e.key === STORAGE_KEYS.cashLogs) setCashLogs(readStorage(STORAGE_KEYS.cashLogs, []));
      if (e.key === STORAGE_KEYS.storeShifts)
        setStoreShifts(readStorage(STORAGE_KEYS.storeShifts, []));
      if (e.key === STORAGE_KEYS.visitorLogs)
        setVisitorLogs(readStorage(STORAGE_KEYS.visitorLogs, []));
      if (e.key === STORAGE_KEYS.deliveryZone)
        setDeliveryZone(readStorage(STORAGE_KEYS.deliveryZone, DEFAULT_DELIVERY_ZONE));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const appendCashLog = useCallback(
    (
      type: CashEventType,
      sessionId: string,
      extra?: Partial<Omit<CashEventLog, 'id' | 'type' | 'sessionId' | 'createdAt' | 'adminEmail'>>
    ): CashEventLog => {
      const entry: CashEventLog = {
        id: createId('clog'),
        type,
        cashierUsername: extra?.cashierUsername ?? user?.username ?? 'unknown',
        cashierName: extra?.cashierName ?? user?.name ?? 'অজানা',
        sessionId,
        amount: extra?.amount,
        expectedCash: extra?.expectedCash,
        countedCash: extra?.countedCash,
        totalSales: extra?.totalSales,
        note: extra?.note,
        createdAt: new Date().toISOString(),
        adminEmail: ADMIN_ALERT_EMAIL,
        readByAdmin: false,
      };
      setCashLogs((prev) => [entry, ...prev]);
      return entry;
    },
    [user?.name, user?.username]
  );

  const getActiveSession = useCallback(
    (username?: string): CashSession | null => {
      const target = (username ?? user?.username ?? '').toLowerCase();
      if (!target) return null;
      return (
        cashSessions.find((s) => s.status === 'open' && s.cashierUsername.toLowerCase() === target) ??
        null
      );
    },
    [cashSessions, user?.username]
  );

  const getSessionStats = useCallback(
    (session: CashSession): SessionShiftStats => {
      const startMs = new Date(session.openedAt).getTime();
      const endMs = session.closedAt ? new Date(session.closedAt).getTime() : Date.now() + 60000;
      const shiftSales = sales.filter((s) => {
        if (s.refunded) return false;
        if (s.cashierUsername.toLowerCase() !== session.cashierUsername.toLowerCase()) return false;
        const ts = new Date(s.createdAt).getTime();
        return ts >= startMs && ts <= endMs;
      });
      const totalSales = shiftSales.reduce((sum, s) => sum + s.total, 0);
      const cashSales = shiftSales
        .filter((s) => s.paymentMethod === 'cash')
        .reduce((sum, s) => sum + s.total, 0);
      const otherSales = Math.max(0, totalSales - cashSales);
      const expectedCash = Math.round((session.floatCash + cashSales) * 100) / 100;
      return {
        totalSales,
        cashSales,
        otherSales,
        billCount: shiftSales.length,
        expectedCash,
      };
    },
    [sales]
  );

  const logDrawerToggle = useCallback(
    (action: 'open' | 'close', note?: string) => {
      const active = getActiveSession();
      const sessionId = active?.id ?? `pre-${user?.username ?? 'cashier'}`;
      if (active) {
        setCashSessions((prev) =>
          prev.map((s) => (s.id === active.id ? { ...s, drawerOpen: action === 'open' } : s))
        );
      }
      appendCashLog(action === 'open' ? 'drawer_open' : 'drawer_close', sessionId, { note });
    },
    [appendCashLog, getActiveSession, user?.username]
  );

  const openCashCounter = useCallback(
    (floatCash: number): CashSession => {
      const existing = getActiveSession();
      if (existing) return existing;
      const safeFloat = Math.max(0, Math.round(floatCash * 100) / 100);
      const next: CashSession = {
        id: createId('shift'),
        cashierUsername: user?.username ?? 'rabbi',
        cashierName: user?.name ?? 'ক্যাশিয়ার',
        floatCash: safeFloat,
        status: 'open',
        drawerOpen: false,
        openedAt: new Date().toISOString(),
      };
      setCashSessions((prev) => [next, ...prev]);
      appendCashLog('counter_open', next.id, {
        amount: safeFloat,
        note: 'ফ্লোট ক্যাশ দিয়ে কাউন্টার ওপেন করা হয়েছে',
      });
      return next;
    },
    [appendCashLog, getActiveSession, user?.name, user?.username]
  );

  const closeCashCounter = useCallback(
    (
      countedCash: number
    ): { ok: boolean; error?: string; expectedCash?: number; log?: CashEventLog } => {
      const active = getActiveSession();
      if (!active) {
        return { ok: false, error: 'কোনো ওপেন কাউন্টার পাওয়া যায়নি' };
      }
      const stats = getSessionStats(active);
      const safeCounted = Math.round(countedCash * 100) / 100;
      const diff = Math.round((safeCounted - stats.expectedCash) * 100) / 100;

      if (Math.abs(diff) > 0.01) {
        return {
          ok: false,
          expectedCash: stats.expectedCash,
          error:
            diff < 0
              ? `ট্যালি হয়নি! ৳${Math.abs(diff)} কম আছে`
              : `ট্যালি হয়নি! ৳${Math.abs(diff)} বেশি আছে`,
        };
      }

      const closedAt = new Date().toISOString();
      setCashSessions((prev) =>
        prev.map((s) =>
          s.id === active.id
            ? {
                ...s,
                status: 'closed',
                drawerOpen: false,
                closedAt,
                expectedCash: stats.expectedCash,
                countedCash: safeCounted,
                totalSales: stats.totalSales,
                cashSales: stats.cashSales,
              }
            : s
        )
      );
      if (active.drawerOpen) {
        appendCashLog('drawer_close', active.id, {
          note: 'কাউন্টার ক্লোজের সময় ড্রয়ার বন্ধ করা হয়েছে',
        });
      }
      const log = appendCashLog('counter_close', active.id, {
        amount: active.floatCash,
        expectedCash: stats.expectedCash,
        countedCash: safeCounted,
        totalSales: stats.totalSales,
        note: 'ট্যালি মিলেছে — কাউন্টার ক্লোজ করা হয়েছে',
      });
      return { ok: true, expectedCash: stats.expectedCash, log };
    },
    [appendCashLog, getActiveSession, getSessionStats]
  );

  const markAllCashLogsRead = useCallback(() => {
    setCashLogs((prev) => prev.map((l) => (l.readByAdmin ? l : { ...l, readByAdmin: true })));
  }, []);

  const login = useCallback(
    (identifier: string, password: string): AuthUser | null => {
      const cleanId = identifier.trim().toLowerCase();
      const normPhone = normalizePhone(identifier);
      const matched = accounts.find((a) => {
        if (a.password !== password) return false;
        if (a.username.toLowerCase() === cleanId) return true;
        if (normPhone && normPhone.length >= 6 && normalizePhone(a.phone) === normPhone) {
          return true;
        }
        return false;
      });
      if (!matched) return null;
      const authUser: AuthUser = {
        username: matched.username,
        name: matched.name,
        role: matched.role,
      };
      setUser(authUser);
      return authUser;
    },
    [accounts]
  );

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const addAccount = useCallback(
    (input: AccountRecord): { ok: boolean; error?: string } => {
      const uname = input.username.trim().toLowerCase();
      const cleanPhone = input.phone?.trim() || undefined;
      const normPhone = normalizePhone(cleanPhone);
      if (!uname) return { ok: false, error: 'ইউজারনেম দিন' };
      if (!/^[a-z0-9._-]+$/.test(uname)) {
        return { ok: false, error: 'ইউজারনেমে শুধু ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, ডট বা আন্ডারস্কোর ব্যবহার করুন' };
      }
      if (input.role === 'customer' && RESERVED_USERNAMES.has(uname)) {
        return { ok: false, error: 'এই ইউজারনেম ব্যবহার করা যাবে না, অন্য একটি দিন' };
      }
      if (!input.password) return { ok: false, error: 'পাসওয়ার্ড দিন' };
      if (accounts.some((a) => a.username.toLowerCase() === uname)) {
        return { ok: false, error: 'এই ইউজারনেম আগেই আছে' };
      }
      if (
        normPhone &&
        normPhone.length >= 6 &&
        accounts.some((a) => normalizePhone(a.phone) === normPhone)
      ) {
        return { ok: false, error: 'এই ফোন নাম্বার দিয়ে আগেই অ্যাকাউন্ট আছে' };
      }
      let memberNumber = input.memberNumber;
      if (input.role === 'customer' && !memberNumber) {
        const candidate = generateMemberNumber(`${uname}-${Date.now()}`);
        memberNumber = accounts.some((a) => a.memberNumber === candidate)
          ? generateMemberNumber(`${uname}-${Math.random()}`)
          : candidate;
      }
      setAccounts((prev) => [
        {
          ...input,
          username: uname,
          name: input.name.trim() || uname,
          phone: cleanPhone,
          whatsapp: input.whatsapp?.trim() || undefined,
          email: input.email?.trim() || undefined,
          location: input.location?.trim() || undefined,
          points: Math.max(0, Math.floor(input.points || 0)),
          memberNumber: input.role === 'customer' ? memberNumber : input.memberNumber,
          validThru:
            input.role === 'customer' ? input.validThru || computeValidThru(2) : input.validThru,
          changeHistory: input.changeHistory ?? [],
        },
        ...prev,
      ]);
      return { ok: true };
    },
    [accounts]
  );

  const updateAccount = useCallback(
    (
      originalUsername: string,
      patch: Partial<Omit<AccountRecord, 'username'>> & { username?: string }
    ): { ok: boolean; error?: string } => {
      const target = accounts.find(
        (a) => a.username.toLowerCase() === originalUsername.toLowerCase()
      );
      const nextUname = (patch.username ?? originalUsername).trim().toLowerCase();
      if (!nextUname) return { ok: false, error: 'ইউজারনেম দিন' };
      if (
        nextUname !== originalUsername.toLowerCase() &&
        (!/^[a-z0-9._-]+$/.test(nextUname) || RESERVED_USERNAMES.has(nextUname))
      ) {
        return { ok: false, error: 'এই ইউজারনেম ব্যবহার করা যাবে না' };
      }
      if (
        nextUname !== originalUsername.toLowerCase() &&
        accounts.some((a) => a.username.toLowerCase() === nextUname)
      ) {
        return { ok: false, error: 'এই ইউজারনেম আগেই ব্যবহৃত হচ্ছে' };
      }
      const nextPhone =
        patch.phone !== undefined ? patch.phone?.trim() || undefined : undefined;
      const normPhone = normalizePhone(nextPhone);
      if (
        patch.phone !== undefined &&
        normPhone &&
        normPhone.length >= 6 &&
        accounts.some(
          (a) =>
            a.username.toLowerCase() !== originalUsername.toLowerCase() &&
            normalizePhone(a.phone) === normPhone
        )
      ) {
        return { ok: false, error: 'এই ফোন নাম্বার আগেই ব্যবহৃত হচ্ছে' };
      }

      const actor = user?.name || user?.username || 'সিস্টেম';
      const nowIso = new Date().toISOString();
      const newHistoryEntries: AccountChangeEntry[] = [];

      if (target) {
        const pushChange = (field: AccountChangeField, oldVal?: string, newVal?: string) => {
          const cleanOld = oldVal?.trim() || undefined;
          const cleanNew = newVal?.trim() || undefined;
          if (cleanOld !== cleanNew) {
            newHistoryEntries.push({
              id: createId('chg'),
              field,
              oldValue: field === 'avatar' ? (cleanOld ? 'আগের ছবি' : undefined) : cleanOld,
              newValue: field === 'avatar' ? (cleanNew ? 'নতুন ছবি' : undefined) : cleanNew,
              changedAt: nowIso,
              changedBy: actor,
            });
          }
        };

        if (patch.name !== undefined) pushChange('name', target.name, patch.name.trim() || nextUname);
        if (patch.avatar !== undefined) pushChange('avatar', target.avatar, patch.avatar);
        if (patch.phone !== undefined) pushChange('phone', target.phone, nextPhone);
        if (patch.whatsapp !== undefined) pushChange('whatsapp', target.whatsapp, patch.whatsapp);
        if (patch.email !== undefined) pushChange('email', target.email, patch.email);
        if (patch.location !== undefined) pushChange('location', target.location, patch.location);
      }

      setAccounts((prev) =>
        prev.map((a) => {
          if (a.username.toLowerCase() !== originalUsername.toLowerCase()) return a;
          const nextName = (patch.name ?? a.name).trim() || nextUname;
          const mergedHistory =
            newHistoryEntries.length > 0
              ? [...newHistoryEntries, ...(a.changeHistory ?? [])].slice(0, 50)
              : a.changeHistory ?? [];
          return {
            ...a,
            ...patch,
            username: nextUname,
            name: nextName,
            phone: patch.phone !== undefined ? nextPhone : a.phone,
            whatsapp:
              patch.whatsapp !== undefined ? patch.whatsapp?.trim() || undefined : a.whatsapp,
            email: patch.email !== undefined ? patch.email?.trim() || undefined : a.email,
            location:
              patch.location !== undefined ? patch.location?.trim() || undefined : a.location,
            points:
              patch.points !== undefined
                ? Math.max(0, Math.floor(patch.points))
                : a.points,
            memberNumber:
              a.role === 'customer'
                ? patch.memberNumber || a.memberNumber || generateMemberNumber(nextUname)
                : a.memberNumber,
            validThru:
              a.role === 'customer'
                ? patch.validThru || a.validThru || computeValidThru(2)
                : a.validThru,
            changeHistory: mergedHistory,
          };
        })
      );

      if (user && user.username.toLowerCase() === originalUsername.toLowerCase()) {
        const nextName = (patch.name ?? user.name).trim() || nextUname;
        if (nextName !== user.name || nextUname !== user.username) {
          setUser({ ...user, username: nextUname, name: nextName });
        }
      }

      return { ok: true };
    },
    [accounts, user]
  );

  const deleteAccount = useCallback((username: string) => {
    setAccounts((prev) =>
      prev.filter(
        (a) => !(a.username.toLowerCase() === username.toLowerCase() && a.role !== 'super_admin')
      )
    );
  }, []);

  const addCategory = useCallback(
    (rawName: string): boolean => {
      const name = rawName.trim();
      if (!name || categories.includes(name)) return false;
      setCategories((prev) => [...prev, name]);
      return true;
    },
    [categories]
  );

  const deleteCategory = useCallback((name: string) => {
    setCategories((prev) => prev.filter((c) => c !== name));
  }, []);

  const addProduct = useCallback((input: Omit<Product, 'id' | 'createdAt'>) => {
    const next: Product = {
      ...input,
      id: createId('prd'),
      createdAt: new Date().toISOString(),
    };
    setProducts((prev) => [next, ...prev]);
    if (input.category.trim()) {
      setCategories((prev) =>
        prev.includes(input.category.trim()) ? prev : [...prev, input.category.trim()]
      );
    }
  }, []);

  const updateProduct = useCallback((id: string, input: Omit<Product, 'id' | 'createdAt'>) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...input } : p)));
    if (input.category.trim()) {
      setCategories((prev) =>
        prev.includes(input.category.trim()) ? prev : [...prev, input.category.trim()]
      );
    }
  }, []);

  const adjustStock = useCallback((id: string, nextStock: number) => {
    const safe = Math.max(0, Math.floor(nextStock));
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: safe } : p)));
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addOffer = useCallback((input: Omit<Offer, 'id' | 'createdAt'>) => {
    const next: Offer = {
      ...input,
      id: createId('ofr'),
      createdAt: new Date().toISOString(),
    };
    setOffers((prev) => [next, ...prev]);
  }, []);

  const updateOffer = useCallback((id: string, input: Omit<Offer, 'id' | 'createdAt'>) => {
    setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, ...input } : o)));
  }, []);

  const toggleOfferActive = useCallback((id: string) => {
    setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, active: !o.active } : o)));
  }, []);

  const deleteOffer = useCallback((id: string) => {
    setOffers((prev) => prev.filter((o) => o.id !== id));
  }, []);

  const addSupplier = useCallback((input: Omit<Supplier, 'id' | 'createdAt'>) => {
    const next: Supplier = {
      ...input,
      id: createId('sup'),
      createdAt: new Date().toISOString(),
    };
    setSuppliers((prev) => [next, ...prev]);
  }, []);

  const updateSupplier = useCallback((id: string, input: Omit<Supplier, 'id' | 'createdAt'>) => {
    setSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...input } : s)));
  }, []);

  const deleteSupplier = useCallback((id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const createPosSale = useCallback(
    (input: {
      items: SaleItem[];
      discount: number;
      discountType: DiscountType;
      discountInputValue: number;
      memberUsername?: string;
      pointsRedeemed?: number;
      paid: number;
      paymentMethod: PaymentMethod;
    }): PosSale => {
      const subtotal = input.items.reduce((sum, i) => sum + i.total, 0);
      const discount = Math.max(0, Math.min(subtotal, input.discount));
      const afterDiscount = Math.max(0, subtotal - discount);

      const member = input.memberUsername
        ? accounts.find((a) => a.username === input.memberUsername)
        : undefined;

      let pointsRedeemed = 0;
      let pointsDiscount = 0;
      if (member && input.pointsRedeemed && input.pointsRedeemed > 0) {
        const maxByBalance =
          Math.floor(member.points / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM;
        const maxByTotal = Math.floor(afterDiscount) * POINTS_PER_TAKA_REDEEM;
        const req =
          Math.floor(input.pointsRedeemed / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM;
        pointsRedeemed = Math.max(0, Math.min(req, maxByBalance, maxByTotal));
        pointsDiscount = pointsRedeemed / POINTS_PER_TAKA_REDEEM;
      }

      const total = Math.max(0, afterDiscount - pointsDiscount);
      const paid = Math.max(0, input.paid);
      const change = Math.max(0, paid - total);
      const pointsEarned = member ? Math.floor(total) : 0;

      const memberPointsAfter = member
        ? Math.max(0, member.points - pointsRedeemed + pointsEarned)
        : undefined;

      const sale: PosSale = {
        id: createId('inv'),
        invoiceNo: String(2001 + sales.length),
        cashierUsername: user?.username ?? 'rabbi',
        cashierName: user?.name ?? user?.username ?? 'ক্যাশিয়ার',
        items: input.items,
        subtotal,
        discount,
        discountType: input.discountType,
        discountInputValue: input.discountInputValue,
        memberUsername: member?.username,
        memberName: member?.name,
        memberPhone: member?.phone,
        memberPointsAfter,
        pointsEarned: member ? pointsEarned : undefined,
        pointsRedeemed: pointsRedeemed > 0 ? pointsRedeemed : undefined,
        pointsDiscount: pointsDiscount > 0 ? pointsDiscount : undefined,
        total,
        paid,
        change,
        paymentMethod: input.paymentMethod,
        createdAt: new Date().toISOString(),
      };

      setSales((prev) => [sale, ...prev]);
      setProducts((prev) =>
        prev.map((prod) => {
          const sold = input.items.find((i) => i.productId === prod.id);
          return sold ? { ...prod, stock: Math.max(0, prod.stock - sold.quantity) } : prod;
        })
      );
      if (member) {
        setAccounts((prev) =>
          prev.map((a) =>
            a.username === member.username
              ? { ...a, points: Math.max(0, a.points - pointsRedeemed + pointsEarned) }
              : a
          )
        );
      }

      return sale;
    },
    [accounts, sales.length, user?.name, user?.username]
  );

  const refundPosSale = useCallback(
    (saleId: string, reason?: string): boolean => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.refunded) return false;

      setSales((prev) =>
        prev.map((s) =>
          s.id === saleId
            ? {
                ...s,
                refunded: true,
                refundedAt: new Date().toISOString(),
                refundReason: reason?.trim() || undefined,
              }
            : s
        )
      );
      setProducts((prev) =>
        prev.map((prod) => {
          const returned = target.items.find((i) => i.productId === prod.id);
          return returned ? { ...prod, stock: prod.stock + returned.quantity } : prod;
        })
      );
      if (target.memberUsername) {
        const earned = target.pointsEarned ?? 0;
        const redeemed = target.pointsRedeemed ?? 0;
        setAccounts((prev) =>
          prev.map((a) =>
            a.username === target.memberUsername
              ? { ...a, points: Math.max(0, a.points - earned + redeemed) }
              : a
          )
        );
      }
      return true;
    },
    [sales]
  );

  const getTodayShift = useCallback((): StoreShift | null => {
    const todayKey = getLocalDateKey();
    return storeShifts.find((s) => s.dateKey === todayKey) ?? null;
  }, [storeShifts]);

  const getShiftSummary = useCallback(
    (shift: StoreShift): StoreShiftSummary => {
      const daySales = sales.filter((s) => getLocalDateKey(s.createdAt) === shift.dateKey);
      const valid = daySales.filter((s) => !s.refunded);
      const refunded = daySales.filter((s) => s.refunded);
      const totalSales = valid.reduce((sum, s) => sum + s.total, 0);
      const cashSales = valid
        .filter((s) => s.paymentMethod === 'cash')
        .reduce((sum, s) => sum + s.total, 0);
      const otherSales = Math.max(0, totalSales - cashSales);
      const refundAmount = refunded.reduce((sum, s) => sum + s.total, 0);
      const dayCounters = cashSessions.filter(
        (c) => getLocalDateKey(c.openedAt) === shift.dateKey
      );

      const qtyMap = new Map<string, { name: string; qty: number }>();
      for (const sale of valid) {
        for (const item of sale.items) {
          const prev = qtyMap.get(item.productId);
          if (prev) prev.qty += item.quantity;
          else qtyMap.set(item.productId, { name: item.name, qty: item.quantity });
        }
      }
      let topProductName: string | undefined;
      let topProductQty: number | undefined;
      for (const entry of qtyMap.values()) {
        if (topProductQty === undefined || entry.qty > topProductQty) {
          topProductName = entry.name;
          topProductQty = entry.qty;
        }
      }

      return {
        totalSales,
        cashSales,
        otherSales,
        billCount: valid.length,
        refundCount: refunded.length,
        refundAmount,
        counterSessionsCount: dayCounters.length,
        topProductName,
        topProductQty,
      };
    },
    [cashSessions, sales]
  );

  const openStoreShift = useCallback(
    (note?: string): { ok: boolean; error?: string; shift?: StoreShift } => {
      if (user?.role !== 'super_admin') {
        return { ok: false, error: 'শুধুমাত্র সুপার এডমিন শিফট ওপেন করতে পারবেন' };
      }
      const todayKey = getLocalDateKey();
      const existing = storeShifts.find((s) => s.dateKey === todayKey);
      if (existing) {
        return {
          ok: false,
          error: 'আজকের শিফট আগেই ওপেন করা হয়েছে — একদিনে একবারই ওপেন করা যাবে',
        };
      }
      const shift: StoreShift = {
        id: createId('sshift'),
        dateKey: todayKey,
        status: 'open',
        openedAt: new Date().toISOString(),
        openedBy: user.name || user.username,
        note: note?.trim() || undefined,
      };
      setStoreShifts((prev) => [shift, ...prev]);
      return { ok: true, shift };
    },
    [storeShifts, user]
  );

  const closeStoreShift = useCallback(
    (note?: string): { ok: boolean; error?: string; shift?: StoreShift } => {
      if (user?.role !== 'super_admin') {
        return { ok: false, error: 'শুধুমাত্র সুপার এডমিন শিফট ক্লোজ করতে পারবেন' };
      }
      const todayKey = getLocalDateKey();
      const existing = storeShifts.find((s) => s.dateKey === todayKey);
      if (!existing) {
        return { ok: false, error: 'আজকের শিফট এখনো ওপেন করা হয়নি' };
      }
      if (existing.status === 'closed') {
        return {
          ok: false,
          error: 'আজকের শিফট আগেই ক্লোজ করা হয়েছে — একদিনে একবারই ক্লোজ করা যাবে',
        };
      }
      const summary = getShiftSummary(existing);
      const updated: StoreShift = {
        ...existing,
        status: 'closed',
        closedAt: new Date().toISOString(),
        closedBy: user.name || user.username,
        ...summary,
        note: note?.trim() || existing.note,
      };
      setStoreShifts((prev) => prev.map((s) => (s.id === existing.id ? updated : s)));
      return { ok: true, shift: updated };
    },
    [getShiftSummary, storeShifts, user]
  );

  const recordVisitorLog = useCallback((entry: Omit<VisitorLog, 'id' | 'visitedAt'>): VisitorLog => {
    const next: VisitorLog = {
      ...entry,
      id: createId('vis'),
      visitedAt: new Date().toISOString(),
    };
    setVisitorLogs((prev) => [next, ...prev].slice(0, 300));
    return next;
  }, []);

  const updateVisitorLog = useCallback((id: string, patch: Partial<Omit<VisitorLog, 'id'>>) => {
    setVisitorLogs((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }, []);

  const clearVisitorLogs = useCallback(() => {
    setVisitorLogs([]);
  }, []);

  const updateDeliveryZone = useCallback((next: DeliveryZoneConfig) => {
    const cleaned: DeliveryZoneConfig = {
      areaLabel: next.areaLabel.trim() || 'ঢাকা',
      centerLat: Number.isFinite(next.centerLat) ? next.centerLat : DEFAULT_DELIVERY_ZONE.centerLat,
      centerLng: Number.isFinite(next.centerLng) ? next.centerLng : DEFAULT_DELIVERY_ZONE.centerLng,
      radiusKm: Math.max(0.5, Math.min(500, Number.isFinite(next.radiusKm) ? next.radiusKm : 15)),
    };
    setDeliveryZone(cleaned);
  }, []);

  return (
    <StoreContext.Provider
      value={{
        user,
        login,
        logout,
        accounts,
        addAccount,
        updateAccount,
        deleteAccount,
        products,
        addProduct,
        updateProduct,
        adjustStock,
        deleteProduct,
        categories,
        addCategory,
        deleteCategory,
        offers,
        addOffer,
        updateOffer,
        toggleOfferActive,
        deleteOffer,
        suppliers,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        sales,
        createPosSale,
        refundPosSale,
        cashSessions,
        cashLogs,
        getActiveSession,
        getSessionStats,
        logDrawerToggle,
        openCashCounter,
        closeCashCounter,
        markAllCashLogsRead,
        storeShifts,
        getTodayShift,
        getShiftSummary,
        openStoreShift,
        closeStoreShift,
        visitorLogs,
        deliveryZone,
        recordVisitorLog,
        updateVisitorLog,
        clearVisitorLogs,
        updateDeliveryZone,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
