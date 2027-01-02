import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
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
import { auth, googleProvider, SUPER_ADMIN_EMAIL } from '../firebase';
import {
  clearAllVisitorLogsDocs,
  createPublicVisitorLog,
  deleteAccountDoc,
  deleteOfferDoc,
  deleteSupplierDoc,
  fetchPublicStoreData,
  isCurrentUserAdmin,
  markAllCashLogsReadBatch,
  saveAccountDoc,
  saveAdminRecord,
  saveCashLogDoc,
  saveCashSessionDoc,
  saveCatalogChunks,
  saveOfferDoc,
  saveSaleDoc,
  saveStoreConfig,
  saveStoreShiftDoc,
  saveSupplierDoc,
  syncAdminStoreWithFirestore,
} from '../services/firestoreSync';

export const POINTS_PER_TAKA_REDEEM = 1000;
export const ADMIN_ALERT_EMAIL = SUPER_ADMIN_EMAIL;

const INITIAL_ACCOUNTS: AccountRecord[] = [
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

function safeFire(promise: Promise<unknown>): void {
  void promise.catch((err) => {
    console.error('Background Firestore sync failed:', err);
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
  authReady: boolean;
  login: (username: string, password: string) => AuthUser | null;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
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
  const [user, setUser] = useState<AuthUser | null>(() => {
    const saved = readStorage<AuthUser | null>(STORAGE_KEYS.auth, null);
    // Super Admin must authenticate via Google Firebase Auth
    if (saved?.role === 'super_admin') return null;
    return saved;
  });
  const [authReady, setAuthReady] = useState(false);

  const [accounts, setAccounts] = useState<AccountRecord[]>(() => {
    const stored = readStorage<AccountRecord[]>(STORAGE_KEYS.accounts, []);
    const cleaned = stored.filter((a) => a.role !== 'super_admin');
    if (cleaned.length > 0) return ensureCustomerCardFields(cleaned);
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

  // Refs for fresh data inside async callbacks and debounced Firestore saves
  const productsRef = useRef(products);
  const categoriesRef = useRef(categories);
  const deliveryZoneRef = useRef(deliveryZone);
  const offersRef = useRef(offers);
  const suppliersRef = useRef(suppliers);
  const accountsRef = useRef(accounts);
  const salesRef = useRef(sales);
  const cashSessionsRef = useRef(cashSessions);
  const cashLogsRef = useRef(cashLogs);
  const storeShiftsRef = useRef(storeShifts);
  const visitorLogsRef = useRef(visitorLogs);
  const catalogSyncTimerRef = useRef<number | null>(null);
  const adminSyncInFlightRef = useRef(false);

  productsRef.current = products;
  categoriesRef.current = categories;
  deliveryZoneRef.current = deliveryZone;
  offersRef.current = offers;
  suppliersRef.current = suppliers;
  accountsRef.current = accounts;
  salesRef.current = sales;
  cashSessionsRef.current = cashSessions;
  cashLogsRef.current = cashLogs;
  storeShiftsRef.current = storeShifts;
  visitorLogsRef.current = visitorLogs;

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
    return () => {
      if (catalogSyncTimerRef.current) {
        window.clearTimeout(catalogSyncTimerRef.current);
      }
    };
  }, []);

  const scheduleCatalogSync = useCallback((nextProducts?: Product[]) => {
    if (!isCurrentUserAdmin()) return;
    if (catalogSyncTimerRef.current) {
      window.clearTimeout(catalogSyncTimerRef.current);
    }
    catalogSyncTimerRef.current = window.setTimeout(() => {
      const targetProducts = nextProducts ?? productsRef.current;
      safeFire(
        saveCatalogChunks(targetProducts).then((chunkCount) =>
          saveStoreConfig(
            categoriesRef.current,
            deliveryZoneRef.current,
            chunkCount,
            targetProducts.length
          )
        )
      );
      catalogSyncTimerRef.current = null;
    }, 900);
  }, []);

  const syncStoreConfigNow = useCallback((nextCats?: string[], nextZone?: DeliveryZoneConfig) => {
    if (!isCurrentUserAdmin()) return;
    const cats = nextCats ?? categoriesRef.current;
    const zone = nextZone ?? deliveryZoneRef.current;
    const total = productsRef.current.length;
    const chunkCount = Math.ceil(total / 350);
    safeFire(saveStoreConfig(cats, zone, chunkCount, total));
  }, []);

  const runAdminHydrateAndSync = useCallback(async () => {
    if (!isCurrentUserAdmin() || adminSyncInFlightRef.current) return;
    adminSyncInFlightRef.current = true;
    try {
      const synced = await syncAdminStoreWithFirestore({
        products: productsRef.current,
        categories: categoriesRef.current,
        deliveryZone: deliveryZoneRef.current,
        offers: offersRef.current,
        suppliers: suppliersRef.current,
        accounts: accountsRef.current,
        sales: salesRef.current,
        cashSessions: cashSessionsRef.current,
        cashLogs: cashLogsRef.current,
        storeShifts: storeShiftsRef.current,
        visitorLogs: visitorLogsRef.current,
      });
      setProducts(ensureProductExpiryDates(synced.products));
      setCategories(synced.categories);
      setDeliveryZone(synced.deliveryZone);
      setOffers(synced.offers);
      setSuppliers(synced.suppliers);
      setAccounts(ensureCustomerCardFields(synced.accounts));
      setSales(synced.sales);
      setCashSessions(synced.cashSessions);
      setCashLogs(synced.cashLogs);
      setStoreShifts(synced.storeShifts);
      setVisitorLogs(synced.visitorLogs);
    } catch (error) {
      console.error('Admin Firestore sync failed:', error);
    } finally {
      adminSyncInFlightRef.current = false;
    }
  }, []);

  // Load public catalog, categories, delivery zone & offers from Firestore for all visitors
  useEffect(() => {
    let active = true;
    void fetchPublicStoreData()
      .then((pub) => {
        if (!active) return;
        if (pub.products && pub.products.length > 0) {
          setProducts(ensureProductExpiryDates(pub.products));
        }
        if (pub.categories && pub.categories.length > 0) {
          setCategories(pub.categories);
        }
        if (pub.deliveryZone) {
          setDeliveryZone(pub.deliveryZone);
        }
        if (pub.offers && pub.offers.length > 0) {
          setOffers(pub.offers);
        }
      })
      .catch((err) => {
        console.warn('Public Firestore load skipped:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Listen to Firebase Auth state for Super Admin Google login
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (
        fbUser &&
        fbUser.emailVerified &&
        (fbUser.email ?? '').toLowerCase() === SUPER_ADMIN_EMAIL
      ) {
        const adminAuthUser: AuthUser = {
          username: 'admin',
          name: fbUser.displayName?.trim() || 'এডমিন',
          role: 'super_admin',
        };
        setUser(adminAuthUser);
        void saveAdminRecord(fbUser.uid, adminAuthUser.name)
          .then(() => runAdminHydrateAndSync())
          .catch((err) => console.error('Admin init failed:', err));
      } else if (fbUser) {
        // Any non-authorized Google account is rejected immediately
        void signOut(auth);
        setUser((prev) => (prev?.role === 'super_admin' ? null : prev));
      } else {
        setUser((prev) => (prev?.role === 'super_admin' ? null : prev));
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [runAdminHydrateAndSync]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.auth) {
        const next = readStorage<AuthUser | null>(STORAGE_KEYS.auth, null);
        if (next?.role === 'super_admin' && !isCurrentUserAdmin()) return;
        setUser(next);
      }
      if (e.key === STORAGE_KEYS.accounts) {
        setAccounts(
          ensureCustomerCardFields(
            readStorage<AccountRecord[]>(STORAGE_KEYS.accounts, INITIAL_ACCOUNTS).filter(
              (a) => a.role !== 'super_admin'
            )
          )
        );
      }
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
      if (isCurrentUserAdmin()) {
        safeFire(saveCashLogDoc(entry));
      }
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
        const updated: CashSession = { ...active, drawerOpen: action === 'open' };
        setCashSessions((prev) => prev.map((s) => (s.id === active.id ? updated : s)));
        if (isCurrentUserAdmin()) {
          safeFire(saveCashSessionDoc(updated));
        }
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
      if (isCurrentUserAdmin()) {
        safeFire(saveCashSessionDoc(next));
      }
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
      const updatedSession: CashSession = {
        ...active,
        status: 'closed',
        drawerOpen: false,
        closedAt,
        expectedCash: stats.expectedCash,
        countedCash: safeCounted,
        totalSales: stats.totalSales,
        cashSales: stats.cashSales,
      };
      setCashSessions((prev) => prev.map((s) => (s.id === active.id ? updatedSession : s)));
      if (isCurrentUserAdmin()) {
        safeFire(saveCashSessionDoc(updatedSession));
      }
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
    const current = cashLogsRef.current;
    setCashLogs((prev) => prev.map((l) => (l.readByAdmin ? l : { ...l, readByAdmin: true })));
    if (isCurrentUserAdmin()) {
      safeFire(markAllCashLogsReadBatch(current));
    }
  }, []);

  // Cashiers & customers continue using username/phone + password; Super Admin uses Google only
  const login = useCallback(
    (identifier: string, password: string): AuthUser | null => {
      const cleanId = identifier.trim().toLowerCase();
      const normPhone = normalizePhone(identifier);
      const matched = accounts.find((a) => {
        if (a.role === 'super_admin') return false;
        if (a.password !== password) return false;
        if (a.username.toLowerCase() === cleanId) return true;
        if (normPhone && normPhone.length >= 6 && normalizePhone(a.phone) === normPhone) {
          return true;
        }
        return false;
      });
      if (!matched) return null;
      if (auth.currentUser) {
        void signOut(auth);
      }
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

  const loginWithGoogle = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    user?: AuthUser;
  }> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const email = (fbUser.email ?? '').toLowerCase();
      if (!fbUser.emailVerified || email !== SUPER_ADMIN_EMAIL) {
        await signOut(auth);
        return {
          ok: false,
          error: `শুধুমাত্র ${SUPER_ADMIN_EMAIL} দিয়ে সুপার এডমিন লগইন করা যাবে`,
        };
      }
      const adminAuthUser: AuthUser = {
        username: 'admin',
        name: fbUser.displayName?.trim() || 'এডমিন',
        role: 'super_admin',
      };
      setUser(adminAuthUser);
      await saveAdminRecord(fbUser.uid, adminAuthUser.name);
      await runAdminHydrateAndSync();
      return { ok: true, user: adminAuthUser };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'লগইন বাতিল করা হয়েছে' };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          ok: false,
          error: 'এই ডোমেইনটি Firebase Auth-এ অনুমোদিত নয়',
        };
      }
      return {
        ok: false,
        error: 'গুগল লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন',
      };
    }
  }, [runAdminHydrateAndSync]);

  const logout = useCallback(() => {
    setUser(null);
    if (auth.currentUser) {
      void signOut(auth);
    }
  }, []);

  const addAccount = useCallback(
    (input: AccountRecord): { ok: boolean; error?: string } => {
      const uname = input.username.trim().toLowerCase();
      const cleanPhone = input.phone?.trim() || undefined;
      const normPhone = normalizePhone(cleanPhone);
      if (!uname) return { ok: false, error: 'ইউজারনেম দিন' };
      if (!/^[a-z0-9._-]+$/.test(uname)) {
        return {
          ok: false,
          error: 'ইউজারনেমে শুধু ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, ডট বা আন্ডারস্কোর ব্যবহার করুন',
        };
      }
      if (input.role === 'super_admin') {
        return { ok: false, error: 'সুপার এডমিন অ্যাকাউন্ট শুধুমাত্র গুগল লগইনের জন্য সংরক্ষিত' };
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
      const nextRecord: AccountRecord = {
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
      };
      setAccounts((prev) => [nextRecord, ...prev]);
      if (isCurrentUserAdmin()) {
        safeFire(saveAccountDoc(nextRecord));
      }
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

      let updatedRecord: AccountRecord | null = null;
      if (target) {
        const nextName = (patch.name ?? target.name).trim() || nextUname;
        const mergedHistory =
          newHistoryEntries.length > 0
            ? [...newHistoryEntries, ...(target.changeHistory ?? [])].slice(0, 50)
            : target.changeHistory ?? [];
        updatedRecord = {
          ...target,
          ...patch,
          username: nextUname,
          name: nextName,
          phone: patch.phone !== undefined ? nextPhone : target.phone,
          whatsapp:
            patch.whatsapp !== undefined ? patch.whatsapp?.trim() || undefined : target.whatsapp,
          email: patch.email !== undefined ? patch.email?.trim() || undefined : target.email,
          location:
            patch.location !== undefined ? patch.location?.trim() || undefined : target.location,
          points:
            patch.points !== undefined
              ? Math.max(0, Math.floor(patch.points))
              : target.points,
          memberNumber:
            target.role === 'customer'
              ? patch.memberNumber || target.memberNumber || generateMemberNumber(nextUname)
              : target.memberNumber,
          validThru:
            target.role === 'customer'
              ? patch.validThru || target.validThru || computeValidThru(2)
              : target.validThru,
          changeHistory: mergedHistory,
        };
      }

      if (updatedRecord) {
        const finalRec = updatedRecord;
        setAccounts((prev) =>
          prev.map((a) =>
            a.username.toLowerCase() === originalUsername.toLowerCase() ? finalRec : a
          )
        );
        if (isCurrentUserAdmin()) {
          if (originalUsername.toLowerCase() !== nextUname) {
            safeFire(deleteAccountDoc(originalUsername));
          }
          safeFire(saveAccountDoc(finalRec));
        }
      }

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
    const clean = username.trim().toLowerCase();
    setAccounts((prev) =>
      prev.filter((a) => !(a.username.toLowerCase() === clean && a.role !== 'super_admin'))
    );
    if (isCurrentUserAdmin()) {
      safeFire(deleteAccountDoc(clean));
    }
  }, []);

  const addCategory = useCallback(
    (rawName: string): boolean => {
      const name = rawName.trim();
      if (!name || categories.includes(name)) return false;
      const next = [...categories, name];
      setCategories(next);
      syncStoreConfigNow(next, undefined);
      return true;
    },
    [categories, syncStoreConfigNow]
  );

  const deleteCategory = useCallback(
    (name: string) => {
      const next = categoriesRef.current.filter((c) => c !== name);
      setCategories(next);
      syncStoreConfigNow(next, undefined);
    },
    [syncStoreConfigNow]
  );

  const addProduct = useCallback(
    (input: Omit<Product, 'id' | 'createdAt'>) => {
      const nextProduct: Product = {
        ...input,
        id: createId('prd'),
        createdAt: new Date().toISOString(),
      };
      const nextProducts = [nextProduct, ...productsRef.current];
      setProducts(nextProducts);
      const trimmedCat = input.category.trim();
      if (trimmedCat && !categoriesRef.current.includes(trimmedCat)) {
        const nextCats = [...categoriesRef.current, trimmedCat];
        setCategories(nextCats);
        categoriesRef.current = nextCats;
      }
      scheduleCatalogSync(nextProducts);
    },
    [scheduleCatalogSync]
  );

  const updateProduct = useCallback(
    (id: string, input: Omit<Product, 'id' | 'createdAt'>) => {
      const nextProducts = productsRef.current.map((p) => (p.id === id ? { ...p, ...input } : p));
      setProducts(nextProducts);
      const trimmedCat = input.category.trim();
      if (trimmedCat && !categoriesRef.current.includes(trimmedCat)) {
        const nextCats = [...categoriesRef.current, trimmedCat];
        setCategories(nextCats);
        categoriesRef.current = nextCats;
      }
      scheduleCatalogSync(nextProducts);
    },
    [scheduleCatalogSync]
  );

  const adjustStock = useCallback(
    (id: string, nextStock: number) => {
      const safe = Math.max(0, Math.floor(nextStock));
      const nextProducts = productsRef.current.map((p) => (p.id === id ? { ...p, stock: safe } : p));
      setProducts(nextProducts);
      scheduleCatalogSync(nextProducts);
    },
    [scheduleCatalogSync]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const nextProducts = productsRef.current.filter((p) => p.id !== id);
      setProducts(nextProducts);
      scheduleCatalogSync(nextProducts);
    },
    [scheduleCatalogSync]
  );

  const addOffer = useCallback((input: Omit<Offer, 'id' | 'createdAt'>) => {
    const next: Offer = {
      ...input,
      id: createId('ofr'),
      createdAt: new Date().toISOString(),
    };
    setOffers((prev) => [next, ...prev]);
    if (isCurrentUserAdmin()) {
      safeFire(saveOfferDoc(next));
    }
  }, []);

  const updateOffer = useCallback((id: string, input: Omit<Offer, 'id' | 'createdAt'>) => {
    const existing = offersRef.current.find((o) => o.id === id);
    if (!existing) return;
    const updated: Offer = { ...existing, ...input };
    setOffers((prev) => prev.map((o) => (o.id === id ? updated : o)));
    if (isCurrentUserAdmin()) {
      safeFire(saveOfferDoc(updated));
    }
  }, []);

  const toggleOfferActive = useCallback((id: string) => {
    const existing = offersRef.current.find((o) => o.id === id);
    if (!existing) return;
    const updated: Offer = { ...existing, active: !existing.active };
    setOffers((prev) => prev.map((o) => (o.id === id ? updated : o)));
    if (isCurrentUserAdmin()) {
      safeFire(saveOfferDoc(updated));
    }
  }, []);

  const deleteOffer = useCallback((id: string) => {
    setOffers((prev) => prev.filter((o) => o.id !== id));
    if (isCurrentUserAdmin()) {
      safeFire(deleteOfferDoc(id));
    }
  }, []);

  const addSupplier = useCallback((input: Omit<Supplier, 'id' | 'createdAt'>) => {
    const next: Supplier = {
      ...input,
      id: createId('sup'),
      createdAt: new Date().toISOString(),
    };
    setSuppliers((prev) => [next, ...prev]);
    if (isCurrentUserAdmin()) {
      safeFire(saveSupplierDoc(next));
    }
  }, []);

  const updateSupplier = useCallback((id: string, input: Omit<Supplier, 'id' | 'createdAt'>) => {
    const existing = suppliersRef.current.find((s) => s.id === id);
    if (!existing) return;
    const updated: Supplier = { ...existing, ...input };
    setSuppliers((prev) => prev.map((s) => (s.id === id ? updated : s)));
    if (isCurrentUserAdmin()) {
      safeFire(saveSupplierDoc(updated));
    }
  }, []);

  const deleteSupplier = useCallback((id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    if (isCurrentUserAdmin()) {
      safeFire(deleteSupplierDoc(id));
    }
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
      const nextProducts = productsRef.current.map((prod) => {
        const sold = input.items.find((i) => i.productId === prod.id);
        return sold ? { ...prod, stock: Math.max(0, prod.stock - sold.quantity) } : prod;
      });
      setProducts(nextProducts);

      if (isCurrentUserAdmin()) {
        safeFire(saveSaleDoc(sale));
        scheduleCatalogSync(nextProducts);
      }

      if (member) {
        const updatedMember: AccountRecord = {
          ...member,
          points: Math.max(0, member.points - pointsRedeemed + pointsEarned),
        };
        setAccounts((prev) =>
          prev.map((a) => (a.username === member.username ? updatedMember : a))
        );
        if (isCurrentUserAdmin()) {
          safeFire(saveAccountDoc(updatedMember));
        }
      }

      return sale;
    },
    [accounts, sales.length, scheduleCatalogSync, user?.name, user?.username]
  );

  const refundPosSale = useCallback(
    (saleId: string, reason?: string): boolean => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.refunded) return false;

      const updatedSale: PosSale = {
        ...target,
        refunded: true,
        refundedAt: new Date().toISOString(),
        refundReason: reason?.trim() || undefined,
      };
      setSales((prev) => prev.map((s) => (s.id === saleId ? updatedSale : s)));

      const nextProducts = productsRef.current.map((prod) => {
        const returned = target.items.find((i) => i.productId === prod.id);
        return returned ? { ...prod, stock: prod.stock + returned.quantity } : prod;
      });
      setProducts(nextProducts);

      if (isCurrentUserAdmin()) {
        safeFire(saveSaleDoc(updatedSale));
        scheduleCatalogSync(nextProducts);
      }

      if (target.memberUsername) {
        const member = accountsRef.current.find((a) => a.username === target.memberUsername);
        if (member) {
          const earned = target.pointsEarned ?? 0;
          const redeemed = target.pointsRedeemed ?? 0;
          const updatedMember: AccountRecord = {
            ...member,
            points: Math.max(0, member.points - earned + redeemed),
          };
          setAccounts((prev) =>
            prev.map((a) => (a.username === member.username ? updatedMember : a))
          );
          if (isCurrentUserAdmin()) {
            safeFire(saveAccountDoc(updatedMember));
          }
        }
      }
      return true;
    },
    [sales, scheduleCatalogSync]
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
      if (isCurrentUserAdmin()) {
        safeFire(saveStoreShiftDoc(shift));
      }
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
      if (isCurrentUserAdmin()) {
        safeFire(saveStoreShiftDoc(updated));
      }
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
    // Public Firestore rule is append-only create; only push finalized records (not pending)
    if (next.locationStatus !== 'pending') {
      safeFire(createPublicVisitorLog(next));
    }
    return next;
  }, []);

  const updateVisitorLog = useCallback((id: string, patch: Partial<Omit<VisitorLog, 'id'>>) => {
    setVisitorLogs((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }, []);

  const clearVisitorLogs = useCallback(() => {
    setVisitorLogs([]);
    if (isCurrentUserAdmin()) {
      safeFire(clearAllVisitorLogsDocs());
    }
  }, []);

  const updateDeliveryZone = useCallback(
    (next: DeliveryZoneConfig) => {
      const cleaned: DeliveryZoneConfig = {
        areaLabel: next.areaLabel.trim() || 'ঢাকা',
        centerLat: Number.isFinite(next.centerLat) ? next.centerLat : DEFAULT_DELIVERY_ZONE.centerLat,
        centerLng: Number.isFinite(next.centerLng) ? next.centerLng : DEFAULT_DELIVERY_ZONE.centerLng,
        radiusKm: Math.max(0.5, Math.min(500, Number.isFinite(next.radiusKm) ? next.radiusKm : 15)),
      };
      setDeliveryZone(cleaned);
      syncStoreConfigNow(undefined, cleaned);
    },
    [syncStoreConfigNow]
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        authReady,
        login,
        loginWithGoogle,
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
