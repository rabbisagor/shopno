export type UserRole = 'super_admin' | 'cashier' | 'customer';

export interface AuthUser {
  uid: string;
  username: string;
  email: string;
  name: string;
  role: UserRole;
  avatar?: string;
}

export interface MemberAccount {
  id: string;
  username: string;
  email: string;
  password: string;
  name: string;
  role: UserRole;
  points: number;
  phone?: string;
  authUid?: string;
}

export interface Product {
  id: string;
  name: string;
  brand?: string;
  category: string;
  price: number;
  unit: string;
  stock: number;
  code: string;
  image?: string;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  quantity: number;
  total: number;
}

export type OrderStatus = 'pending' | 'ready' | 'completed' | 'cancelled';

export interface OnlineOrder {
  id: string;
  orderNo: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'card';
export type DiscountType = 'amount' | 'percent';

export interface PosSale {
  id: string;
  invoiceNo: string;
  cashierUid: string;
  cashierUsername: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  discountType?: DiscountType;
  discountInputValue?: number;
  memberId?: string;
  memberUid?: string;
  memberUsername?: string;
  memberName?: string;
  pointsEarned?: number;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  total: number;
  paid: number;
  change: number;
  paymentMethod: PaymentMethod;
  refunded?: boolean;
  refundedAt?: string;
  refundReason?: string;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
