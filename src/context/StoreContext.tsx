import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
} from '../types';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/catalog';

export const POINTS_PER_TAKA_REDEEM = 1000;

export const INITIAL_ACCOUNTS: MemberAccount[] = [
  { username: 'admin', password: 'admin', name: 'admin', role: 'super_admin', points: 0 },
  { username: 'rabbi', password: 'rabbi', name: 'rabbi', role: 'cashier', points: 0 },
  { username: 'Mitu', password: 'Mitu', name: 'মিতু ইসলাম', role: 'customer', points: 0 },
];

// Keep exported reference for compatibility
export const SYSTEM_USERS = INITIAL_ACCOUNTS;

const STORAGE_KEYS = {
  auth: 'shwapno_auth_user',
  avatars: 'shwapno_user_avatars',
  members: 'shwapno_members_v1',
  seeded: 'shwapno_catalog_seeded_v2',
  products: 'shwapno_products',
  categories: 'shwapno_categories',
  orders: 'shwapno_orders',
  sales: 'shwapno_sales',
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
    // Ignore storage quota errors gracefully
  }
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function ensureInitialAccounts(existing: MemberAccount[]): MemberAccount[] {
  const result = [...existing];
  for (const acc of INITIAL_ACCOUNTS) {
    if (!result.some((m) => m.username === acc.username)) {
      result.push(acc);
    }
  }
  return result;
}

