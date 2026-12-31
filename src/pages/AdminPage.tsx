import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingCart,
  Receipt,
  Users,
  Store,
  Calculator,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  X,
  Menu,
  Upload,
  RotateCcw,
  Eye,
  EyeOff,
  User,
} from 'lucide-react';
import { POINTS_PER_TAKA_REDEEM, useStore } from '../context/StoreContext';
import { FIREBASE_CONSOLE_AUTH_URL } from '../firebase';
import type { OnlineOrder, OrderStatus, PosSale, Product, UserRole } from '../types';
import {
  compressImageFile,
  formatBnDateTime,
  formatTaka,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getRoleLabel,
  toBnNumber,
} from '../utils/bn';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';
import { ReceiptModal } from '../components/ReceiptModal';
import { UserProfileChip } from '../components/UserProfileChip';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'sales' | 'users';
const VALID_ADMIN_TABS: AdminTab[] = ['overview', 'products', 'categories', 'orders', 'sales', 'users'];

const UNIT_OPTIONS = ['পিস', 'কেজি', 'গ্রাম', 'লিটার', 'প্যাকেট', 'ডজন', 'বোতল'];

function UserAvatar({
  src,
  alt,
  sizeClass = 'w-10 h-10',
  iconClass = 'w-5 h-5',
}: {
  src?: string;
  alt: string;
  sizeClass?: string;
  iconClass?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 shrink-0`}
      >
        <User className={iconClass} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`${sizeClass} rounded-full object-cover border border-neutral-200 shrink-0 bg-neutral-100`}
    />
  );
}

export function AdminPage() {
  const {
    user,
    authReady,
    catalogSeeded,
    isUsingFallbackCatalog,
    seedDefaultCatalog,
    logout,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    categories,
    addCategory,
    deleteCategory,
    orders,
    updateOrderStatus,
    sales,
    refundPosSale,
    members,
    avatars,
    addMember,
    updateMemberRole,
    deleteMember,
  } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') as AdminTab | null;
  const tab: AdminTab = rawTab && VALID_ADMIN_TABS.includes(rawTab) ? rawTab : 'overview';
  const setTab = (next: AdminTab) => {
    if (next === tab) return;
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: false });
  };
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Product form modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formUnit, setFormUnit] = useState('পিস');
  const [formStock, setFormStock] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formImage, setFormImage] = useState('');
  const [formError, setFormError] = useState('');

  // Category input
  const [newCategory, setNewCategory] = useState('');
  const [categoryError, setCategoryError] = useState('');

  // Filters
  const [productSearch, setProductSearch] = useState('');

  // Receipt preview
  const [receiptOrder, setReceiptOrder] = useState<OnlineOrder | null>(null);
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);

  // Refund modal
  const [refundTarget, setRefundTarget] = useState<PosSale | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Add member / signup form
  const [memberName, setMemberName] = useState('');
  const [memberUsername, setMemberUsername] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberRole, setMemberRole] = useState<UserRole>('cashier');
  const [memberAvatar, setMemberAvatar] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'all' | UserRole>('all');
  const [memberError, setMemberError] = useState('');
  const [memberWarning, setMemberWarning] = useState('');
  const [memberSuccess, setMemberSuccess] = useState('');
  const [memberBusy, setMemberBusy] = useState(false);

  // Catalog seed state
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  // Super admin user viewer state
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [previewUserUsername, setPreviewUserUsername] = useState<string | null>(null);

  const allPasswordsVisible =
    members.length > 0 && members.every((m) => Boolean(visiblePasswords[m.username]));

  const isPasswordVisible = (username: string) => Boolean(visiblePasswords[username]);

  const togglePasswordVisibility = (username: string) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [username]: !prev[username],
    }));
  };

  const toggleAllPasswords = () => {
    if (allPasswordsVisible) {
      setVisiblePasswords({});
    } else {
      const next: Record<string, boolean> = {};
      for (const m of members) next[m.username] = true;
      setVisiblePasswords(next);
    }
  };

  const previewUser = previewUserUsername
    ? members.find((m) => m.username === previewUserUsername) ?? null
    : null;

  const totalSalesAmount = useMemo(() => {
    const posTotal = sales
      .filter((s) => !s.refunded)
      .reduce((sum, s) => sum + s.total, 0);
    const completedOrdersTotal = orders
      .filter((o) => o.status === 'completed')
      .reduce((sum, o) => sum + o.total, 0);
    return posTotal + completedOrdersTotal;
  }, [sales, orders]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= 5).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredMembers = useMemo(() => {
    if (memberRoleFilter === 'all') return members;
    return members.filter((m) => m.role === memberRoleFilter);
  }, [members, memberRoleFilter]);

  const roleCounts = useMemo(
    () => ({
      all: members.length,
      super_admin: members.filter((m) => m.role === 'super_admin').length,
      cashier: members.filter((m) => m.role === 'cashier').length,
      customer: members.filter((m) => m.role === 'customer').length,
    }),
    [members]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-600 text-sm">
        লোড হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== 'super_admin') {
    return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;
  }

  const openAddProduct = () => {
    setEditingProduct(null);
    setFormName('');
    setFormBrand('');
    setFormCategory(categories[0] ?? '');
    setFormPrice('');
    setFormUnit('পিস');
    setFormStock('');
    setFormCode('');
    setFormImage('');
    setFormError('');
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setFormName(product.name);
    setFormBrand(product.brand ?? '');
    setFormCategory(product.category);
    setFormPrice(String(product.price));
    setFormUnit(product.unit);
    setFormStock(String(product.stock));
    setFormCode(product.code);
    setFormImage(product.image ?? '');
    setFormError('');
    setProductModalOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setFormImage(dataUrl);
      setFormError('');
    } catch {
      setFormError('ছবি লোড হয়নি');
    }
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const price = Number(formPrice);
    const stock = Number(formStock);
    if (!formName.trim()) {
      setFormError('পণ্যের নাম লিখুন');
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      setFormError('সঠিক মূল্য লিখুন');
      return;
    }
    if (Number.isNaN(stock) || stock < 0) {
      setFormError('সঠিক স্টক লিখুন');
      return;
    }
    const payload = {
      name: formName.trim(),
      brand: formBrand.trim() || undefined,
      category: formCategory.trim(),
      price,
      unit: formUnit.trim() || 'পিস',
      stock: Math.floor(stock),
      code: formCode.trim(),
      image: formImage.trim() || undefined,
    };
    if (editingProduct) {
      await updateProduct(editingProduct.id, payload);
    } else {
      await addProduct(payload);
    }
    setProductModalOpen(false);
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setCategoryError('');
    if (!newCategory.trim()) return;
    const ok = await addCategory(newCategory);
    if (!ok) {
      setCategoryError('এই ক্যাটাগরি ইতিমধ্যে আছে');
      return;
    }
    setNewCategory('');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'সারসংক্ষেপ', icon: LayoutDashboard },
    { id: 'products', label: 'পণ্য', icon: Package },
    { id: 'categories', label: 'ক্যাটাগরি', icon: Tags },
    { id: 'orders', label: 'অর্ডার', icon: ShoppingCart },
    { id: 'sales', label: 'বিক্রয়', icon: Receipt },
    { id: 'users', label: 'ব্যবহারকারী', icon: Users },
  ];

  const activeLabel = navItems.find((n) => n.id === tab)?.label ?? 'সারসংক্ষেপ';

  return (
    <div className="min-h-screen flex bg-neutral-50 text-neutral-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="মেনু বন্ধ করুন"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden cursor-pointer"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-neutral-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-neutral-200 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap">
            <BrandLogo size="sm" />
            <span className="font-bold text-base text-neutral-900">স্বপ্ন সুপার শপ</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="বন্ধ করুন"
            className="lg:hidden p-1.5 text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#FEF2F2] text-[#DC0015]'
                    : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-neutral-200 space-y-1">
            <Link
              to="/pos"
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 transition-colors whitespace-nowrap"
            >
              <Calculator className="w-4 h-4 shrink-0" />
              <span>পিওএস</span>
            </Link>
            <Link
              to="/"
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 transition-colors whitespace-nowrap"
            >
              <Store className="w-4 h-4 shrink-0" />
              <span>শপ দেখুন</span>
            </Link>
          </div>
        </nav>

        <div className="p-3 border-t border-neutral-200 shrink-0">
          <div className="px-3.5 py-2 mb-1">
            <div className="text-sm font-semibold text-neutral-900">{user.username}</div>
            <div className="text-xs text-neutral-500">{getRoleLabel(user.role)}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-neutral-700 hover:bg-neutral-100 hover:text-[#DC0015] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col pt-14 sm:pt-16">
        <header className="fixed top-0 inset-x-0 lg:left-64 z-20 h-14 sm:h-16 bg-white border-b border-neutral-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="মেনু"
              className="lg:hidden p-2 -ml-1 text-neutral-700 hover:bg-neutral-100 rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-neutral-900 truncate">{activeLabel}</h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {tab === 'products' && (
              <button
                type="button"
                onClick={openAddProduct}
                aria-label="নতুন পণ্য"
                className="inline-flex items-center gap-1.5 p-2 sm:px-4 sm:py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">নতুন পণ্য</span>
              </button>
            )}
            <UserProfileChip user={user} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {/* Overview */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-sm text-neutral-500">মোট পণ্য</div>
                  <div className="mt-2 text-2xl font-bold text-neutral-900 tabular-nums">
                    {toBnNumber(products.length)}
                  </div>
                </div>
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-sm text-neutral-500">মোট বিক্রি</div>
                  <div className="mt-2 text-2xl font-bold text-neutral-900 tabular-nums">
                    {formatTaka(totalSalesAmount)}
                  </div>
                </div>
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-sm text-neutral-500">মোট অর্ডার</div>
                  <div className="mt-2 text-2xl font-bold text-neutral-900 tabular-nums">
                    {toBnNumber(orders.length)}
                  </div>
                </div>
                <div className="bg-white border border-neutral-200 rounded-xl p-5">
                  <div className="text-sm text-neutral-500">কম স্টক</div>
                  <div className="mt-2 text-2xl font-bold text-neutral-900 tabular-nums">
                    {toBnNumber(lowStockCount)}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-neutral-700">
                  {products.length === 0 ? 'কোনো পণ্য নেই' : `মোট ${toBnNumber(products.length)}টি পণ্য রয়েছে`}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!catalogSeeded && isUsingFallbackCatalog && (
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={async () => {
                        setSeeding(true);
                        setSeedMessage('');
                        const res = await seedDefaultCatalog();
                        setSeeding(false);
                        setSeedMessage(
                          res.ok
                            ? 'সব পণ্য ডাটাবেসে সংরক্ষিত হয়েছে'
                            : res.error ?? 'সংরক্ষণ করা যায়নি'
                        );
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <span>{seeding ? 'সংরক্ষণ হচ্ছে...' : 'ডিফল্ট পণ্য ডাটাবেসে সেভ করুন'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMemberRole('cashier');
                      setTab('users');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>নতুন ক্যাশিয়ার / ইউজার</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('products');
                      openAddProduct();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>পণ্য যোগ করুন</span>
                  </button>
                </div>
              </div>
              {seedMessage && (
                <p className="text-sm text-green-700">{seedMessage}</p>
              )}
            </div>
          )}

          {/* Products */}
          {tab === 'products' && (
            <div className="space-y-4">
              {products.length > 0 && (
                <div className="max-w-sm">
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="পণ্য খুঁজুন..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              )}

              {products.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center space-y-4">
                  <p className="text-neutral-600">কোনো পণ্য নেই</p>
                  <button
                    type="button"
                    onClick={openAddProduct}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>পণ্য যোগ করুন</span>
                  </button>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-neutral-600">
                  কোনো পণ্য পাওয়া যায়নি
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                        <tr>
                          <th className="text-left font-medium px-4 py-3">পণ্য</th>
                          <th className="text-left font-medium px-4 py-3">ক্যাটাগরি</th>
                          <th className="text-right font-medium px-4 py-3">মূল্য</th>
                          <th className="text-right font-medium px-4 py-3">স্টক</th>
                          <th className="text-right font-medium px-4 py-3">অ্যাকশন</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredProducts.map((product) => (
                          <tr key={product.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <ProductThumb
                                  src={product.image}
                                  alt={product.name}
                                  className="w-10 h-10 rounded-lg shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-medium text-neutral-900 truncate max-w-[200px]">
                                    {product.name}
                                  </div>
                                  {product.code && (
                                    <div className="text-xs text-neutral-500 tabular-nums">
                                      {product.code}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                              {product.category || '-'}
                            </td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">
                              {formatTaka(product.price)} / {product.unit}
                            </td>
                            <td
                              className={`px-4 py-3 text-right tabular-nums whitespace-nowrap font-medium ${
                                product.stock <= 5 ? 'text-[#DC0015]' : 'text-neutral-900'
                              }`}
                            >
                              {toBnNumber(product.stock)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditProduct(product)}
                                  aria-label="সম্পাদনা"
                                  className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-md cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteProduct(product.id)}
                                  aria-label="মুছুন"
                                  className="p-2 text-neutral-500 hover:text-[#DC0015] hover:bg-red-50 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Categories */}
          {tab === 'categories' && (
            <div className="space-y-4 max-w-xl">
              <form
                onSubmit={handleAddCategory}
                className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  required
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="ক্যাটাগরির নাম"
                  className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium whitespace-nowrap cursor-pointer"
                >
                  যোগ করুন
                </button>
              </form>
              {categoryError && <p className="text-sm text-[#DC0015]">{categoryError}</p>}

              {categories.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-neutral-600">
                  কোনো ক্যাটাগরি নেই
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                  {categories.map((cat) => {
                    const count = products.filter((p) => p.category === cat).length;
                    return (
                      <div
                        key={cat}
                        className="px-4 py-3.5 flex items-center justify-between gap-4"
                      >
                        <div>
                          <span className="font-medium text-neutral-900">{cat}</span>
                          <span className="text-xs text-neutral-500 ml-2 tabular-nums">
                            ({toBnNumber(count)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteCategory(cat)}
                          aria-label="মুছুন"
                          className="p-2 text-neutral-500 hover:text-[#DC0015] hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Orders */}
          {tab === 'orders' && (
            <div>
              {orders.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-neutral-600">
                  কোনো অর্ডার নেই
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                        <tr>
                          <th className="text-left font-medium px-4 py-3">অর্ডার নং</th>
                          <th className="text-left font-medium px-4 py-3">ক্রেতা</th>
                          <th className="text-right font-medium px-4 py-3">মোট</th>
                          <th className="text-left font-medium px-4 py-3">অবস্থা</th>
                          <th className="text-right font-medium px-4 py-3">রশিদ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {orders.map((order) => (
                          <tr key={order.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="font-medium tabular-nums">
                                #{toBnNumber(order.orderNo)}
                              </div>
                              <div className="text-xs text-neutral-500 tabular-nums">
                                {formatBnDateTime(order.createdAt)}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-neutral-900">
                                {order.customerName}
                              </div>
                              <div className="text-xs text-neutral-500 tabular-nums">
                                {toBnNumber(order.customerPhone)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">
                              {formatTaka(order.total)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <select
                                value={order.status}
                                onChange={(e) =>
                                  updateOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                              >
                                <option value="pending">{getOrderStatusLabel('pending')}</option>
                                <option value="ready">{getOrderStatusLabel('ready')}</option>
                                <option value="completed">{getOrderStatusLabel('completed')}</option>
                                <option value="cancelled">{getOrderStatusLabel('cancelled')}</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(order)}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                              >
                                দেখুন
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sales */}
          {tab === 'sales' && (
            <div>
              {sales.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-neutral-600">
                  কোনো বিক্রয় তথ্য নেই
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                        <tr>
                          <th className="text-left font-medium px-4 py-3">ইনভয়েস</th>
                          <th className="text-left font-medium px-4 py-3">মেম্বার</th>
                          <th className="text-left font-medium px-4 py-3">পেমেন্ট</th>
                          <th className="text-right font-medium px-4 py-3">সর্বমোট</th>
                          <th className="text-right font-medium px-4 py-3">অ্যাকশন</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {sales.map((sale) => (
                          <tr key={sale.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="font-medium tabular-nums">
                                #{toBnNumber(sale.invoiceNo)}
                              </div>
                              <div className="text-xs text-neutral-500 tabular-nums">
                                {formatBnDateTime(sale.createdAt)}
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                              {sale.memberName ? (
                                <div>
                                  <div>{sale.memberName}</div>
                                  <div className="text-xs text-green-700 tabular-nums">
                                    +{toBnNumber(sale.pointsEarned ?? 0)} পয়েন্ট
                                  </div>
                                </div>
                              ) : (
                                <span className="text-neutral-400">-</span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                              <div>{getPaymentMethodLabel(sale.paymentMethod)}</div>
                              {sale.refunded && (
                                <div className="text-xs font-medium text-[#DC0015]">
                                  রিফান্ডকৃত
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">
                              <span className={sale.refunded ? 'line-through text-neutral-400' : ''}>
                                {formatTaka(sale.total)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setReceiptSale(sale)}
                                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                                >
                                  দেখুন
                                </button>
                                {!sale.refunded && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRefundTarget(sale);
                                      setRefundReason('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-200 text-[#DC0015] hover:bg-red-50 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>রিফান্ড</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Users & Members */}
          {tab === 'users' && (
            <div className="space-y-5 max-w-5xl">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setMemberError('');
                  setMemberWarning('');
                  setMemberSuccess('');
                  setMemberBusy(true);
                  try {
                    const res = await addMember({
                      name: memberName,
                      username: memberUsername,
                      password: memberPassword,
                      phone: memberPhone,
                      role: memberRole,
                      avatar: memberAvatar || undefined,
                    });
                    if (!res.ok) {
                      setMemberError(res.error ?? 'ত্রুটি হয়েছে');
                      return;
                    }
                    if (res.warning) {
                      setMemberWarning(res.warning);
                    } else {
                      setMemberSuccess(
                        memberRole === 'cashier'
                          ? 'নতুন ক্যাশিয়ার যোগ হয়েছে'
                          : memberRole === 'super_admin'
                            ? 'নতুন সুপার এডমিন যোগ হয়েছে'
                            : 'নতুন ইউজার যোগ হয়েছে'
                      );
                    }
                    setMemberName('');
                    setMemberUsername('');
                    setMemberPassword('');
                    setMemberPhone('');
                    setMemberAvatar('');
                  } finally {
                    setMemberBusy(false);
                  }
                }}
                className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-neutral-900">
                    {memberRole === 'cashier'
                      ? 'নতুন ক্যাশিয়ার যোগ করুন'
                      : memberRole === 'super_admin'
                        ? 'নতুন সুপার এডমিন যোগ করুন'
                        : 'নতুন ইউজার / কাস্টমার যোগ করুন'}
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
                    {(
                      [
                        { id: 'cashier', label: 'ক্যাশিয়ার' },
                        { id: 'customer', label: 'কাস্টমার' },
                        { id: 'super_admin', label: 'এডমিন' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMemberRole(opt.id)}
                        className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          memberRole === opt.id
                            ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="নাম"
                    className="px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                  <input
                    type="text"
                    required
                    value={memberUsername}
                    onChange={(e) => setMemberUsername(e.target.value)}
                    placeholder="ইউজারনেম বা ইমেইল"
                    className="px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={memberPassword}
                    onChange={(e) => setMemberPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড (৬+)"
                    className="px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                  <input
                    type="tel"
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(e.target.value)}
                    placeholder="মোবাইল (ঐচ্ছিক)"
                    className="px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                  <button
                    type="submit"
                    disabled={memberBusy}
                    className="px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {memberBusy
                      ? 'তৈরি হচ্ছে...'
                      : memberRole === 'cashier'
                        ? 'ক্যাশিয়ার যোগ করুন'
                        : 'যোগ করুন'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{memberAvatar ? 'ছবি পরিবর্তন' : 'ছবি আপলোড (ঐচ্ছিক)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await compressImageFile(file, 320, 0.72);
                          setMemberAvatar(dataUrl);
                          setMemberError('');
                        } catch {
                          setMemberError('ছবি লোড হয়নি');
                        }
                      }}
                    />
                  </label>
                  {memberAvatar && (
                    <div className="inline-flex items-center gap-2">
                      <img
                        src={memberAvatar}
                        alt="নতুন ব্যবহারকারীর ছবি"
                        className="w-8 h-8 rounded-full object-cover border border-neutral-200"
                      />
                      <button
                        type="button"
                        onClick={() => setMemberAvatar('')}
                        className="text-xs text-[#DC0015] hover:underline cursor-pointer"
                      >
                        বাদ দিন
                      </button>
                    </div>
                  )}
                </div>

                {memberError && <p className="text-xs text-[#DC0015]">{memberError}</p>}
                {memberSuccess && <p className="text-xs text-green-700">{memberSuccess}</p>}
                {memberWarning && (
                  <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 space-y-1">
                    <p>ডাটাবেসে অ্যাকাউন্ট সংরক্ষিত হয়েছে। {memberWarning}</p>
                    <a
                      href={FIREBASE_CONSOLE_AUTH_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block underline font-semibold"
                    >
                      Firebase Console এ Email/Password চালু করুন
                    </a>
                  </div>
                )}
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'all', label: `সবাই (${toBnNumber(roleCounts.all)})` },
                      { id: 'cashier', label: `ক্যাশিয়ার (${toBnNumber(roleCounts.cashier)})` },
                      { id: 'customer', label: `কাস্টমার (${toBnNumber(roleCounts.customer)})` },
                      { id: 'super_admin', label: `এডমিন (${toBnNumber(roleCounts.super_admin)})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMemberRoleFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        memberRoleFilter === f.id
                          ? 'bg-neutral-900 text-white'
                          : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={toggleAllPasswords}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer shrink-0"
                >
                  {allPasswordsVisible ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>পাসওয়ার্ড লুকান</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>সব পাসওয়ার্ড দেখুন</span>
                    </>
                  )}
                </button>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden space-y-3">
                {filteredMembers.map((u) => {
                  const avatarSrc = avatars[u.username];
                  const shown = isPasswordVisible(u.username);
                  const isSelf = u.id === user.uid;
                  return (
                    <div
                      key={u.id}
                      className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewUserUsername(u.username)}
                            aria-label={`${u.name}-এর বিস্তারিত`}
                            className="shrink-0 rounded-full cursor-pointer"
                          >
                            <UserAvatar src={avatarSrc} alt={u.name} sizeClass="w-12 h-12" iconClass="w-6 h-6" />
                          </button>
                          <div className="min-w-0">
                            <div className="font-semibold text-neutral-900 truncate">{u.name}</div>
                            <div className="text-xs text-neutral-500">{getRoleLabel(u.role)}</div>
                            {u.phone && (
                              <div className="text-xs text-neutral-500 tabular-nums">{u.phone}</div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {u.role === 'customer' && (
                            <div className="text-right tabular-nums">
                              <div className="text-sm font-semibold text-neutral-900">
                                {toBnNumber(u.points)} পয়েন্ট
                              </div>
                              <div className="text-xs text-neutral-500">
                                {formatTaka(u.points / POINTS_PER_TAKA_REDEEM)}
                              </div>
                            </div>
                          )}
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => void deleteMember(u.id)}
                              aria-label={`${u.name} মুছুন`}
                              className="p-1.5 text-neutral-400 hover:text-[#DC0015] rounded-lg hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-neutral-100 text-xs">
                        <div>
                          <div className="text-neutral-500">ইউজারনেম</div>
                          <div className="font-medium text-neutral-900 mt-0.5 break-all">
                            {u.username}
                          </div>
                        </div>
                        <div>
                          <div className="text-neutral-500">পাসওয়ার্ড</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-medium text-neutral-900 font-mono break-all">
                              {u.password ? (shown ? u.password : '••••••') : '-'}
                            </span>
                            {u.password && (
                              <button
                                type="button"
                                onClick={() => togglePasswordVisibility(u.username)}
                                aria-label={shown ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer shrink-0"
                              >
                                {shown ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {!isSelf && (
                        <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-neutral-500">ভূমিকা পরিবর্তন</span>
                          <select
                            value={u.role}
                            onChange={(e) => void updateMemberRole(u.id, e.target.value as UserRole)}
                            className="px-2.5 py-1 rounded-md border border-neutral-300 bg-white text-neutral-800"
                          >
                            <option value="customer">কাস্টমার</option>
                            <option value="cashier">ক্যাশিয়ার</option>
                            <option value="super_admin">সুপার এডমিন</option>
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                      <tr>
                        <th className="text-left font-medium px-4 py-3">ছবি</th>
                        <th className="text-left font-medium px-4 py-3">নাম</th>
                        <th className="text-left font-medium px-4 py-3">ইউজারনেম</th>
                        <th className="text-left font-medium px-4 py-3">পাসওয়ার্ড</th>
                        <th className="text-left font-medium px-4 py-3">ভূমিকা</th>
                        <th className="text-right font-medium px-4 py-3">পয়েন্ট</th>
                        <th className="text-right font-medium px-4 py-3">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredMembers.map((u) => {
                        const avatarSrc = avatars[u.username];
                        const shown = isPasswordVisible(u.username);
                        const isSelf = u.id === user.uid;
                        return (
                          <tr key={u.id} className="hover:bg-neutral-50/70">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setPreviewUserUsername(u.username)}
                                aria-label={`${u.name}-এর ছবি দেখুন`}
                                className="block rounded-full cursor-pointer"
                              >
                                <UserAvatar src={avatarSrc} alt={u.name} />
                              </button>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="font-medium text-neutral-900">{u.name}</div>
                              {u.phone && (
                                <div className="text-xs text-neutral-500 tabular-nums">
                                  {u.phone}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-neutral-700 whitespace-nowrap">
                              {u.username}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <span className="font-mono text-neutral-800">
                                  {u.password ? (shown ? u.password : '••••••') : '-'}
                                </span>
                                {u.password && (
                                  <button
                                    type="button"
                                    onClick={() => togglePasswordVisibility(u.username)}
                                    aria-label={shown ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                                    className="p-1 text-neutral-500 hover:text-neutral-900 rounded hover:bg-neutral-100 cursor-pointer"
                                  >
                                    {shown ? (
                                      <EyeOff className="w-4 h-4" />
                                    ) : (
                                      <Eye className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-neutral-600 whitespace-nowrap">
                              {isSelf ? (
                                getRoleLabel(u.role)
                              ) : (
                                <select
                                  value={u.role}
                                  onChange={(e) =>
                                    void updateMemberRole(u.id, e.target.value as UserRole)
                                  }
                                  className="px-2 py-1 text-xs rounded-md border border-neutral-300 bg-white text-neutral-800"
                                >
                                  <option value="customer">কাস্টমার</option>
                                  <option value="cashier">ক্যাশিয়ার</option>
                                  <option value="super_admin">সুপার এডমিন</option>
                                </select>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                              {u.role === 'customer' ? (
                                <div>
                                  <div className="font-semibold text-neutral-900">
                                    {toBnNumber(u.points)}
                                  </div>
                                  <div className="text-xs text-neutral-500">
                                    {formatTaka(u.points / POINTS_PER_TAKA_REDEEM)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-neutral-400">-</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => void deleteMember(u.id)}
                                  aria-label={`${u.name} মুছুন`}
                                  className="p-1.5 text-neutral-400 hover:text-[#DC0015] rounded hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add/Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg bg-white rounded-xl border border-neutral-200 shadow-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200 shrink-0">
              <h2 className="text-base font-bold text-neutral-900">
                {editingProduct ? 'পণ্য সম্পাদনা' : 'নতুন পণ্য'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="বন্ধ করুন"
                className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleProductSubmit}
              className="p-5 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    পণ্যের নাম
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    কোম্পানি / ব্র্যান্ড
                  </label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    ক্যাটাগরি
                  </label>
                  <input
                    type="text"
                    list="category-options"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                  <datalist id="category-options">
                    {categories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    কোড
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    মূল্য (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    স্টক
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    একক
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-2.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-neutral-700">ছবি</label>
                <div className="flex items-center gap-3">
                  <ProductThumb
                    src={formImage}
                    alt={formName || 'পণ্য'}
                    className="w-16 h-16 rounded-lg border border-neutral-200 shrink-0"
                  />
                  <div className="flex-1 space-y-2 min-w-0">
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-300 hover:bg-neutral-50 text-xs font-medium cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>ছবি আপলোড</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={formImage.startsWith('data:') ? '' : formImage}
                      onChange={(e) => setFormImage(e.target.value)}
                      placeholder="ছবির লিংক"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                </div>
              </div>

              {formError && <p className="text-sm text-[#DC0015]">{formError}</p>}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer"
                >
                  সংরক্ষণ
                </button>
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="py-2.5 px-5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Refund Confirmation Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-neutral-900">রিফান্ড নিশ্চিত করুন</h2>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-neutral-700 space-y-1">
              <div className="tabular-nums">ইনভয়েস: #{toBnNumber(refundTarget.invoiceNo)}</div>
              <div className="font-bold text-[#DC0015] tabular-nums">
                ফেরত মূল্য: {formatTaka(refundTarget.total)}
              </div>
            </div>
            <div>
              <label className="block text-xs text-neutral-600 mb-1">কারণ (ঐচ্ছিক)</label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="রিফান্ডের কারণ"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  await refundPosSale(refundTarget.id, refundReason);
                  setRefundTarget(null);
                  setRefundReason('');
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
              >
                রিফান্ড করুন
              </button>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="py-2.5 px-4 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-800 hover:bg-neutral-50 cursor-pointer"
              >
                বাতিল
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Detail / Photo Preview Modal */}
      {previewUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreviewUserUsername(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-xl border border-neutral-200 shadow-lg p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">ব্যবহারকারীর তথ্য</h3>
              <button
                type="button"
                onClick={() => setPreviewUserUsername(null)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center gap-2">
              <UserAvatar
                src={avatars[previewUser.username]}
                alt={previewUser.name}
                sizeClass="w-28 h-28"
                iconClass="w-12 h-12"
              />
              <div>
                <div className="text-base font-bold text-neutral-900">{previewUser.name}</div>
                <div className="text-xs text-neutral-500">{getRoleLabel(previewUser.role)}</div>
              </div>
            </div>

            <div className="space-y-2 border-t border-neutral-100 pt-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">ইউজারনেম</span>
                <span className="font-medium text-neutral-900">{previewUser.username}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">পাসওয়ার্ড</span>
                <span className="font-mono font-medium text-neutral-900">
                  {previewUser.password || '-'}
                </span>
              </div>
              {previewUser.phone && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">মোবাইল</span>
                  <span className="font-medium text-neutral-900 tabular-nums">{previewUser.phone}</span>
                </div>
              )}
              {previewUser.role === 'customer' && (
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">পয়েন্ট</span>
                  <span className="font-medium text-neutral-900 tabular-nums">
                    {toBnNumber(previewUser.points)} ({formatTaka(previewUser.points / POINTS_PER_TAKA_REDEEM)})
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ReceiptModal
        order={receiptOrder}
        sale={receiptSale}
        onClose={() => {
          setReceiptOrder(null);
          setReceiptSale(null);
        }}
      />
    </div>
  );
}
