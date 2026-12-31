import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AuthUser,
  DiscountType,
  MemberAccount,
  OnlineOrder,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PosSale,
  Product,
  UserRole,
} from '../types';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/catalog';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  FIREBASE_CONSOLE_AUTH_URL,
  getSecondaryAuth,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeUsername,
  usernameToEmail,
} from '../firebase';

export const POINTS_PER_TAKA_REDEEM = 1000;

export interface ActionResult {
  ok: boolean;
  error?: string;
  warning?: string;
  code?: string;
}

export interface LoginResult {
  user: AuthUser | null;
  error?: string;
  code?: string;
}

interface StoreContextValue {
  user: AuthUser | null;
  authReady: boolean;
  catalogSeeded: boolean;
  isUsingFallbackCatalog: boolean;
  seedDefaultCatalog: () => Promise<ActionResult>;

  login: (username: string, password: string) => Promise<LoginResult>;
  loginWithGoogle: () => Promise<LoginResult>;
  logout: () => Promise<void>;
  updateUserProfile: (input: { name?: string; avatar?: string }) => Promise<ActionResult>;

  members: MemberAccount[];
  avatars: Record<string, string>;
  addMember: (input: {
    name: string;
    username: string;
    password: string;
    phone?: string;
    role?: UserRole;
    avatar?: string;
  }) => Promise<ActionResult>;
  updateMember: (
    accountId: string,
    input: { name?: string; phone?: string; role?: UserRole; avatar?: string }
  ) => Promise<ActionResult>;
  updateMemberRole: (accountId: string, role: UserRole) => Promise<ActionResult>;
  deleteMember: (accountId: string) => Promise<ActionResult>;

  products: Product[];
  addProduct: (input: Omit<Product, 'id' | 'createdAt'>) => Promise<void>;
  updateProduct: (id: string, input: Omit<Product, 'id' | 'createdAt'>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  categories: string[];
  addCategory: (name: string) => Promise<boolean>;
  deleteCategory: (name: string) => Promise<void>;

  orders: OnlineOrder[];
  createOnlineOrder: (input: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    items: OrderItem[];
  }) => Promise<OnlineOrder>;
  updateOrderStatus: (id: string, status: OrderStatus) => Promise<void>;

  sales: PosSale[];
  createPosSale: (input: {
    items: OrderItem[];
    discount: number;
    discountType?: DiscountType;
    discountInputValue?: number;
    memberUsername?: string;
    pointsRedeemed?: number;
    paid: number;
    paymentMethod: PaymentMethod;
  }) => Promise<PosSale>;
  refundPosSale: (saleId: string, reason?: string) => Promise<boolean>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function isBootstrappedAdmin(fbUser: FirebaseUser | null): boolean {
  return Boolean(
    fbUser?.email &&
      fbUser.emailVerified &&
      fbUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

function formatAuthErrorBn(err: unknown): { code: string; message: string } {
  const code =
    typeof err === 'object' && err && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { code, message: 'ইউজারনেম বা পাসওয়ার্ড ভুল' };
    case 'auth/invalid-email':
      return { code, message: 'সঠিক ইউজারনেম বা ইমেইল দিন' };
    case 'auth/too-many-requests':
      return { code, message: 'অনেকবার চেষ্টা করা হয়েছে, কিছুক্ষণ পর চেষ্টা করুন' };
    case 'auth/email-already-in-use':
      return { code, message: 'এই ইউজারনেম বা ইমেইল ইতিমধ্যে ব্যবহৃত হয়েছে' };
    case 'auth/weak-password':
      return { code, message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে' };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: `ইউজারনেম/পাসওয়ার্ড লগইন চালু করতে Firebase Console থেকে Email/Password চালু করুন (${FIREBASE_CONSOLE_AUTH_URL})`,
      };
    case 'auth/popup-closed-by-user':
      return { code, message: 'লগইন বাতিল করা হয়েছে' };
    case 'auth/popup-blocked':
      return { code, message: 'ব্রাউজার পপআপ ব্লক করেছে, অনুগ্রহ করে পপআপ অনুমতি দিন' };
    default:
      return { code, message: 'লগইন করা যায়নি, আবার চেষ্টা করুন' };
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [members, setMembers] = useState<MemberAccount[]>([]);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<string[]>(INITIAL_CATEGORIES);
  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [isUsingFallbackCatalog, setIsUsingFallbackCatalog] = useState(true);
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [sales, setSales] = useState<PosSale[]>([]);

  const categoryIdMapRef = useRef<Record<string, string>>({});
  const firebaseUserRef = useRef<FirebaseUser | null>(null);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const catSnap = await getDocs(query(collection(db, 'categories'), limit(100)));
      const prodSnap = await getDocs(query(collection(db, 'products'), limit(250)));

      if (!catSnap.empty) {
        const rows = catSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            order: Number(data.order ?? 0),
          };
        });
        rows.sort((a, b) => a.order - b.order);
        const map: Record<string, string> = {};
        for (const r of rows) {
          if (r.name) map[r.name] = r.id;
        }
        categoryIdMapRef.current = map;
        setCategories(rows.map((r) => r.name).filter(Boolean));
      } else {
        categoryIdMapRef.current = {};
        setCategories(INITIAL_CATEGORIES);
      }