interface StoreContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => AuthUser | null;
  logout: () => void;
  updateUserProfile: (input: { name?: string; avatar?: string }) => void;

  members: MemberAccount[];
  avatars: Record<string, string>;
  addMember: (input: {
    name: string;
    username: string;
    password: string;
    phone?: string;
  }) => { ok: boolean; error?: string };

  products: Product[];
  addProduct: (input: Omit<Product, 'id' | 'createdAt'>) => void;
  updateProduct: (id: string, input: Omit<Product, 'id' | 'createdAt'>) => void;
  deleteProduct: (id: string) => void;

  categories: string[];
  addCategory: (name: string) => boolean;
  deleteCategory: (name: string) => void;

  orders: OnlineOrder[];
  createOnlineOrder: (input: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    items: OrderItem[];
  }) => OnlineOrder;
  updateOrderStatus: (id: string, status: OrderStatus) => void;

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
  }) => PosSale;
  refundPosSale: (saleId: string, reason?: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStorage<AuthUser | null>(STORAGE_KEYS.auth, null)
  );
  const [avatars, setAvatars] = useState<Record<string, string>>(() =>
    readStorage<Record<string, string>>(STORAGE_KEYS.avatars, {})
  );
  const [members, setMembers] = useState<MemberAccount[]>(() => {
    const stored = readStorage<MemberAccount[]>(STORAGE_KEYS.members, []);
    const merged = ensureInitialAccounts(stored);
    writeStorage(STORAGE_KEYS.members, merged);
    return merged;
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
  const [orders, setOrders] = useState<OnlineOrder[]>(() =>
    readStorage<OnlineOrder[]>(STORAGE_KEYS.orders, [])
  );
  const [sales, setSales] = useState<PosSale[]>(() =>
    readStorage<PosSale[]>(STORAGE_KEYS.sales, [])
  );

  useEffect(() => {
    writeStorage(STORAGE_KEYS.auth, user);
  }, [user]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.avatars, avatars);
  }, [avatars]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.members, members);
  }, [members]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.products, products);
  }, [products]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.categories, categories);
  }, [categories]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.orders, orders);
  }, [orders]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.sales, sales);
  }, [sales]);

  // Sync changes across browser tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.products) {
        setProducts(readStorage<Product[]>(STORAGE_KEYS.products, []));
      } else if (e.key === STORAGE_KEYS.categories) {
        setCategories(readStorage<string[]>(STORAGE_KEYS.categories, []));
      } else if (e.key === STORAGE_KEYS.orders) {
        setOrders(readStorage<OnlineOrder[]>(STORAGE_KEYS.orders, []));
      } else if (e.key === STORAGE_KEYS.sales) {
        setSales(readStorage<PosSale[]>(STORAGE_KEYS.sales, []));
      } else if (e.key === STORAGE_KEYS.auth) {
        setUser(readStorage<AuthUser | null>(STORAGE_KEYS.auth, null));
      } else if (e.key === STORAGE_KEYS.avatars) {
        setAvatars(readStorage<Record<string, string>>(STORAGE_KEYS.avatars, {}));
      } else if (e.key === STORAGE_KEYS.members) {
        const stored = readStorage<MemberAccount[]>(STORAGE_KEYS.members, []);
        setMembers(ensureInitialAccounts(stored));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(
    (username: string, password: string): AuthUser | null => {
      const trimmedUser = username.trim();
      const matched = members.find(
        (u) => u.username === trimmedUser && u.password === password
      );
      if (!matched) return null;
      const authUser: AuthUser = {
        username: matched.username,
        name: matched.name,
        role: matched.role,
        avatar: avatars[matched.username],
      };
      setUser(authUser);
      return authUser;
    },
    [members, avatars]
  );

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const updateUserProfile = useCallback(
    (input: { name?: string; avatar?: string }) => {
      setUser((prev) => {
        if (!prev) return prev;
        const nextName =
          input.name !== undefined ? input.name.trim() || prev.username : prev.name;
        const next: AuthUser = {
          ...prev,
          name: nextName,
          ...(input.avatar !== undefined ? { avatar: input.avatar || undefined } : {}),
        };
        if (input.name !== undefined) {
          setMembers((prevMembers) =>
            prevMembers.map((m) =>
              m.username === prev.username ? { ...m, name: nextName } : m
            )
          );
        }
        if (input.avatar !== undefined) {
          setAvatars((prevAvatars) => {
            const copy = { ...prevAvatars };
            if (input.avatar) {
              copy[prev.username] = input.avatar;
            } else {
              delete copy[prev.username];
            }
            return copy;
          });
        }
        return next;
      });
    },
    []
  );

  const addMember = useCallback(
    (input: { name: string; username: string; password: string; phone?: string }) => {
      const name = input.name.trim();
      const username = input.username.trim();
      const password = input.password;
      if (!name || !username || !password) {
        return { ok: false, error: 'সকল তথ্য পূরণ করুন' };
      }
      if (members.some((m) => m.username.toLowerCase() === username.toLowerCase())) {
        return { ok: false, error: 'এই ইউজারনেম ইতিমধ্যে আছে' };
      }
      const next: MemberAccount = {
        username,
        password,
        name,
        role: 'customer',
        points: 0,
        phone: input.phone?.trim() || undefined,
      };
      setMembers((prev) => [...prev, next]);
      return { ok: true };
    },
    [members]
  );

  const addCategory = useCallback(
    (rawName: string): boolean => {
      const name = rawName.trim();
      if (!name) return false;
      if (categories.includes(name)) return false;
      setCategories((prev) => [...prev, name]);
      return true;
    },
    [categories]
  );

  const deleteCategory = useCallback((name: string) => {
    setCategories((prev) => prev.filter((c) => c !== name));
  }, []);

  const addProduct = useCallback((input: Omit<Product, 'id' | 'createdAt'>) => {
    const product: Product = {
      ...input,
      id: createId('prd'),
      createdAt: new Date().toISOString(),
    };
    setProducts((prev) => [product, ...prev]);
    if (input.category.trim()) {
      setCategories((prev) =>
        prev.includes(input.category.trim()) ? prev : [...prev, input.category.trim()]
      );
    }
  }, []);

  const updateProduct = useCallback((id: string, input: Omit<Product, 'id' | 'createdAt'>) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...input } : item))
    );
    if (input.category.trim()) {
      setCategories((prev) =>
        prev.includes(input.category.trim()) ? prev : [...prev, input.category.trim()]
      );
    }
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const deductStock = useCallback((items: OrderItem[]) => {
    setProducts((prev) =>
      prev.map((product) => {
        const bought = items.find((i) => i.productId === product.id);
        if (!bought) return product;
        return { ...product, stock: Math.max(0, product.stock - bought.quantity) };
      })
    );
  }, []);

  const restoreStock = useCallback((items: OrderItem[]) => {
    setProducts((prev) =>
      prev.map((product) => {
        const returned = items.find((i) => i.productId === product.id);
        if (!returned) return product;
        return { ...product, stock: product.stock + returned.quantity };
      })
    );
  }, []);

  const createOnlineOrder = useCallback(
    (input: {
      customerName: string;
      customerPhone: string;
      customerAddress: string;
      items: OrderItem[];
    }): OnlineOrder => {
      const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
      const nextNum = 1001 + orders.length;
      const order: OnlineOrder = {
        id: createId('ord'),
        orderNo: String(nextNum),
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
      deductStock(input.items);
      return order;
    },
    [orders.length, deductStock]
  );

  const updateOrderStatus = useCallback((id: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) => (order.id === id ? { ...order, status } : order))
    );
  }, []);

  const createPosSale = useCallback(
    (input: {
      items: OrderItem[];
      discount: number;
      discountType?: DiscountType;
      discountInputValue?: number;
      memberUsername?: string;
      pointsRedeemed?: number;
      paid: number;
      paymentMethod: PaymentMethod;
    }): PosSale => {
      const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
      const discount = Math.max(0, Math.min(subtotal, input.discount));
      const afterDiscount = Math.max(0, subtotal - discount);

      const member = input.memberUsername
        ? members.find((m) => m.username === input.memberUsername)
        : undefined;

      // Points redemption: 1000 points = ৳1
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

      // Earn rule: ৳1 spent = 1 point
      const pointsEarned = member ? Math.floor(total) : 0;

      const nextNum = 2001 + sales.length;
      const sale: PosSale = {
        id: createId('inv'),
        invoiceNo: String(nextNum),
        cashierUsername: user?.username ?? 'rabbi',
        items: input.items,
        subtotal,
        discount,
        discountType: input.discountType ?? 'amount',
        discountInputValue: input.discountInputValue ?? discount,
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
      deductStock(input.items);

      if (member) {
        setMembers((prev) =>
          prev.map((m) =>
            m.username === member.username
              ? {
                  ...m,
                  points: Math.max(0, m.points - pointsRedeemed + pointsEarned),
                }
              : m
          )
        );
      }

      return sale;
    },
    [sales.length, user?.username, members, deductStock]
  );

  const refundPosSale = useCallback(
    (saleId: string, reason?: string): boolean => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.refunded) return false;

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

      restoreStock(target.items);

      if (target.memberUsername) {
        const earned = target.pointsEarned ?? 0;
        const redeemed = target.pointsRedeemed ?? 0;
        setMembers((prev) =>
          prev.map((m) =>
            m.username === target.memberUsername
              ? { ...m, points: Math.max(0, m.points - earned + redeemed) }
              : m
          )
        );
      }

      return true;
    },
    [sales, restoreStock]
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        login,
        logout,
        updateUserProfile,
        members,
        avatars,
        addMember,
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
