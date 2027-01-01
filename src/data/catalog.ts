import type { Product } from '../types';

export const PRODUCT_IMAGES = {
  freshMiniket: '/assets/products/fresh-miniket-rice.webp',
  rupchandaNazirshail: '/assets/products/rupchanda-nazirshail.webp',
  aciMoshurDal: '/assets/products/aci-moshur-dal.webp',
  aciMungDal: '/assets/products/aci-mung-dal.webp',
  bashundharaAtta: '/assets/products/bashundhara-atta-2kg.jpg',
  freshAtta: '/assets/products/fresh-atta.webp',
  teerAtta: '/assets/products/teer-atta.webp',
  rupchandaOil1L: '/assets/products/rupchanda-oil-1l.webp',
  rupchandaOil5L: '/assets/products/rupchanda-oil.webp',
  radhuniMustardOil: '/assets/products/radhuni-mustard-oil.webp',
  radhuniTurmeric: '/assets/products/radhuni-turmeric.webp',
  radhuniChilli: '/assets/products/radhuni-chilli.webp',
  aarongMilk: '/assets/products/aarong-milk.webp',
  kaziEggs: '/assets/products/kazi-eggs.webp',
  milkVitaButter: '/assets/products/milk-vita-butter.webp',
  danoMilkPowder: '/assets/products/dano-milk-powder.webp',
  mrNoodlesMasala: '/assets/products/mr-noodles-masala.webp',
  mrNoodlesKorean: '/assets/products/mr-noodles-korean.webp',
  olympicEnergyPlus: '/assets/products/olympic-energy-plus.webp',
  pranToast: '/assets/products/pran-toast.webp',
  olympicLexus: '/assets/products/olympic-lexus.webp',
  ispahaniTea: '/assets/products/ispahani-tea.webp',
  seylonTea: '/assets/products/seylon-tea.webp',
  vimDishwash: '/assets/products/vim-dishwash.webp',
  luxSoap: '/assets/products/lux-soap.webp',
};

export const INITIAL_CATEGORIES: string[] = [
  'চাল, ডাল ও আটা',
  'তেল ও মসলা',
  'দুগ্ধজাত ও ডিম',
  'নুডুলস ও বিস্কুট',
  'চা ও গৃহস্থালি',
];

const BASE_TIME = '2027-01-01T00:00:00.000Z';

