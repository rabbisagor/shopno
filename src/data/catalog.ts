import type { Product } from '../types';
import rawShwapnoCatalog from './shwapnoCatalog.json';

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

type ShwapnoTuple = [
  id: string,
  name: string,
  brand: string,
  category: string,
  price: number,
  unit: string,
  stock: number,
  code: string,
  image: string,
];

export const INITIAL_CATEGORIES: string[] = [
  'চাল, ডাল ও আটা',
  'তেল, লবণ ও চিনি',
  'মসলা, সস ও আচার',
  'দুগ্ধজাত ও ডিম',
  'মাছ ও মাংস',
  'শাকসবজি ও ফল',
  'নুডুলস ও পাস্তা',
  'বিস্কুট, বেকারি ও স্নাক্স',
  'চা, কফি ও পানীয়',
  'শিশু খাদ্য ও যত্ন',
  'ব্যক্তিগত যত্ন',
  'গৃহস্থালি ও ক্লিনিং',
  'অন্যান্য',
];

const BASE_TIME = '2027-01-01T00:00:00.000Z';

export const INITIAL_PRODUCTS: Product[] = (rawShwapnoCatalog as ShwapnoTuple[]).map(
  ([id, name, brand, category, price, unit, stock, code, image]) => ({
    id,
    name,
    brand: brand || undefined,
    category,
    price,
    unit,
    stock,
    code,
    image,
    createdAt: BASE_TIME,
  })
);
