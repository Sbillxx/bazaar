export interface PresetBooth {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  price: number;
  category: string;
  color: string;
  assetType: 'tent' | 'table';
}

const W2 = 34;
const H2 = 34;
const GREEN = '#84cc16';
const CAT_2X2 = 'Standar 2x2';
const PRICE_2X2 = 2000000;

const W3 = 50;
const H3 = 50;
const BLUE = '#2563eb';
const CAT_3X3 = 'Divisi 3x3';
const PRICE_3X3 = 0;

export const QINI_PRESET_BOOTHS: PresetBooth[] = [
  // 1-3: dekat tiang gerbang kiri
  { name: '1', x: 308, y: 827, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '2', x: 308, y: 791, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '3', x: 272, y: 791, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 4-7: deretan bawah kiri sepanjang tembok
  { name: '4', x: 214, y: 792, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '5', x: 178, y: 792, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '6', x: 142, y: 792, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '7', x: 106, y: 792, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 8-12: kolom vertikal sisi kiri
  { name: '8', x: 86, y: 690, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '9', x: 86, y: 654, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '10', x: 86, y: 618, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '11', x: 86, y: 582, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '12', x: 86, y: 546, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 13-17: diagonal sisi atas-kiri mengikuti atap masjid (-45 deg)
  ...Array.from({ length: 5 }, (_, i) => ({
    name: String(13 + i),
    x: 198 + i * 26,
    y: 362 - i * 26,
    width: W2,
    height: H2,
    rotation: -45,
    price: PRICE_2X2,
    category: CAT_2X2,
    color: GREEN,
    assetType: 'tent' as const,
  })),

  // 18-25: diagonal paralel di depannya (-45 deg)
  ...Array.from({ length: 8 }, (_, i) => ({
    name: String(18 + i),
    x: 276 + i * 26,
    y: 442 - i * 26,
    width: W2,
    height: H2,
    rotation: -45,
    price: PRICE_2X2,
    category: CAT_2X2,
    color: GREEN,
    assetType: 'tent' as const,
  })),

  // D1-D8: 8 tenda biru 3x3 Divisi (gerbang kanan -> melengkung ke kanan atas)
  { name: 'D1', x: 596, y: 818, width: W3, height: H3, rotation: 0, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D2', x: 652, y: 818, width: W3, height: H3, rotation: 0, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D3', x: 704, y: 774, width: W3, height: H3, rotation: -24, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D4', x: 728, y: 720, width: W3, height: H3, rotation: -18, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D5', x: 750, y: 664, width: W3, height: H3, rotation: -24, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D6', x: 779, y: 612, width: W3, height: H3, rotation: -34, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D7', x: 814, y: 566, width: W3, height: H3, rotation: -42, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D8', x: 854, y: 525, width: W3, height: H3, rotation: -45, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
];
