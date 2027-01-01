export type UserRole = 'super_admin' | 'cashier' | 'customer';

export interface AuthUser {
  username: string;
  name: string;
  role: UserRole;
}

export type AccountChangeField =
  | 'name'
  | 'avatar'
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'location';

export interface AccountChangeEntry {
  id: string;
  field: AccountChangeField;
  oldValue?: string;
  newValue?: string;
  changedAt: string;
  changedBy: string;
}

export interface AccountRecord {
  username: string;
  password: string;
  name: string;
  role: UserRole;
  points: number;
  phone?: string;
  whatsapp?: string;
  email?: string;
  location?: string;
  lastLat?: number;
  lastLng?: number;
  locationUpdatedAt?: string;
  avatar?: string;
  memberNumber?: string;
  validThru?: string;
  changeHistory?: AccountChangeEntry[];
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
  expiryDate?: string;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  name: string;
  unit: string;
  price: number;
  quantity: number;
  total: number;
}

export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'card';
export type DiscountType = 'amount' | 'percent';

export interface PosSale {
  id: string;
  invoiceNo: string;
  cashierUsername: string;
  cashierName?: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  discountType: DiscountType;
  discountInputValue: number;
  memberUsername?: string;
  memberName?: string;
  memberPhone?: string;
  memberPointsAfter?: number;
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

export type OfferTheme = 'crimson' | 'amber' | 'dark';

export interface Offer {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  highlightText: string;
  theme: OfferTheme;
  images: string[];
  active: boolean;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  company: string;
  phone: string;
  address?: string;
  productsNote?: string;
  dueAmount: number;
  createdAt: string;
}

export type CashEventType =
  | 'drawer_open'
  | 'drawer_close'
  | 'counter_open'
  | 'counter_close';

export interface CashSession {
  id: string;
  cashierUsername: string;
  cashierName: string;
  floatCash: number;
  status: 'open' | 'closed';
  drawerOpen: boolean;
  openedAt: string;
  closedAt?: string;
  expectedCash?: number;
  countedCash?: number;
  totalSales?: number;
  cashSales?: number;
}

export interface CashEventLog {
  id: string;
  type: CashEventType;
  cashierUsername: string;
  cashierName: string;
  sessionId: string;
  amount?: number;
  expectedCash?: number;
  countedCash?: number;
  totalSales?: number;
  note?: string;
  createdAt: string;
  adminEmail: string;
  readByAdmin?: boolean;
}

export interface StoreShift {
  id: string;
  dateKey: string; // YYYY-MM-DD local date (1 open & 1 close per calendar day)
  status: 'open' | 'closed';
  openedAt: string;
  openedBy: string;
  closedAt?: string;
  closedBy?: string;
  totalSales?: number;
  cashSales?: number;
  otherSales?: number;
  billCount?: number;
  refundCount?: number;
  refundAmount?: number;
  counterSessionsCount?: number;
  topProductName?: string;
  topProductQty?: number;
  note?: string;
}

export interface DeliveryZoneConfig {
  areaLabel: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}

export interface VisitorLog {
  id: string;
  visitedAt: string;
  lat?: number;
  lng?: number;
  areaName?: string;
  inDeliveryArea?: boolean;
  distanceKm?: number;
  locationStatus: 'tracked' | 'denied' | 'unsupported' | 'pending';
  customerUsername?: string;
  customerName?: string;
  phone?: string;
  browser: string;
  device: string;
  os: string;
  networkType?: string;
  downlinkMbps?: number;
  screenSize: string;
  language: string;
}



