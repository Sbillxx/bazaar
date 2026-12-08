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
  { name: '1', x: 350, y: 808, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '2', x: 349, y: 771, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '3', x: 312, y: 771, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 4-7: deretan bawah kiri sepanjang tembok
  { name: '4', x: 226, y: 771, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '5', x: 188, y: 771, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '6', x: 150, y: 772, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '7', x: 111, y: 772, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 8-12: kolom vertikal sisi kiri
  { name: '8', x: 86, y: 690, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '9', x: 86, y: 654, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '10', x: 86, y: 618, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '11', x: 86, y: 582, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '12', x: 86, y: 546, width: W2, height: H2, rotation: 0, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 13-17: diagonal sisi atas-kiri mengikuti atap masjid (-45 deg)
  { name: '13', x: 179, y: 382, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '14', x: 205, y: 356, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '15', x: 231, y: 329, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '16', x: 259, y: 303, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '17', x: 288, y: 276, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // 18-25: diagonal paralel di depannya (-45 deg)
  { name: '18', x: 253, y: 468, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '19', x: 281, y: 440, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '20', x: 309, y: 412, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '21', x: 338, y: 385, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '22', x: 372, y: 349, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '23', x: 398, y: 324, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '24', x: 424, y: 298, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },
  { name: '25', x: 451, y: 274, width: W2, height: H2, rotation: -45, price: PRICE_2X2, category: CAT_2X2, color: GREEN, assetType: 'tent' },

  // D1-D8: 8 tenda biru 3x3 Divisi (gerbang kanan -> melengkung ke kanan atas)
  { name: 'D1', x: 594, y: 798, width: W3, height: H3, rotation: 0, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D2', x: 651, y: 796, width: W3, height: H3, rotation: 0, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D3', x: 705, y: 802, width: W3, height: H3, rotation: -72, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D4', x: 722, y: 750, width: W3, height: H3, rotation: -74, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D5', x: 727, y: 700, width: W3, height: H3, rotation: -81, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D6', x: 736, y: 641, width: W3, height: H3, rotation: -72, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D7', x: 768, y: 591, width: W3, height: H3, rotation: -65, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
  { name: 'D8', x: 811, y: 551, width: W3, height: H3, rotation: -62, price: PRICE_3X3, category: CAT_3X3, color: BLUE, assetType: 'tent' },
];
