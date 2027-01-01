import type { Supplier } from '../types';

const BASE_TIME = '2027-01-01T00:00:00.000Z';

export const INITIAL_SUPPLIERS: Supplier[] = [
  {
    id: 'sup-1',
    name: 'কামরুল হাসান',
    company: 'বসুন্ধরা ফুড অ্যান্ড বেভারেজ',
    phone: '01711000101',
    address: 'বসুন্ধরা আ/এ, ঢাকা',
    productsNote: 'বসুন্ধরা আটা, ময়দা, সুজি',
    dueAmount: 12500,
    createdAt: BASE_TIME,
  },
  {
    id: 'sup-2',
    name: 'সাজ্জাদ হোসেন',
    company: 'প্রাণ-আরএফএল গ্রুপ',
    phone: '01711000202',
    address: 'বাড্ডা, ঢাকা',
    productsNote: 'মি. নুডুলস, টোস্ট, বিস্কুট',
    dueAmount: 8400,
    createdAt: BASE_TIME,
  },
  {
    id: 'sup-3',
    name: 'নাজমুল ইসলাম',
    company: 'স্কয়ার ফুড অ্যান্ড বেভারেজ',
    phone: '01711000303',
    address: 'মহাখালী, ঢাকা',
    productsNote: 'রাধুনী মসলা ও সরিষার তেল',
    dueAmount: 0,
    createdAt: BASE_TIME,
  },
  {
    id: 'sup-4',
    name: 'মাহমুদুল হক',
    company: 'মেঘনা গ্রুপ (ফ্রেশ)',
    phone: '01711000404',
    address: 'গুলশান, ঢাকা',
    productsNote: 'ফ্রেশ চাল, আটা ও ডাল',
    dueAmount: 5200,
    createdAt: BASE_TIME,
  },
];
