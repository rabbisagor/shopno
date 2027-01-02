import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, SUPER_ADMIN_EMAIL } from '../firebase';
import type {
  AccountRecord,
  CashEventLog,
  CashSession,
  DeliveryZoneConfig,
  Offer,
  PosSale,
  Product,
  StoreShift,
  Supplier,
  VisitorLog,
} from '../types';

const CATALOG_CHUNK_SIZE = 350;
const BATCH_WRITE_LIMIT = 400;

export function isCurrentUserAdmin(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  return user.emailVerified === true && (user.email ?? '').toLowerCase() === SUPER_ADMIN_EMAIL;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function clipStr(value: string | undefined, maxLen: number): string | undefined {
  if (value === undefined) return undefined;
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function finiteOrUndefined(n: number | undefined): number | undefined {
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

function sanitizeDeliveryZone(zone: DeliveryZoneConfig): DeliveryZoneConfig {
  return {
    areaLabel: clipStr(zone.areaLabel.trim() || 'ঢাকা', 120)!,
    centerLat: Number.isFinite(zone.centerLat) ? zone.centerLat : 23.8103,
    centerLng: Number.isFinite(zone.centerLng) ? zone.centerLng : 90.4125,
    radiusKm: Math.max(0.5, Math.min(500, Number.isFinite(zone.radiusKm) ? zone.radiusKm : 15)),
  };
}

function sanitizeOffer(offer: Offer): Offer {
  return stripUndefinedDeep({
    id: clipStr(offer.id, 128)!,
    badge: clipStr(offer.badge ?? '', 80) ?? '',
    title: clipStr(offer.title.trim() || 'অফার', 160)!,
    subtitle: clipStr(offer.subtitle ?? '', 240) ?? '',
    highlightText: clipStr(offer.highlightText ?? '', 80) ?? '',
    theme: offer.theme === 'amber' || offer.theme === 'dark' ? offer.theme : 'crimson',
    images: (offer.images ?? []).slice(0, 10),
    active: Boolean(offer.active),
    createdAt: clipStr(offer.createdAt || new Date().toISOString(), 64)!,
  });
}

function sanitizeSupplier(supplier: Supplier): Supplier {
  return stripUndefinedDeep({
    id: clipStr(supplier.id, 128)!,
    name: clipStr(supplier.name.trim() || 'সাপ্লায়ার', 120)!,
    company: clipStr(supplier.company ?? '', 160) ?? '',
    phone: clipStr(supplier.phone ?? '', 40) ?? '',
    address: clipStr(supplier.address, 240),
    productsNote: clipStr(supplier.productsNote, 300),
    dueAmount: Number.isFinite(supplier.dueAmount) ? supplier.dueAmount : 0,
    createdAt: clipStr(supplier.createdAt || new Date().toISOString(), 64)!,
  });
}

function sanitizeAccount(acc: AccountRecord): AccountRecord {
  const cleanUsername = acc.username.trim().toLowerCase();
  const safeAvatar =
    acc.avatar && acc.avatar.length <= 120000 ? acc.avatar : undefined;
  return stripUndefinedDeep({
    username: clipStr(cleanUsername, 64)!,
    password: acc.password ? clipStr(acc.password, 128)! : '',
    name: clipStr(acc.name.trim() || cleanUsername, 120)!,
    role: acc.role,
    points: Math.max(0, Math.floor(Number.isFinite(acc.points) ? acc.points : 0)),
    phone: clipStr(acc.phone, 40),
    whatsapp: clipStr(acc.whatsapp, 40),
    email: clipStr(acc.email, 200),
    location: clipStr(acc.location, 300),
    lastLat: finiteOrUndefined(acc.lastLat),
    lastLng: finiteOrUndefined(acc.lastLng),
    locationUpdatedAt: clipStr(acc.locationUpdatedAt, 64),
    avatar: safeAvatar,
    memberNumber: clipStr(acc.memberNumber, 40),
    validThru: clipStr(acc.validThru, 16),
    changeHistory: (acc.changeHistory ?? []).slice(0, 60),
  });
}

function sanitizeSale(sale: PosSale): PosSale {
  return stripUndefinedDeep({
    id: clipStr(sale.id, 128)!,
    invoiceNo: clipStr(sale.invoiceNo, 40)!,
    cashierUsername: clipStr(sale.cashierUsername, 64)!,
    cashierName: clipStr(sale.cashierName, 120),
    items: (sale.items ?? []).slice(0, 200),
    subtotal: Number.isFinite(sale.subtotal) ? sale.subtotal : 0,
    discount: finiteOrUndefined(sale.discount),
    discountType: sale.discountType === 'percent' ? 'percent' : 'amount',
    discountInputValue: finiteOrUndefined(sale.discountInputValue),
    memberUsername: clipStr(sale.memberUsername, 64),
    memberName: clipStr(sale.memberName, 120),
    memberPhone: clipStr(sale.memberPhone, 40),
    memberPointsAfter: finiteOrUndefined(sale.memberPointsAfter),
    pointsEarned: finiteOrUndefined(sale.pointsEarned),
    pointsRedeemed: finiteOrUndefined(sale.pointsRedeemed),
    pointsDiscount: finiteOrUndefined(sale.pointsDiscount),
    total: Number.isFinite(sale.total) ? sale.total : 0,
    paid: Number.isFinite(sale.paid) ? sale.paid : 0,
    change: finiteOrUndefined(sale.change),
    paymentMethod: sale.paymentMethod,
    refunded: sale.refunded === undefined ? undefined : Boolean(sale.refunded),
    refundedAt: clipStr(sale.refundedAt, 64),
    refundReason: clipStr(sale.refundReason, 240),
    createdAt: clipStr(sale.createdAt || new Date().toISOString(), 64)!,
  }) as PosSale;
}

function sanitizeCashSession(session: CashSession): CashSession {
  return stripUndefinedDeep({
    id: clipStr(session.id, 128)!,
    cashierUsername: clipStr(session.cashierUsername, 64)!,
    cashierName: clipStr(session.cashierName, 120),
    floatCash: Math.max(0, Number.isFinite(session.floatCash) ? session.floatCash : 0),
    status: session.status === 'closed' ? 'closed' : 'open',
    drawerOpen: Boolean(session.drawerOpen),
    openedAt: clipStr(session.openedAt || new Date().toISOString(), 64)!,
    closedAt: clipStr(session.closedAt, 64),
    expectedCash: finiteOrUndefined(session.expectedCash),
    countedCash: finiteOrUndefined(session.countedCash),
    totalSales: finiteOrUndefined(session.totalSales),
    cashSales: finiteOrUndefined(session.cashSales),
  }) as CashSession;
}

function sanitizeCashLog(entry: CashEventLog): CashEventLog {
  return stripUndefinedDeep({
    id: clipStr(entry.id, 128)!,
    type: entry.type,
    cashierUsername: clipStr(entry.cashierUsername, 64)!,
    cashierName: clipStr(entry.cashierName, 120),
    sessionId: clipStr(entry.sessionId, 128)!,
    amount: finiteOrUndefined(entry.amount),
    expectedCash: finiteOrUndefined(entry.expectedCash),
    countedCash: finiteOrUndefined(entry.countedCash),
    totalSales: finiteOrUndefined(entry.totalSales),
    note: clipStr(entry.note, 240),
    createdAt: clipStr(entry.createdAt || new Date().toISOString(), 64)!,
    adminEmail: clipStr(entry.adminEmail || SUPER_ADMIN_EMAIL, 200)!,
    readByAdmin: entry.readByAdmin === undefined ? undefined : Boolean(entry.readByAdmin),
  }) as CashEventLog;
}

function sanitizeStoreShift(shift: StoreShift): StoreShift {
  return stripUndefinedDeep({
    id: clipStr(shift.id, 128)!,
    dateKey: shift.dateKey,
    status: shift.status === 'closed' ? 'closed' : 'open',
    openedAt: clipStr(shift.openedAt || new Date().toISOString(), 64)!,
    openedBy: clipStr(shift.openedBy || 'এডমিন', 120)!,
    closedAt: clipStr(shift.closedAt, 64),
    closedBy: clipStr(shift.closedBy, 120),
    totalSales: finiteOrUndefined(shift.totalSales),
    cashSales: finiteOrUndefined(shift.cashSales),
    otherSales: finiteOrUndefined(shift.otherSales),
    billCount: finiteOrUndefined(shift.billCount),
    refundCount: finiteOrUndefined(shift.refundCount),
    refundAmount: finiteOrUndefined(shift.refundAmount),
    counterSessionsCount: finiteOrUndefined(shift.counterSessionsCount),
    topProductName: clipStr(shift.topProductName, 160),
    topProductQty: finiteOrUndefined(shift.topProductQty),
    note: clipStr(shift.note, 300),
  });
}

function sanitizeVisitorLog(entry: VisitorLog): VisitorLog {
  return stripUndefinedDeep({
    id: clipStr(entry.id, 128)!,
    visitedAt: clipStr(entry.visitedAt || new Date().toISOString(), 64)!,
    lat: finiteOrUndefined(entry.lat),
    lng: finiteOrUndefined(entry.lng),
    areaName: clipStr(entry.areaName, 200),
    inDeliveryArea: entry.inDeliveryArea === undefined ? undefined : Boolean(entry.inDeliveryArea),
    distanceKm: finiteOrUndefined(entry.distanceKm),
    locationStatus: entry.locationStatus,
    customerUsername: clipStr(entry.customerUsername, 64),
    customerName: clipStr(entry.customerName, 120),
    phone: clipStr(entry.phone, 40),
    browser: clipStr(entry.browser || 'Unknown', 80)!,
    device: clipStr(entry.device || 'Unknown', 60)!,
    os: clipStr(entry.os || 'Unknown', 80)!,
    networkType: clipStr(entry.networkType, 40),
    downlinkMbps: finiteOrUndefined(entry.downlinkMbps),
    screenSize: clipStr(entry.screenSize || '0x0', 40)!,
    language: clipStr(entry.language || 'bn', 40)!,
  });
}

export async function saveAdminRecord(uid: string, name: string): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: SUPER_ADMIN_EMAIL,
      name: clipStr(name.trim() || 'এডমিন', 120)!,
      role: 'super_admin',
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface PublicStoreSnapshot {
  hasConfig: boolean;
  categories: string[] | null;
  deliveryZone: DeliveryZoneConfig | null;
  products: Product[] | null;
  offers: Offer[] | null;
}

export async function fetchPublicStoreData(): Promise<PublicStoreSnapshot> {
  let hasConfig = false;
  let categories: string[] | null = null;
  let deliveryZone: DeliveryZoneConfig | null = null;
  let products: Product[] | null = null;
  let offers: Offer[] | null = null;

  try {
    const configSnap = await getDoc(doc(db, 'settings', 'config'));
    if (configSnap.exists()) {
      hasConfig = true;
      const data = configSnap.data() as {
        categories?: string[];
        deliveryZone?: DeliveryZoneConfig;
      };
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        categories = data.categories;
      }
      if (data.deliveryZone && typeof data.deliveryZone.areaLabel === 'string') {
        deliveryZone = sanitizeDeliveryZone(data.deliveryZone);
      }
    }
  } catch (error) {
    console.warn('Could not fetch public store config:', error);
  }

  try {
    const chunkSnap = await getDocs(
      query(collection(db, 'catalogChunks'), orderBy('index', 'asc'), limit(25))
    );
    if (!chunkSnap.empty) {
      const allItems: Product[] = [];
      chunkSnap.forEach((d) => {
        const data = d.data() as { items?: Product[] };
        if (Array.isArray(data.items)) {
          allItems.push(...data.items);
        }
      });
      if (allItems.length > 0) {
        products = allItems;
      }
    }
  } catch (error) {
    console.warn('Could not fetch public catalog chunks:', error);
  }

  try {
    const offerSnap = await getDocs(
      query(collection(db, 'offers'), orderBy('createdAt', 'desc'), limit(100))
    );
    if (!offerSnap.empty) {
      offers = offerSnap.docs.map((d) => d.data() as Offer);
    }
  } catch (error) {
    console.warn('Could not fetch public offers:', error);
  }

  return { hasConfig, categories, deliveryZone, products, offers };
}

export async function createPublicVisitorLog(entry: VisitorLog): Promise<void> {
  const cleaned = sanitizeVisitorLog(entry);
  try {
    await setDoc(doc(db, 'visitorLogs', cleaned.id), cleaned);
  } catch (error) {
    console.warn('Could not record visitor log in Firestore:', error);
  }
}

export async function saveStoreConfig(
  categories: string[],
  deliveryZone: DeliveryZoneConfig,
  chunkCount: number,
  totalProducts: number
): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const path = 'settings/config';
  try {
    await setDoc(doc(db, 'settings', 'config'), {
      categories: categories.slice(0, 80),
      deliveryZone: sanitizeDeliveryZone(deliveryZone),
      chunkCount,
      totalProducts,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCatalogChunks(products: Product[]): Promise<number> {
  if (!isCurrentUserAdmin()) return 0;
  const nowIso = new Date().toISOString();
  const totalChunks = Math.ceil(products.length / CATALOG_CHUNK_SIZE);

  try {
    for (let i = 0; i < totalChunks; i++) {
      const slice = products
        .slice(i * CATALOG_CHUNK_SIZE, (i + 1) * CATALOG_CHUNK_SIZE)
        .map((p) => stripUndefinedDeep(p));
      await setDoc(doc(db, 'catalogChunks', `chunk-${i}`), {
        index: i,
        items: slice,
        updatedAt: nowIso,
      });
    }

    const existingSnap = await getDocs(query(collection(db, 'catalogChunks'), limit(50)));
    const staleDeletes = existingSnap.docs.filter((d) => {
      const idx = (d.data() as { index?: number }).index;
      return typeof idx === 'number' && idx >= totalChunks;
    });
    for (const d of staleDeletes) {
      await deleteDoc(d.ref);
    }

    return totalChunks;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'catalogChunks');
  }
}

export async function saveOfferDoc(offer: Offer): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeOffer(offer);
  try {
    await setDoc(doc(db, 'offers', cleaned.id), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `offers/${cleaned.id}`);
  }
}

export async function deleteOfferDoc(id: string): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  try {
    await deleteDoc(doc(db, 'offers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `offers/${id}`);
  }
}

export async function saveSupplierDoc(supplier: Supplier): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeSupplier(supplier);
  try {
    await setDoc(doc(db, 'suppliers', cleaned.id), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `suppliers/${cleaned.id}`);
  }
}

export async function deleteSupplierDoc(id: string): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  try {
    await deleteDoc(doc(db, 'suppliers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suppliers/${id}`);
  }
}

export async function saveAccountDoc(account: AccountRecord): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeAccount(account);
  try {
    await setDoc(doc(db, 'accounts', cleaned.username), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `accounts/${cleaned.username}`);
  }
}

export async function deleteAccountDoc(username: string): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleanUsername = username.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'accounts', cleanUsername));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `accounts/${cleanUsername}`);
  }
}