      if (!prodSnap.empty) {
        const loaded: Product[] = prodSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            brand: typeof data.brand === 'string' && data.brand ? data.brand : undefined,
            category: String(data.category ?? ''),
            price: Number(data.price ?? 0),
            unit: String(data.unit ?? 'পিস'),
            stock: Number(data.stock ?? 0),
            code: String(data.code ?? ''),
            image: typeof data.image === 'string' && data.image ? data.image : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        });
        loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setProducts(loaded);
        setIsUsingFallbackCatalog(false);
        setCatalogSeeded(true);
      } else {
        setProducts(INITIAL_PRODUCTS);
        setIsUsingFallbackCatalog(true);
      }
    } catch (err) {
      // Keep storefront viewable with local fallback catalog if offline
      console.error('Catalog load error:', err);
    }
  }, []);

  const ensureAndLoadAccountData = useCallback(async (fbUser: FirebaseUser): Promise<AuthUser> => {
    const uid = fbUser.uid;
    const isAdminEmail = isBootstrappedAdmin(fbUser);
    const email = fbUser.email ?? `${uid}@shopnoshop.app`;
    const defaultUsername =
      sanitizeUsername(fbUser.email?.split('@')[0] ?? '') || uid.slice(0, 12);
    const defaultName = fbUser.displayName?.trim() || defaultUsername;

    let accountData: Record<string, unknown> | null = null;
    try {
      const accSnap = await getDoc(doc(db, 'accounts', uid));
      if (accSnap.exists()) {
        accountData = accSnap.data() as Record<string, unknown>;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `accounts/${uid}`);
    }

    if (!accountData) {
      const initialRole: UserRole = isAdminEmail ? 'super_admin' : 'customer';
      const newDoc: Record<string, unknown> = {
        username: defaultUsername,
        email,
        name: defaultName,
        role: initialRole,
        points: 0,
        authUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'accounts', uid), newDoc);
        accountData = {
          username: defaultUsername,
          email,
          name: defaultName,
          role: initialRole,
          points: 0,
          authUid: uid,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `accounts/${uid}`);
      }
    }

    const role: UserRole = isAdminEmail
      ? 'super_admin'
      : (accountData?.role as UserRole) || 'customer';
    const username = String(accountData?.username ?? defaultUsername);
    const name = String(accountData?.name ?? defaultName);

    // Load current user's avatar
    let userAvatar = fbUser.photoURL ?? undefined;
    try {
      const avSnap = await getDoc(doc(db, 'avatars', uid));
      if (avSnap.exists()) {
        const dataUrl = String(avSnap.data().dataUrl ?? '');
        if (dataUrl) userAvatar = dataUrl;
      }
    } catch {
      // Avatar optional
    }

    const authUser: AuthUser = {
      uid,
      username,
      email: String(accountData?.email ?? email),
      name,
      role,
      avatar: userAvatar,
    };

    // Role-scoped data loading
    const nextAvatars: Record<string, string> = {};
    if (userAvatar) nextAvatars[username] = userAvatar;

    if (role === 'super_admin') {
      try {
        const [accListSnap, secretSnap, avListSnap, ordersSnap, salesSnap, metaSnap] =
          await Promise.all([
            getDocs(query(collection(db, 'accounts'), limit(200))),
            getDocs(query(collection(db, 'accountSecrets'), limit(200))),
            getDocs(query(collection(db, 'avatars'), limit(200))),
            getDocs(query(collection(db, 'orders'), limit(100))),
            getDocs(query(collection(db, 'sales'), limit(100))),
            getDoc(doc(db, 'meta', 'seed')),
          ]);

        const secretMap: Record<string, string> = {};
        for (const d of secretSnap.docs) {
          secretMap[d.id] = String(d.data().password ?? '');
        }

        const avById: Record<string, string> = {};
        for (const d of avListSnap.docs) {
          const url = String(d.data().dataUrl ?? '');
          if (url) avById[d.id] = url;
        }

        const loadedMembers: MemberAccount[] = accListSnap.docs.map((d) => {
          const data = d.data();
          const uname = String(data.username ?? d.id);
          if (avById[d.id]) nextAvatars[uname] = avById[d.id];
          return {
            id: d.id,
            username: uname,
            email: String(data.email ?? ''),
            password: secretMap[d.id] ?? '',
            name: String(data.name ?? uname),
            role: (data.role as UserRole) || 'customer',
            points: Number(data.points ?? 0),
            phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
            authUid: typeof data.authUid === 'string' ? data.authUid : undefined,
          };
        });
        setMembers(loadedMembers);
        setAvatars(nextAvatars);

        const loadedOrders: OnlineOrder[] = ordersSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            orderNo: String(data.orderNo ?? ''),
            customerUid: String(data.customerUid ?? ''),
            customerName: String(data.customerName ?? ''),
            customerPhone: String(data.customerPhone ?? ''),
            customerAddress: String(data.customerAddress ?? ''),
            items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
            subtotal: Number(data.subtotal ?? 0),
            total: Number(data.total ?? 0),
            status: (data.status as OrderStatus) || 'pending',
            createdAt: toIsoString(data.createdAt),
          };
        });
        loadedOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setOrders(loadedOrders);

        const loadedSales: PosSale[] = salesSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            invoiceNo: String(data.invoiceNo ?? ''),
            cashierUid: String(data.cashierUid ?? ''),
            cashierUsername: String(data.cashierUsername ?? ''),
            items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
            subtotal: Number(data.subtotal ?? 0),
            discount: Number(data.discount ?? 0),
            discountType: (data.discountType as DiscountType) || 'amount',
            discountInputValue: Number(data.discountInputValue ?? 0),
            memberId: typeof data.memberId === 'string' ? data.memberId : undefined,
            memberUid: typeof data.memberUid === 'string' ? data.memberUid : undefined,
            memberUsername:
              typeof data.memberUsername === 'string' ? data.memberUsername : undefined,
            memberName: typeof data.memberName === 'string' ? data.memberName : undefined,
            pointsEarned:
              typeof data.pointsEarned === 'number' ? data.pointsEarned : undefined,
            pointsRedeemed:
              typeof data.pointsRedeemed === 'number' ? data.pointsRedeemed : undefined,
            pointsDiscount:
              typeof data.pointsDiscount === 'number' ? data.pointsDiscount : undefined,
            total: Number(data.total ?? 0),
            paid: Number(data.paid ?? 0),
            change: Number(data.change ?? 0),
            paymentMethod: (data.paymentMethod as PaymentMethod) || 'cash',
            refunded: Boolean(data.refunded),
            refundedAt: data.refundedAt ? toIsoString(data.refundedAt) : undefined,
            refundReason:
              typeof data.refundReason === 'string' ? data.refundReason : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        });
        loadedSales.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setSales(loadedSales);

        if (metaSnap.exists() && metaSnap.data().catalogSeeded) {
          setCatalogSeeded(true);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'admin-dashboard');
      }
    } else if (role === 'cashier') {
      try {
        const [custSnap, salesSnap, ordersSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'accounts'),
              where('role', '==', 'customer'),
              limit(200)
            )
          ),
          getDocs(query(collection(db, 'sales'), limit(100))),
          getDocs(query(collection(db, 'orders'), limit(100))),
        ]);
        setMembers(
          custSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              username: String(data.username ?? d.id),
              email: String(data.email ?? ''),
              password: '',
              name: String(data.name ?? ''),
              role: 'customer' as UserRole,
              points: Number(data.points ?? 0),
              phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
              authUid: typeof data.authUid === 'string' ? data.authUid : undefined,
            };
          })
        );
        setAvatars(nextAvatars);

        const loadedSales: PosSale[] = salesSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            invoiceNo: String(data.invoiceNo ?? ''),
            cashierUid: String(data.cashierUid ?? ''),
            cashierUsername: String(data.cashierUsername ?? ''),
            items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
            subtotal: Number(data.subtotal ?? 0),
            discount: Number(data.discount ?? 0),
            discountType: (data.discountType as DiscountType) || 'amount',
            discountInputValue: Number(data.discountInputValue ?? 0),
            memberId: typeof data.memberId === 'string' ? data.memberId : undefined,
            memberUid: typeof data.memberUid === 'string' ? data.memberUid : undefined,
            memberUsername:
              typeof data.memberUsername === 'string' ? data.memberUsername : undefined,
            memberName: typeof data.memberName === 'string' ? data.memberName : undefined,
            pointsEarned:
              typeof data.pointsEarned === 'number' ? data.pointsEarned : undefined,
            pointsRedeemed:
              typeof data.pointsRedeemed === 'number' ? data.pointsRedeemed : undefined,
            pointsDiscount:
              typeof data.pointsDiscount === 'number' ? data.pointsDiscount : undefined,
            total: Number(data.total ?? 0),
            paid: Number(data.paid ?? 0),
            change: Number(data.change ?? 0),
            paymentMethod: (data.paymentMethod as PaymentMethod) || 'cash',
            refunded: Boolean(data.refunded),
            refundedAt: data.refundedAt ? toIsoString(data.refundedAt) : undefined,
            refundReason:
              typeof data.refundReason === 'string' ? data.refundReason : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        });
        loadedSales.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setSales(loadedSales);

        const loadedOrders: OnlineOrder[] = ordersSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            orderNo: String(data.orderNo ?? ''),
            customerUid: String(data.customerUid ?? ''),
            customerName: String(data.customerName ?? ''),
            customerPhone: String(data.customerPhone ?? ''),
            customerAddress: String(data.customerAddress ?? ''),
            items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
            subtotal: Number(data.subtotal ?? 0),
            total: Number(data.total ?? 0),
            status: (data.status as OrderStatus) || 'pending',
            createdAt: toIsoString(data.createdAt),
          };
        });
        loadedOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setOrders(loadedOrders);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'cashier-pos');
      }
    } else {
      // Customer: own profile + own sales history only
      setMembers([
        {
          id: uid,
          username,
          email: String(accountData?.email ?? email),
          password: '',
          name,
          role: 'customer',
          points: Number(accountData?.points ?? 0),
          phone:
            typeof accountData?.phone === 'string' && accountData.phone
              ? accountData.phone
              : undefined,
          authUid: uid,
        },
      ]);
      setAvatars(nextAvatars);
      try {
        const mySalesSnap = await getDocs(
          query(collection(db, 'sales'), where('memberUid', '==', uid), limit(50))
        );
        const loadedSales: PosSale[] = mySalesSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            invoiceNo: String(data.invoiceNo ?? ''),
            cashierUid: String(data.cashierUid ?? ''),
            cashierUsername: String(data.cashierUsername ?? ''),
            items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
            subtotal: Number(data.subtotal ?? 0),
            discount: Number(data.discount ?? 0),
            discountType: (data.discountType as DiscountType) || 'amount',
            discountInputValue: Number(data.discountInputValue ?? 0),
            memberId: typeof data.memberId === 'string' ? data.memberId : undefined,
            memberUid: typeof data.memberUid === 'string' ? data.memberUid : undefined,
            memberUsername:
              typeof data.memberUsername === 'string' ? data.memberUsername : undefined,
            memberName: typeof data.memberName === 'string' ? data.memberName : undefined,
            pointsEarned:
              typeof data.pointsEarned === 'number' ? data.pointsEarned : undefined,
            pointsRedeemed:
              typeof data.pointsRedeemed === 'number' ? data.pointsRedeemed : undefined,
            pointsDiscount:
              typeof data.pointsDiscount === 'number' ? data.pointsDiscount : undefined,
            total: Number(data.total ?? 0),
            paid: Number(data.paid ?? 0),
            change: Number(data.change ?? 0),
            paymentMethod: (data.paymentMethod as PaymentMethod) || 'cash',
            refunded: Boolean(data.refunded),
            refundedAt: data.refundedAt ? toIsoString(data.refundedAt) : undefined,
            refundReason:
              typeof data.refundReason === 'string' ? data.refundReason : undefined,
            createdAt: toIsoString(data.createdAt),
          };
        });
        loadedSales.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setSales(loadedSales);
      } catch (err) {
        console.error('Customer sales load error:', err);
        setSales([]);
      }
      setOrders([]);
    }

    return authUser;
  }, []);

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      firebaseUserRef.current = fbUser;
      if (!fbUser) {
        setUser(null);
        setMembers([]);
        setAvatars({});
        setOrders([]);
        setSales([]);
        setAuthReady(true);
        return;
      }
      try {
        const authUser = await ensureAndLoadAccountData(fbUser);
        setUser(authUser);
      } catch (err) {
        console.error('Auth hydration error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [ensureAndLoadAccountData]);

  const login = useCallback(
    async (username: string, password: string): Promise<LoginResult> => {
      try {
        const email = usernameToEmail(username);
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const authUser = await ensureAndLoadAccountData(cred.user);
        setUser(authUser);
        return { user: authUser };
      } catch (err) {
        const { code, message } = formatAuthErrorBn(err);
        return { user: null, code, error: message };
      }
    },
    [ensureAndLoadAccountData]
  );

  const loginWithGoogle = useCallback(async (): Promise<LoginResult> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const authUser = await ensureAndLoadAccountData(cred.user);
      setUser(authUser);
      return { user: authUser };
    } catch (err) {
      const { code, message } = formatAuthErrorBn(err);
      return { user: null, code, error: message };
    }
  }, [ensureAndLoadAccountData]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setMembers([]);
    setAvatars({});
    setOrders([]);
    setSales([]);
  }, []);

  const updateUserProfile = useCallback(
    async (input: { name?: string; avatar?: string }): Promise<ActionResult> => {
      if (!user) return { ok: false, error: 'লগইন করুন' };
      try {
        if (input.name !== undefined) {
          const nextName = input.name.trim() || user.username;
          await updateDoc(doc(db, 'accounts', user.uid), {
            name: nextName,
            updatedAt: serverTimestamp(),
          });
          setUser((prev) => (prev ? { ...prev, name: nextName } : prev));
          setMembers((prev) =>
            prev.map((m) => (m.id === user.uid ? { ...m, name: nextName } : m))
          );
        }

        if (input.avatar !== undefined) {
          if (input.avatar) {
            await setDoc(doc(db, 'avatars', user.uid), {
              dataUrl: input.avatar,
              updatedAt: serverTimestamp(),
            });
            setAvatars((prev) => ({ ...prev, [user.username]: input.avatar! }));
            setUser((prev) => (prev ? { ...prev, avatar: input.avatar } : prev));
          } else {
            await deleteDoc(doc(db, 'avatars', user.uid));
            setAvatars((prev) => {
              const copy = { ...prev };
              delete copy[user.username];
              return copy;
            });
            setUser((prev) => (prev ? { ...prev, avatar: undefined } : prev));
          }
        }
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `accounts/${user.uid}`);
      }
    },
    [user]
  );

  const seedDefaultCatalog = useCallback(async (): Promise<ActionResult> => {
    if (!user || user.role !== 'super_admin') {
      return { ok: false, error: 'শুধুমাত্র সুপার এডমিন এটি করতে পারবেন' };
    }
    try {
      const metaSnap = await getDoc(doc(db, 'meta', 'seed'));
      if (metaSnap.exists() && metaSnap.data().catalogSeeded) {
        setCatalogSeeded(true);
        return { ok: true };
      }

      const batch = writeBatch(db);
      const nextCatMap: Record<string, string> = {};
      INITIAL_CATEGORIES.forEach((catName, idx) => {
        const catId = `cat-${idx + 1}`;
        nextCatMap[catName] = catId;
        batch.set(doc(db, 'categories', catId), {
          name: catName,
          order: idx,
          createdAt: serverTimestamp(),
        });
      });

      INITIAL_PRODUCTS.forEach((prod, idx) => {
        const prodId = sanitizeUsername(prod.id) || `prd-${idx + 1}`;
        const payload: Record<string, unknown> = {
          name: prod.name,
          category: prod.category,
          price: prod.price,
          unit: prod.unit,
          stock: prod.stock,
          code: prod.code,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (prod.brand) payload.brand = prod.brand;
        if (prod.image) payload.image = prod.image;
        batch.set(doc(db, 'products', prodId), payload);
      });

      batch.set(doc(db, 'meta', 'seed'), {
        catalogSeeded: true,
        seededAt: serverTimestamp(),
      });

      await batch.commit();
      categoryIdMapRef.current = nextCatMap;
      setCatalogSeeded(true);
      setIsUsingFallbackCatalog(false);
      await loadPublicCatalog();
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'meta/seed');
    }
  }, [user, loadPublicCatalog]);

  const addMember = useCallback(
    async (input: {
      name: string;
      username: string;
      password: string;
      phone?: string;
      role?: UserRole;
      avatar?: string;
    }): Promise<ActionResult> => {
      const name = input.name.trim();
      const rawIdentifier = input.username.trim();
      const isEmailInput = rawIdentifier.includes('@');
      const username = sanitizeUsername(
        isEmailInput ? rawIdentifier.split('@')[0] ?? '' : rawIdentifier
      );
      const email = isEmailInput
        ? rawIdentifier.toLowerCase()
        : usernameToEmail(username);
      const password = input.password;
      const role: UserRole = input.role ?? 'customer';
      const phone = input.phone?.trim() || undefined;
      const avatar = input.avatar?.trim() || undefined;

      if (!name || !rawIdentifier || !password) {
        return { ok: false, error: 'সকল তথ্য পূরণ করুন' };
      }
      if (!username) {
        return { ok: false, error: 'ইংরেজি অক্ষর বা সংখ্যা দিয়ে ইউজারনেম লিখুন' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে' };
      }
      if (
        members.some(
          (m) =>
            m.username.toLowerCase() === username.toLowerCase() ||
            m.email.toLowerCase() === email.toLowerCase()
        )
      ) {
        return { ok: false, error: 'এই ইউজারনেম বা ইমেইল ইতিমধ্যে আছে' };
      }

      let newDocId = createId('acc');
      let authUid: string | undefined;
      let warning: string | undefined;

      // Create Firebase Auth user via secondary app so Super Admin remains signed in
      try {
        const secAuth = getSecondaryAuth();
        const cred = await createUserWithEmailAndPassword(secAuth, email, password);
        newDocId = cred.user.uid;
        authUid = cred.user.uid;
        await signOut(secAuth);
      } catch (err) {
        const { code, message } = formatAuthErrorBn(err);
        if (code === 'auth/operation-not-allowed') {
          warning = message;
        } else {
          return { ok: false, code, error: message };
        }
      }

      try {
        const accountPayload: Record<string, unknown> = {
          username,
          email,
          name,
          role,
          points: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (phone) accountPayload.phone = phone;
        if (authUid) accountPayload.authUid = authUid;

        const batch = writeBatch(db);
        batch.set(doc(db, 'accounts', newDocId), accountPayload);
        batch.set(doc(db, 'accountSecrets', newDocId), {
          username,
          password,
          updatedAt: serverTimestamp(),
        });
        if (avatar) {
          batch.set(doc(db, 'avatars', newDocId), {
            dataUrl: avatar,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();

        setMembers((prev) => [
          ...prev,
          {
            id: newDocId,
            username,
            email,
            password,
            name,
            role,
            points: 0,
            phone,
            authUid,
          },
        ]);
        if (avatar) {
          setAvatars((prev) => ({ ...prev, [username]: avatar }));
        }
        return { ok: true, warning };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `accounts/${newDocId}`);
      }
    },
    [members]
  );

  const updateMember = useCallback(
    async (
      accountId: string,
      input: { name?: string; phone?: string; role?: UserRole; avatar?: string }
    ): Promise<ActionResult> => {
      const target = members.find((m) => m.id === accountId);
      if (!target) return { ok: false, error: 'ব্যবহারকারী পাওয়া যায়নি' };

      try {
        const patch: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (input.name !== undefined && input.name.trim()) patch.name = input.name.trim();
        if (input.phone !== undefined) patch.phone = input.phone.trim();
        if (input.role !== undefined) patch.role = input.role;

        if (Object.keys(patch).length > 1) {
          await updateDoc(doc(db, 'accounts', accountId), patch);
        }

        if (input.avatar !== undefined) {
          if (input.avatar) {
            await setDoc(doc(db, 'avatars', accountId), {
              dataUrl: input.avatar,
              updatedAt: serverTimestamp(),
            });
            setAvatars((prev) => ({ ...prev, [target.username]: input.avatar! }));
          } else {
            await deleteDoc(doc(db, 'avatars', accountId));
            setAvatars((prev) => {
              const copy = { ...prev };
              delete copy[target.username];
              return copy;
            });
          }
        }

        setMembers((prev) =>
          prev.map((m) =>
            m.id === accountId
              ? {
                  ...m,
                  name: input.name !== undefined && input.name.trim() ? input.name.trim() : m.name,
                  phone: input.phone !== undefined ? input.phone.trim() || undefined : m.phone,
                  role: input.role ?? m.role,
                }
              : m
          )
        );
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `accounts/${accountId}`);
      }
    },
    [members]
  );

  const updateMemberRole = useCallback(
    async (accountId: string, role: UserRole): Promise<ActionResult> => {
      return updateMember(accountId, { role });
    },
    [updateMember]
  );

  const deleteMember = useCallback(async (accountId: string): Promise<ActionResult> => {
    try {
      const target = members.find((m) => m.id === accountId);
      const batch = writeBatch(db);
      batch.delete(doc(db, 'accounts', accountId));
      batch.delete(doc(db, 'accountSecrets', accountId));
      batch.delete(doc(db, 'avatars', accountId));
      await batch.commit();
      setMembers((prev) => prev.filter((m) => m.id !== accountId));
      if (target) {
        setAvatars((prev) => {
          const copy = { ...prev };
          delete copy[target.username];
          return copy;
        });
      }
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `accounts/${accountId}`);
    }
  }, [members]);

  const addCategory = useCallback(
    async (rawName: string): Promise<boolean> => {
      const name = rawName.trim();
      if (!name || categories.includes(name)) return false;
      const catId = createId('cat');
      try {
        await setDoc(doc(db, 'categories', catId), {
          name,
          order: categories.length,
          createdAt: serverTimestamp(),
        });
        categoryIdMapRef.current[name] = catId;
        setCategories((prev) => [...prev, name]);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `categories/${catId}`);
      }
    },
    [categories]
  );

  const deleteCategory = useCallback(async (name: string) => {
    const catId = categoryIdMapRef.current[name];
    if (!catId) {
      setCategories((prev) => prev.filter((c) => c !== name));
      return;
    }
    try {
      await deleteDoc(doc(db, 'categories', catId));
      delete categoryIdMapRef.current[name];
      setCategories((prev) => prev.filter((c) => c !== name));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    }
  }, []);

  const addProduct = useCallback(
    async (input: Omit<Product, 'id' | 'createdAt'>) => {
      const id = createId('prd');
      const payload: Record<string, unknown> = {
        name: input.name.trim(),
        category: input.category.trim(),
        price: input.price,
        unit: input.unit.trim() || 'পিস',
        stock: Math.max(0, Math.floor(input.stock)),
        code: input.code.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.brand?.trim()) payload.brand = input.brand.trim();
      if (input.image?.trim()) payload.image = input.image.trim();

      try {
        await setDoc(doc(db, 'products', id), payload);
        const created: Product = {
          ...input,
          id,
          createdAt: new Date().toISOString(),
        };
        setProducts((prev) => [created, ...prev]);
        setIsUsingFallbackCatalog(false);
        if (input.category.trim() && !categories.includes(input.category.trim())) {
          await addCategory(input.category.trim());
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
      }
    },
    [categories, addCategory]
  );

  const updateProduct = useCallback(
    async (id: string, input: Omit<Product, 'id' | 'createdAt'>) => {
      const payload: Record<string, unknown> = {
        name: input.name.trim(),
        category: input.category.trim(),
        price: input.price,
        unit: input.unit.trim() || 'পিস',
        stock: Math.max(0, Math.floor(input.stock)),
        code: input.code.trim(),
        updatedAt: serverTimestamp(),
      };
      if (input.brand?.trim()) payload.brand = input.brand.trim();
      if (input.image?.trim()) payload.image = input.image.trim();

      try {
        await updateDoc(doc(db, 'products', id), payload);
        setProducts((prev) =>
          prev.map((item) => (item.id === id ? { ...item, ...input } : item))
        );
        if (input.category.trim() && !categories.includes(input.category.trim())) {
          await addCategory(input.category.trim());
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `products/${id}`);
      }
    },
    [categories, addCategory]
  );

  const deleteProduct = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      setProducts((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  }, []);

  const createOnlineOrder = useCallback(
    async (input: {
      customerName: string;
      customerPhone: string;
      customerAddress: string;
      items: OrderItem[];
    }): Promise<OnlineOrder> => {
      const id = createId('ord');
      const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
      const orderNo = String(1001 + orders.length);
      const customerUid = user?.uid ?? '';
      try {
        await setDoc(doc(db, 'orders', id), {
          orderNo,
          customerUid,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          customerAddress: input.customerAddress.trim(),
          items: input.items,
          subtotal,
          total: subtotal,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const order: OnlineOrder = {
          id,
          orderNo,
          customerUid,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          customerAddress: input.customerAddress.trim(),
          items: input.items,
          subtotal,
          total: subtotal,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        setOrders((prev) => [order, ...prev]);
        return order;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
      }
    },
    [orders.length, user?.uid]
  );

  const updateOrderStatus = useCallback(async (id: string, status: OrderStatus) => {
    try {
      await updateDoc(doc(db, 'orders', id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((order) => (order.id === id ? { ...order, status } : order))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${id}`);
    }
  }, []);

  const createPosSale = useCallback(
    async (input: {
      items: OrderItem[];
      discount: number;
      discountType?: DiscountType;
      discountInputValue?: number;
      memberUsername?: string;
      pointsRedeemed?: number;
      paid: number;
      paymentMethod: PaymentMethod;
    }): Promise<PosSale> => {
      const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
      const discount = Math.max(0, Math.min(subtotal, input.discount));
      const afterDiscount = Math.max(0, subtotal - discount);

      const member = input.memberUsername
        ? members.find((m) => m.username === input.memberUsername)
        : undefined;

      let pointsRedeemed = 0;
      let pointsDiscount = 0;
      if (member && input.pointsRedeemed && input.pointsRedeemed > 0) {
        const maxRedeemByBalance =
          Math.floor(member.points / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM;
        const maxRedeemByTotal =
          Math.floor(afterDiscount) * POINTS_PER_TAKA_REDEEM;
        const requested =
          Math.floor(input.pointsRedeemed / POINTS_PER_TAKA_REDEEM) *
          POINTS_PER_TAKA_REDEEM;
        pointsRedeemed = Math.max(
          0,
          Math.min(requested, maxRedeemByBalance, maxRedeemByTotal)
        );
        pointsDiscount = pointsRedeemed / POINTS_PER_TAKA_REDEEM;
      }

      const total = Math.max(0, afterDiscount - pointsDiscount);
      const paid = Math.max(0, input.paid);
      const change = Math.max(0, paid - total);
      const pointsEarned = member ? Math.floor(total) : 0;

      const id = createId('inv');
      const invoiceNo = String(2001 + sales.length);
      const cashierUid = user?.uid ?? '';
      const cashierUsername = user?.username ?? '';

      const salePayload: Record<string, unknown> = {
        invoiceNo,
        cashierUid,
        cashierUsername,
        items: input.items,
        subtotal,
        discount,
        discountType: input.discountType ?? 'amount',
        discountInputValue: input.discountInputValue ?? discount,
        total,
        paid,
        change,
        paymentMethod: input.paymentMethod,
        refunded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (member) {
        salePayload.memberId = member.id;
        if (member.authUid) salePayload.memberUid = member.authUid;
        salePayload.memberUsername = member.username;
        salePayload.memberName = member.name;
        salePayload.pointsEarned = pointsEarned;
        if (pointsRedeemed > 0) {
          salePayload.pointsRedeemed = pointsRedeemed;
          salePayload.pointsDiscount = pointsDiscount;
        }
      }

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'sales', id), salePayload);

        if (!isUsingFallbackCatalog) {
          for (const item of input.items) {
            const p = products.find((prod) => prod.id === item.productId);
            if (p) {
              batch.update(doc(db, 'products', p.id), {
                stock: Math.max(0, p.stock - item.quantity),
                updatedAt: serverTimestamp(),
              });
            }
          }
        }

        if (member) {
          const nextPts = Math.max(0, member.points - pointsRedeemed + pointsEarned);
          batch.update(doc(db, 'accounts', member.id), {
            points: nextPts,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();

        const sale: PosSale = {
          id,
          invoiceNo,
          cashierUid,
          cashierUsername,
          items: input.items,
          subtotal,
          discount,
          discountType: input.discountType ?? 'amount',
          discountInputValue: input.discountInputValue ?? discount,
          memberId: member?.id,
          memberUid: member?.authUid,
          memberUsername: member?.username,
          memberName: member?.name,
          pointsEarned: member ? pointsEarned : undefined,
          pointsRedeemed: pointsRedeemed > 0 ? pointsRedeemed : undefined,
          pointsDiscount: pointsDiscount > 0 ? pointsDiscount : undefined,
          total,
          paid,
          change,
          paymentMethod: input.paymentMethod,
          refunded: false,
          createdAt: new Date().toISOString(),
        };

        setSales((prev) => [sale, ...prev]);
        setProducts((prev) =>
          prev.map((product) => {
            const bought = input.items.find((i) => i.productId === product.id);
            if (!bought) return product;
            return { ...product, stock: Math.max(0, product.stock - bought.quantity) };
          })
        );
        if (member) {
          setMembers((prev) =>
            prev.map((m) =>
              m.id === member.id
                ? { ...m, points: Math.max(0, m.points - pointsRedeemed + pointsEarned) }
                : m
            )
          );
        }
        return sale;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `sales/${id}`);
      }
    },
    [sales.length, user, members, products, isUsingFallbackCatalog]
  );

  const refundPosSale = useCallback(
    async (saleId: string, reason?: string): Promise<boolean> => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.refunded) return false;

      try {
        const batch = writeBatch(db);
        const updatePayload: Record<string, unknown> = {
          refunded: true,
          refundedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (reason?.trim()) updatePayload.refundReason = reason.trim();
        batch.update(doc(db, 'sales', saleId), updatePayload);

        if (!isUsingFallbackCatalog) {
          for (const item of target.items) {
            const p = products.find((prod) => prod.id === item.productId);
            if (p) {
              batch.update(doc(db, 'products', p.id), {
                stock: p.stock + item.quantity,
                updatedAt: serverTimestamp(),
              });
            }
          }
        }

        const member = target.memberId
          ? members.find((m) => m.id === target.memberId)
          : members.find((m) => m.username === target.memberUsername);
        if (member) {
          const earned = target.pointsEarned ?? 0;
          const redeemed = target.pointsRedeemed ?? 0;
          batch.update(doc(db, 'accounts', member.id), {
            points: Math.max(0, member.points - earned + redeemed),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();

        setSales((prev) =>
          prev.map((sale) =>
            sale.id === saleId
              ? {
                  ...sale,
                  refunded: true,
                  refundedAt: new Date().toISOString(),
                  refundReason: reason?.trim() || undefined,
                }
              : sale
          )
        );
        setProducts((prev) =>
          prev.map((product) => {
            const returned = target.items.find((i) => i.productId === product.id);
            if (!returned) return product;
            return { ...product, stock: product.stock + returned.quantity };
          })
        );
        if (member) {
          const earned = target.pointsEarned ?? 0;
          const redeemed = target.pointsRedeemed ?? 0;
          setMembers((prev) =>
            prev.map((m) =>
              m.id === member.id
                ? { ...m, points: Math.max(0, m.points - earned + redeemed) }
                : m
            )
          );
        }
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `sales/${saleId}`);
      }
    },
    [sales, products, members, isUsingFallbackCatalog]
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        authReady,
        catalogSeeded,
        isUsingFallbackCatalog,
        seedDefaultCatalog,
        login,
        loginWithGoogle,
        logout,
        updateUserProfile,
        members,
        avatars,
        addMember,
        updateMember,
        updateMemberRole,
        deleteMember,
        products,
        addProduct,
        updateProduct,
        deleteProduct,
        categories,
        addCategory,
        deleteCategory,
        orders,
        createOnlineOrder,
        updateOrderStatus,
        sales,
        createPosSale,
        refundPosSale,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
