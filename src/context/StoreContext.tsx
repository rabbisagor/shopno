import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  AuthUser,
  OnlineOrder,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PosSale,
  Product,
} from '../types';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/catalog';

export const SYSTEM_USERS: Array<{ username: string; password: string; name: string; role: 'super_admin' | 'cashier' }> = [
  { username: 'admin', password: 'admin', name: 'admin', role: 'super_admin' },
  { username: 'rabbi', password: 'rabbi', name: 'rabbi', role: 'cashier' },
];

const STORAGE_KEYS = {
  auth: 'shwapno_auth_user',
  avatars: 'shwapno_user_avatars',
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

interface StoreContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => AuthUser | null;
  logout: () => void;
  updateUserProfile: (input: { name?: string; avatar?: string }) => void;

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
    paid: number;
    paymentMethod: PaymentMethod;
  }) => PosSale;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStorage<AuthUser | null>(STORAGE_KEYS.auth, null)
  );
  const [avatars, setAvatars] = useState<Record<string, string>>(() =>
    readStorage<Record<string, string>>(STORAGE_KEYS.avatars, {})
  );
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
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(
    (username: string, password: string): AuthUser | null => {
      const trimmedUser = username.trim();
      const matched = SYSTEM_USERS.find(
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
    [avatars]
  );

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const updateUserProfile = useCallback(
    (input: { name?: string; avatar?: string }) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next: AuthUser = {
          ...prev,
          ...(input.name !== undefined ? { name: input.name.trim() || prev.username } : {}),
          ...(input.avatar !== undefined ? { avatar: input.avatar || undefined } : {}),
        };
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
      paid: number;
      paymentMethod: PaymentMethod;
    }): PosSale => {
      const subtotal = input.items.reduce((sum, item) => sum + item.total, 0);
      const discount = Math.max(0, Math.min(subtotal, input.discount));
      const total = Math.max(0, subtotal - discount);
      const paid = Math.max(0, input.paid);
      const change = Math.max(0, paid - total);
      const nextNum = 2001 + sales.length;
      const sale: PosSale = {
        id: createId('inv'),
        invoiceNo: String(nextNum),
        cashierUsername: user?.username ?? 'rabbi',
        items: input.items,
        subtotal,
        discount,
        total,
        paid,
        change,
        paymentMethod: input.paymentMethod,
        createdAt: new Date().toISOString(),
      };
      setSales((prev) => [sale, ...prev]);
      deductStock(input.items);
      return sale;
    },
    [sales.length, user?.username, deductStock]
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        login,
        logout,
        updateUserProfile,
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