export const INITIAL_PRODUCTS: Product[] = [
  { id: 'p-1', name: 'বসুন্ধরা আটা ২ কেজি', brand: 'বসুন্ধরা', category: 'চাল, ডাল ও আটা', price: 130, unit: 'প্যাকেট', stock: 75, code: '8941001', image: PRODUCT_IMAGES.bashundharaAtta, createdAt: BASE_TIME },
  { id: 'p-2', name: 'ফ্রেশ আটা ২ কেজি', brand: 'ফ্রেশ', category: 'চাল, ডাল ও আটা', price: 128, unit: 'প্যাকেট', stock: 50, code: '8941002', image: PRODUCT_IMAGES.freshAtta, createdAt: BASE_TIME },
  { id: 'p-3', name: 'তীর হোল হুইট আটা ১ কেজি', brand: 'তীর', category: 'চাল, ডাল ও আটা', price: 66, unit: 'প্যাকেট', stock: 64, code: '8941003', image: PRODUCT_IMAGES.teerAtta, createdAt: BASE_TIME },
  { id: 'p-4', name: 'ফ্রেশ মিনিকেট চাল ৫ কেজি', brand: 'ফ্রেশ', category: 'চাল, ডাল ও আটা', price: 390, unit: 'ব্যাগ', stock: 42, code: '8941004', image: PRODUCT_IMAGES.freshMiniket, createdAt: BASE_TIME },
  { id: 'p-5', name: 'রূপচাঁদা নাজিরশাইল চাল ৫ কেজি', brand: 'রূপচাঁদা', category: 'চাল, ডাল ও আটা', price: 430, unit: 'ব্যাগ', stock: 34, code: '8941005', image: PRODUCT_IMAGES.rupchandaNazirshail, createdAt: BASE_TIME },
  { id: 'p-6', name: 'এসিআই পিওর মসুর ডাল ১ কেজি', brand: 'এসিআই পিওর', category: 'চাল, ডাল ও আটা', price: 145, unit: 'প্যাকেট', stock: 58, code: '8941006', image: PRODUCT_IMAGES.aciMoshurDal, createdAt: BASE_TIME },
  { id: 'p-7', name: 'এসিআই পিওর মুগ ডাল ১ কেজি', brand: 'এসিআই পিওর', category: 'চাল, ডাল ও আটা', price: 165, unit: 'প্যাকেট', stock: 4, code: '8941007', image: PRODUCT_IMAGES.aciMungDal, createdAt: BASE_TIME },

  { id: 'p-8', name: 'রূপচাঁদা সয়াবিন তেল ১ লিটার', brand: 'রূপচাঁদা', category: 'তেল ও মসলা', price: 175, unit: 'বোতল', stock: 48, code: '8942001', image: PRODUCT_IMAGES.rupchandaOil1L, createdAt: BASE_TIME },
  { id: 'p-9', name: 'রূপচাঁদা সয়াবিন তেল ৫ লিটার', brand: 'রূপচাঁদা', category: 'তেল ও মসলা', price: 865, unit: 'জার', stock: 22, code: '8942002', image: PRODUCT_IMAGES.rupchandaOil5L, createdAt: BASE_TIME },
  { id: 'p-10', name: 'রাধুনী সরিষার তেল ২৫০ মিলি', brand: 'রাধুনী', category: 'তেল ও মসলা', price: 88, unit: 'বোতল', stock: 35, code: '8942003', image: PRODUCT_IMAGES.radhuniMustardOil, createdAt: BASE_TIME },
  { id: 'p-11', name: 'রাধুনী হলুদ গুঁড়া ২০০ গ্রাম', brand: 'রাধুনী', category: 'তেল ও মসলা', price: 95, unit: 'প্যাকেট', stock: 42, code: '8942004', image: PRODUCT_IMAGES.radhuniTurmeric, createdAt: BASE_TIME },
  { id: 'p-12', name: 'রাধুনী মরিচ গুঁড়া ১ কেজি', brand: 'রাধুনী', category: 'তেল ও মসলা', price: 480, unit: 'প্যাকেট', stock: 5, code: '8942005', image: PRODUCT_IMAGES.radhuniChilli, createdAt: BASE_TIME },

  { id: 'p-13', name: 'আড়ং ডেইরি তরল দুধ ১ লিটার', brand: 'আড়ং ডেইরি', category: 'দুগ্ধজাত ও ডিম', price: 105, unit: 'প্যাকেট', stock: 36, code: '8943001', image: PRODUCT_IMAGES.aarongMilk, createdAt: BASE_TIME },
  { id: 'p-14', name: 'কাজী ফার্মস ডিম ১২ পিস', brand: 'কাজী ফার্মস', category: 'দুগ্ধজাত ও ডিম', price: 155, unit: 'ডজন', stock: 28, code: '8943002', image: PRODUCT_IMAGES.kaziEggs, createdAt: BASE_TIME },
  { id: 'p-15', name: 'মিল্ক ভিটা মাখন ২০০ গ্রাম', brand: 'মিল্ক ভিটা', category: 'দুগ্ধজাত ও ডিম', price: 240, unit: 'প্যাকেট', stock: 18, code: '8943003', image: PRODUCT_IMAGES.milkVitaButter, createdAt: BASE_TIME },
  { id: 'p-16', name: 'ডানো পাওয়ার গুঁড়া দুধ ৫০০ গ্রাম', brand: 'ডানো', category: 'দুগ্ধজাত ও ডিম', price: 470, unit: 'প্যাকেট', stock: 22, code: '8943004', image: PRODUCT_IMAGES.danoMilkPowder, createdAt: BASE_TIME },

  { id: 'p-17', name: 'মি. নুডুলস ম্যাজিক মসলা (১২ প্যাক)', brand: 'প্রাণ', category: 'নুডুলস ও বিস্কুট', price: 260, unit: 'প্যাক', stock: 52, code: '8944001', image: PRODUCT_IMAGES.mrNoodlesMasala, createdAt: BASE_TIME },
  { id: 'p-18', name: 'মি. নুডুলস কোরিয়ান সুপার স্পাইসি', brand: 'প্রাণ', category: 'নুডুলস ও বিস্কুট', price: 165, unit: 'প্যাক', stock: 38, code: '8944002', image: PRODUCT_IMAGES.mrNoodlesKorean, createdAt: BASE_TIME },
  { id: 'p-19', name: 'অলিম্পিক এনার্জি প্লাস বিস্কুট', brand: 'অলিম্পিক', category: 'নুডুলস ও বিস্কুট', price: 45, unit: 'প্যাকেট', stock: 75, code: '8944003', image: PRODUCT_IMAGES.olympicEnergyPlus, createdAt: BASE_TIME },
  { id: 'p-20', name: 'প্রাণ স্পেশাল টোস্ট বিস্কুট', brand: 'প্রাণ', category: 'নুডুলস ও বিস্কুট', price: 65, unit: 'প্যাকেট', stock: 54, code: '8944004', image: PRODUCT_IMAGES.pranToast, createdAt: BASE_TIME },
  { id: 'p-21', name: 'অলিম্পিক লেক্সাস ক্র্যাকার্স', brand: 'অলিম্পিক', category: 'নুডুলস ও বিস্কুট', price: 90, unit: 'প্যাকেট', stock: 3, code: '8944005', image: PRODUCT_IMAGES.olympicLexus, createdAt: BASE_TIME },

  { id: 'p-22', name: 'ইস্পাহানি মির্জাপুর টি ব্যাগ ১০০ গ্রাম', brand: 'ইস্পাহানি', category: 'চা ও গৃহস্থালি', price: 135, unit: 'বক্স', stock: 38, code: '8945001', image: PRODUCT_IMAGES.ispahaniTea, createdAt: BASE_TIME },
  { id: 'p-23', name: 'সিলন ফ্যামিলি ব্লেন্ড চা ২০০ গ্রাম', brand: 'আবুল খায়ের', category: 'চা ও গৃহস্থালি', price: 120, unit: 'প্যাকেট', stock: 44, code: '8945002', image: PRODUCT_IMAGES.seylonTea, createdAt: BASE_TIME },
  { id: 'p-24', name: 'ভিম লিকুইড ডিশওয়াশ ৫০০ মিলি', brand: 'ভিম', category: 'চা ও গৃহস্থালি', price: 155, unit: 'বোতল', stock: 32, code: '8945003', image: PRODUCT_IMAGES.vimDishwash, createdAt: BASE_TIME },
  { id: 'p-25', name: 'লাক্স রোজ সাবান ১০০ গ্রাম', brand: 'লাক্স', category: 'চা ও গৃহস্থালি', price: 60, unit: 'পিস', stock: 90, code: '8945004', image: PRODUCT_IMAGES.luxSoap, createdAt: BASE_TIME },
];
