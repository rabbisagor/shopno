import type { Offer } from '../types';
import { PRODUCT_IMAGES } from './catalog';

export const INITIAL_OFFERS: Offer[] = [
  {
    id: 'offer-1',
    badge: 'সাপ্তাহিক স্পেশাল',
    title: 'বসুন্ধরা আটা ও রূপচাঁদা তেল',
    subtitle: 'পরিবারের নিত্যপ্রয়োজনীয় কম্বো প্যাকে বিশেষ মূল্যছাড়',
    highlightText: '১৫% ছাড়',
    theme: 'crimson',
    images: [PRODUCT_IMAGES.bashundharaAtta, PRODUCT_IMAGES.rupchandaOil1L],
    active: true,
    createdAt: '2027-01-01T00:00:00.000Z',
  },
  {
    id: 'offer-2',
    badge: 'মেগা ধামাকা অফার',
    title: 'মি. নুডুলস ও স্ন্যাকস উৎসব',
    subtitle: 'ম্যাজিক মসলা ও কোরিয়ান সুপার স্পাইসি নুডুলসে সীমিত সময়ের অফার',
    highlightText: '২০% ছাড়',
    theme: 'dark',
    images: [PRODUCT_IMAGES.mrNoodlesMasala, PRODUCT_IMAGES.mrNoodlesKorean],
    active: true,
    createdAt: '2027-01-01T00:00:01.000Z',
  },
];