export async function saveSaleDoc(sale: PosSale): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeSale(sale);
  try {
    await setDoc(doc(db, 'sales', cleaned.id), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `sales/${cleaned.id}`);
  }
}

export async function saveCashSessionDoc(session: CashSession): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeCashSession(session);
  try {
    await setDoc(doc(db, 'cashSessions', cleaned.id), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cashSessions/${cleaned.id}`);
  }
}

export async function saveCashLogDoc(entry: CashEventLog): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeCashLog(entry);
  try {
    await setDoc(doc(db, 'cashLogs', cleaned.id), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cashLogs/${cleaned.id}`);
  }
}

export async function saveStoreShiftDoc(shift: StoreShift): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const cleaned = sanitizeStoreShift(shift);
  try {
    await setDoc(doc(db, 'storeShifts', cleaned.id), cleaned);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `storeShifts/${cleaned.id}`);
  }
}

export async function clearAllVisitorLogsDocs(): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  try {
    const snap = await getDocs(query(collection(db, 'visitorLogs'), limit(500)));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += BATCH_WRITE_LIMIT) {
      const batch = writeBatch(db);
      for (const d of docs.slice(i, i + BATCH_WRITE_LIMIT)) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'visitorLogs');
  }
}

async function writeItemsInBatches<T>(
  collectionName: string,
  items: T[],
  getId: (item: T) => string,
  sanitize: (item: T) => T
): Promise<void> {
  if (items.length === 0) return;
  for (let i = 0; i < items.length; i += BATCH_WRITE_LIMIT) {
    const batch = writeBatch(db);
    const slice = items.slice(i, i + BATCH_WRITE_LIMIT);
    for (const item of slice) {
      const cleaned = sanitize(item);
      batch.set(doc(db, collectionName, getId(cleaned)), cleaned as Record<string, unknown>);
    }
    await batch.commit();
  }
}

