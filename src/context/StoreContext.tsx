import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AccountRecord,
  AuthUser,
  DiscountType,
  Offer,
  PaymentMethod,
  PosSale,
  Product,
  SaleItem,
  Supplier,
} from '../types';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/catalog';
import { INITIAL_OFFERS } from '../data/offers';
import { INITIAL_SUPPLIERS } from '../data/suppliers';

export const POINTS_PER_TAKA_REDEEM = 1000;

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
  seeded: 'shopno_v4_catalog_seeded',
  offers: 'shopno_v4_offers',
  offersSeeded: 'shopno_v4_offers_seeded',
  suppliers: 'shopno_v4_suppliers',
  suppliersSeeded: 'shopno_v4_suppliers_seeded',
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

interface StoreContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => AuthUser | null;
  logout: () => void;

  accounts: AccountRecord[];
  addAccount: (input: AccountRecord) => { ok: boolean; error?: string };
  updateAccount: (originalUsername: string, patch: Partial<Omit<AccountRecord, 'username'>> & { username?: string }) => { ok: boolean; error?: string };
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
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStorage<AuthUser | null>(STORAGE_KEYS.auth, null)
  );
  const [accounts, setAccounts] = useState<AccountRecord[]>(() => {
    const stored = readStorage<AccountRecord[]>(STORAGE_KEYS.accounts, []);
    if (stored.length > 0) return stored;
    writeStorage(STORAGE_KEYS.accounts, INITIAL_ACCOUNTS);
    return INITIAL_ACCOUNTS;
  });
  const [products, setProducts] = useState<Product[]>(() => {
    const seeded = readStorage<boolean>(STORAGE_KEYS.seeded, false);
    if (!seeded) {
      writeStorage(STORAGE_KEYS.seeded, true);
      writeStorage(STORAGE_KEYS.categories, INITIAL_CATEGORIES);
      writeStorage(STORAGE_KEYS.products, INITIAL_PRODUCTS);
      return INITIAL_PRODUCTS;
    }
    return readStorage<Product[]>(STORAGE_KEYS.products, []);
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

  useEffect(() => writeStorage(STORAGE_KEYS.auth, user), [user]);
  useEffect(() => writeStorage(STORAGE_KEYS.accounts, accounts), [accounts]);
  useEffect(() => writeStorage(STORAGE_KEYS.products, products), [products]);
  useEffect(() => writeStorage(STORAGE_KEYS.categories, categories), [categories]);
  useEffect(() => writeStorage(STORAGE_KEYS.offers, offers), [offers]);
  useEffect(() => writeStorage(STORAGE_KEYS.suppliers, suppliers), [suppliers]);
  useEffect(() => writeStorage(STORAGE_KEYS.sales, sales), [sales]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.auth) setUser(readStorage(STORAGE_KEYS.auth, null));
      if (e.key === STORAGE_KEYS.accounts)
        setAccounts(readStorage(STORAGE_KEYS.accounts, INITIAL_ACCOUNTS));
      if (e.key === STORAGE_KEYS.products) setProducts(readStorage(STORAGE_KEYS.products, []));
      if (e.key === STORAGE_KEYS.categories)
        setCategories(readStorage(STORAGE_KEYS.categories, INITIAL_CATEGORIES));
      if (e.key === STORAGE_KEYS.offers) setOffers(readStorage(STORAGE_KEYS.offers, []));
      if (e.key === STORAGE_KEYS.suppliers) setSuppliers(readStorage(STORAGE_KEYS.suppliers, []));
      if (e.key === STORAGE_KEYS.sales) setSales(readStorage(STORAGE_KEYS.sales, []));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(
    (username: string, password: string): AuthUser | null => {
      const cleanUser = username.trim().toLowerCase();
      const matched = accounts.find(
        (a) => a.username.toLowerCase() === cleanUser && a.password === password
      );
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
      if (!uname) return { ok: false, error: 'ইউজারনেম দিন' };
      if (!input.password) return { ok: false, error: 'পাসওয়ার্ড দিন' };
      if (accounts.some((a) => a.username.toLowerCase() === uname)) {
        return { ok: false, error: 'এই ইউজারনেম আগেই আছে' };
      }
      setAccounts((prev) => [
        {
          ...input,
          username: uname,
          name: input.name.trim() || uname,
          phone: input.phone?.trim() || undefined,
          points: Math.max(0, Math.floor(input.points || 0)),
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
      const nextUname = (patch.username ?? originalUsername).trim().toLowerCase();
      if (!nextUname) return { ok: false, error: 'ইউজারনেম দিন' };
      if (
        nextUname !== originalUsername.toLowerCase() &&
        accounts.some((a) => a.username.toLowerCase() === nextUname)
      ) {
        return { ok: false, error: 'এই ইউজারনেম আগেই ব্যবহৃত হচ্ছে' };
      }
      setAccounts((prev) =>
        prev.map((a) =>
          a.username.toLowerCase() === originalUsername.toLowerCase()
            ? {
                ...a,
                ...patch,
                username: nextUname,
                name: (patch.name ?? a.name).trim() || nextUname,
                phone: (patch.phone ?? a.phone)?.trim() || undefined,
                points:
                  patch.points !== undefined
                    ? Math.max(0, Math.floor(patch.points))
                    : a.points,
              }
            : a
        )
      );
      return { ok: true };
    },
    [accounts]
  );

  const deleteAccount = useCallback((username: string) => {
    setAccounts((prev) =>
      prev.filter((a) => !(a.username.toLowerCase() === username.toLowerCase() && a.role !== 'super_admin'))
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

      const sale: PosSale = {
        id: createId('inv'),
        invoiceNo: String(2001 + sales.length),
        cashierUsername: user?.username ?? 'rabbi',
        items: input.items,
        subtotal,
        discount,
        discountType: input.discountType,
        discountInputValue: input.discountInputValue,
        memberUsername: member?.username,
        memberName: member?.name,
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
    [accounts, sales.length, user?.username]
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
