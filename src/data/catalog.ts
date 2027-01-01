import type { Product } from '../types';

export const CATEGORY_IMAGES = {
  rice: '/src/assets/images/bd_rice_lentils_1798796008433.jpg',
  oil: '/src/assets/images/bd_oil_spices_1798796008449.jpg',
  dairy: '/src/assets/images/bd_dairy_eggs_1798796008373.jpg',
  biscuits: '/src/assets/images/bd_biscuits_snacks_1798796008426.jpg',
  household: '/src/assets/images/bd_tea_household_1798796008629.jpg',
};

export const INITIAL_CATEGORIES: string[] = [
  'চাল ও ডাল',
  'তেল ও মসলা',
  'দুগ্ধজাত ও ডিম',
  'বিস্কুট ও স্ন্যাকস',
  'চা ও গৃহস্থালি',
];

const BASE_TIME = '2027-01-01T00:00:00.000Z';

export const INITIAL_PRODUCTS: Product[] = [
  { id: 'p-1', name: 'মিনিকেট চাল', brand: 'তীর', category: 'চাল ও ডাল', price: 78, unit: 'কেজি', stock: 120, code: '8941001', image: CATEGORY_IMAGES.rice, createdAt: BASE_TIME },
  { id: 'p-2', name: 'নাজিরশাইল চাল', brand: 'প্রাণ', category: 'চাল ও ডাল', price: 86, unit: 'কেজি', stock: 85, code: '8941002', image: CATEGORY_IMAGES.rice, createdAt: BASE_TIME },
  { id: 'p-3', name: 'দেশি মসুর ডাল', brand: 'ফ্রেশ', category: 'চাল ও ডাল', price: 145, unit: 'কেজি', stock: 60, code: '8941003', image: CATEGORY_IMAGES.rice, createdAt: BASE_TIME },
  { id: 'p-4', name: 'মুগ ডাল', brand: 'রূপচাঁদা', category: 'চাল ও ডাল', price: 165, unit: 'কেজি', stock: 4, code: '8941004', image: CATEGORY_IMAGES.rice, createdAt: BASE_TIME },

  { id: 'p-5', name: 'সয়াবিন তেল ১ লিটার', brand: 'রূপচাঁদা', category: 'তেল ও মসলা', price: 175, unit: 'বোতল', stock: 48, code: '8942001', image: CATEGORY_IMAGES.oil, createdAt: BASE_TIME },
  { id: 'p-6', name: 'সরিষার তেল ৫০০ মিলি', brand: 'রাধুনী', category: 'তেল ও মসলা', price: 160, unit: 'বোতল', stock: 30, code: '8942002', image: CATEGORY_IMAGES.oil, createdAt: BASE_TIME },
  { id: 'p-7', name: 'হলুদ গুঁড়া ২০০ গ্রাম', brand: 'রাধুনী', category: 'তেল ও মসলা', price: 95, unit: 'প্যাকেট', stock: 42, code: '8942003', image: CATEGORY_IMAGES.oil, createdAt: BASE_TIME },
  { id: 'p-8', name: 'মরিচ গুঁড়া ২০০ গ্রাম', brand: 'প্রাণ', category: 'তেল ও মসলা', price: 115, unit: 'প্যাকেট', stock: 5, code: '8942004', image: CATEGORY_IMAGES.oil, createdAt: BASE_TIME },

  { id: 'p-9', name: 'তরল দুধ ১ লিটার', brand: 'আড়ং ডেইরি', category: 'দুগ্ধজাত ও ডিম', price: 105, unit: 'প্যাকেট', stock: 36, code: '8943001', image: CATEGORY_IMAGES.dairy, createdAt: BASE_TIME },
  { id: 'p-10', name: 'ফার্মের লাল ডিম', brand: 'কাজী ফার্মস', category: 'দুগ্ধজাত ও ডিম', price: 150, unit: 'ডজন', stock: 28, code: '8943002', image: CATEGORY_IMAGES.dairy, createdAt: BASE_TIME },
  { id: 'p-11', name: 'মাখন ২০০ গ্রাম', brand: 'মিল্ক ভিটা', category: 'দুগ্ধজাত ও ডিম', price: 240, unit: 'প্যাকেট', stock: 18, code: '8943003', image: CATEGORY_IMAGES.dairy, createdAt: BASE_TIME },
  { id: 'p-12', name: 'গুঁড়া দুধ ৫০০ গ্রাম', brand: 'ডানো', category: 'দুগ্ধজাত ও ডিম', price: 470, unit: 'প্যাকেট', stock: 22, code: '8943004', image: CATEGORY_IMAGES.dairy, createdAt: BASE_TIME },

  { id: 'p-13', name: 'বাটার বিস্কুট', brand: 'অলিম্পিক', category: 'বিস্কুট ও স্ন্যাকস', price: 45, unit: 'প্যাকেট', stock: 75, code: '8944001', image: CATEGORY_IMAGES.biscuits, createdAt: BASE_TIME },
  { id: 'p-14', name: 'টোস্ট বিস্কুট', brand: 'প্রাণ', category: 'বিস্কুট ও স্ন্যাকস', price: 65, unit: 'প্যাকেট', stock: 54, code: '8944002', image: CATEGORY_IMAGES.biscuits, createdAt: BASE_TIME },
  { id: 'p-15', name: 'চকোলেট ওয়েফার', brand: 'ডেনিশ', category: 'বিস্কুট ও স্ন্যাকস', price: 80, unit: 'প্যাকেট', stock: 40, code: '8944003', image: CATEGORY_IMAGES.biscuits, createdAt: BASE_TIME },
  { id: 'p-16', name: 'লেক্সাস বিস্কুট', brand: 'অলিম্পিক', category: 'বিস্কুট ও স্ন্যাকস', price: 90, unit: 'প্যাকেট', stock: 3, code: '8944004', image: CATEGORY_IMAGES.biscuits, createdAt: BASE_TIME },

  { id: 'p-17', name: 'মির্জাপুর চা ৪০০ গ্রাম', brand: 'ইস্পাহানি', category: 'চা ও গৃহস্থালি', price: 225, unit: 'প্যাকেট', stock: 38, code: '8945001', image: CATEGORY_IMAGES.household, createdAt: BASE_TIME },
  { id: 'p-18', name: 'সিলন চা ২০০ গ্রাম', brand: 'আবুল খায়ের', category: 'চা ও গৃহস্থালি', price: 120, unit: 'প্যাকেট', stock: 44, code: '8945002', image: CATEGORY_IMAGES.household, createdAt: BASE_TIME },
  { id: 'p-19', name: 'ডিশওয়াশ লিকুইড ৫০০ মিলি', brand: 'ভিম', category: 'চা ও গৃহস্থালি', price: 155, unit: 'বোতল', stock: 32, code: '8945003', image: CATEGORY_IMAGES.household, createdAt: BASE_TIME },
  { id: 'p-20', name: 'গোসলের সাবান ১৫০ গ্রাম', brand: 'লাক্স', category: 'চা ও গৃহস্থালি', price: 65, unit: 'পিস', stock: 90, code: '8945004', image: CATEGORY_IMAGES.household, createdAt: BASE_TIME },
];