export interface FullStoreData {
  products: Product[];
  categories: string[];
  deliveryZone: DeliveryZoneConfig;
  offers: Offer[];
  suppliers: Supplier[];
  accounts: AccountRecord[];
  sales: PosSale[];
  cashSessions: CashSession[];
  cashLogs: CashEventLog[];
  storeShifts: StoreShift[];
  visitorLogs: VisitorLog[];
}

function mergeByKey<T>(
  remote: T[],
  local: T[],
  getKey: (item: T) => string,
  getTimestamp?: (item: T) => string | undefined
): { merged: T[]; toUpload: T[] } {
  const map = new Map<string, T>();
  const toUpload: T[] = [];

  for (const item of remote) {
    map.set(getKey(item), item);
  }
  for (const item of local) {
    const key = getKey(item);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
      toUpload.push(item);
    } else if (getTimestamp) {
      const localTs = getTimestamp(item) ?? '';
      const remoteTs = getTimestamp(existing) ?? '';
      if (localTs > remoteTs) {
        map.set(key, item);
        toUpload.push(item);
      }
    }
  }
  return { merged: Array.from(map.values()), toUpload };
}

function sortByDateDesc<T>(items: T[], getDate: (item: T) => string): T[] {
  return [...items].sort((a, b) => (getDate(b) || '').localeCompare(getDate(a) || ''));
}

export async function syncAdminStoreWithFirestore(local: FullStoreData): Promise<FullStoreData> {
  if (!isCurrentUserAdmin()) return local;

  try {
    const [
      pub,
      suppliersSnap,
      accountsSnap,
      salesSnap,
      sessionsSnap,
      logsSnap,
      shiftsSnap,
      visitorsSnap,
    ] = await Promise.all([
      fetchPublicStoreData(),
      getDocs(query(collection(db, 'suppliers'), limit(500))),
      getDocs(query(collection(db, 'accounts'), limit(1000))),
      getDocs(query(collection(db, 'sales'), orderBy('createdAt', 'desc'), limit(2000))),
      getDocs(query(collection(db, 'cashSessions'), orderBy('openedAt', 'desc'), limit(1000))),
      getDocs(query(collection(db, 'cashLogs'), orderBy('createdAt', 'desc'), limit(1500))),
      getDocs(query(collection(db, 'storeShifts'), orderBy('dateKey', 'desc'), limit(500))),
      getDocs(query(collection(db, 'visitorLogs'), orderBy('visitedAt', 'desc'), limit(500))),
    ]);

    const remoteSuppliers = suppliersSnap.docs.map((d) => d.data() as Supplier);
    const remoteAccounts = accountsSnap.docs.map((d) => d.data() as AccountRecord);
    const remoteSales = salesSnap.docs.map((d) => d.data() as PosSale);
    const remoteSessions = sessionsSnap.docs.map((d) => d.data() as CashSession);
    const remoteLogs = logsSnap.docs.map((d) => d.data() as CashEventLog);
    const remoteShifts = shiftsSnap.docs.map((d) => d.data() as StoreShift);
    const remoteVisitors = visitorsSnap.docs.map((d) => d.data() as VisitorLog);

    const hasRemoteCatalog = Array.isArray(pub.products) && pub.products.length > 0;
    const products = hasRemoteCatalog ? pub.products! : local.products;
    const categories =
      pub.categories && pub.categories.length > 0 ? pub.categories : local.categories;
    const deliveryZone = pub.deliveryZone ?? local.deliveryZone;

    const offersResult = mergeByKey(
      pub.offers ?? [],
      local.offers,
      (o) => o.id
    );
    const suppliersResult = mergeByKey(
      remoteSuppliers,
      local.suppliers,
      (s) => s.id
    );
    // Keep non-super_admin accounts synced; strip password from legacy super_admin if present
    const cleanedLocalAccounts = local.accounts.filter((a) => a.role !== 'super_admin');
    const accountsResult = mergeByKey(
      remoteAccounts.filter((a) => a.role !== 'super_admin'),
      cleanedLocalAccounts,
      (a) => a.username.toLowerCase()
    );
    const salesResult = mergeByKey(
      remoteSales,
      local.sales,
      (s) => s.id,
      (s) => (s.refunded ? s.refundedAt ?? s.createdAt : s.createdAt)
    );
    const sessionsResult = mergeByKey(
      remoteSessions,
      local.cashSessions,
      (s) => s.id,
      (s) => s.closedAt ?? s.openedAt
    );
    const logsResult = mergeByKey(remoteLogs, local.cashLogs, (l) => l.id);
    const shiftsResult = mergeByKey(
      remoteShifts,
      local.storeShifts,
      (s) => s.id,
      (s) => s.closedAt ?? s.openedAt
    );
    const visitorsResult = mergeByKey(remoteVisitors, local.visitorLogs, (v) => v.id);

    // Seed catalog chunks & config on first admin sign-in (if Firestore is empty)
    if (!hasRemoteCatalog && products.length > 0) {
      const chunkCount = await saveCatalogChunks(products);
      await saveStoreConfig(categories, deliveryZone, chunkCount, products.length);
    } else if (!pub.hasConfig) {
      const chunkCount = Math.ceil(products.length / CATALOG_CHUNK_SIZE);
      await saveStoreConfig(categories, deliveryZone, chunkCount, products.length);
    }

    await Promise.all([
      writeItemsInBatches('offers', offersResult.toUpload, (o) => o.id, sanitizeOffer),
      writeItemsInBatches('suppliers', suppliersResult.toUpload, (s) => s.id, sanitizeSupplier),
      writeItemsInBatches('accounts', accountsResult.toUpload, (a) => a.username, sanitizeAccount),
      writeItemsInBatches('sales', salesResult.toUpload, (s) => s.id, sanitizeSale),
      writeItemsInBatches('cashSessions', sessionsResult.toUpload, (s) => s.id, sanitizeCashSession),
      writeItemsInBatches('cashLogs', logsResult.toUpload, (l) => l.id, sanitizeCashLog),
      writeItemsInBatches('storeShifts', shiftsResult.toUpload, (s) => s.id, sanitizeStoreShift),
      writeItemsInBatches('visitorLogs', visitorsResult.toUpload, (v) => v.id, sanitizeVisitorLog),
    ]);

    return {
      products,
      categories,
      deliveryZone,
      offers: sortByDateDesc(offersResult.merged, (o) => o.createdAt),
      suppliers: sortByDateDesc(suppliersResult.merged, (s) => s.createdAt),
      accounts: accountsResult.merged,
      sales: sortByDateDesc(salesResult.merged, (s) => s.createdAt),
      cashSessions: sortByDateDesc(sessionsResult.merged, (s) => s.openedAt),
      cashLogs: sortByDateDesc(logsResult.merged, (l) => l.createdAt),
      storeShifts: [...shiftsResult.merged].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
      visitorLogs: sortByDateDesc(visitorsResult.merged, (v) => v.visitedAt).slice(0, 500),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'admin_sync');
  }
}

export async function markAllCashLogsReadBatch(logs: CashEventLog[]): Promise<void> {
  if (!isCurrentUserAdmin()) return;
  const unread = logs.filter((l) => !l.readByAdmin);
  if (unread.length === 0) return;
  try {
    await writeItemsInBatches(
      'cashLogs',
      unread.map((l) => ({ ...l, readByAdmin: true })),
      (l) => l.id,
      sanitizeCashLog
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'cashLogs');
  }
}
