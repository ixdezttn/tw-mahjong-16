// 台灣 16 張麻將 144 張牌面代碼定義
// 萬子: m1-m9, 筒子: p1-p9, 索子: s1-s9
// 風牌: w1(東) w2(南) w3(西) w4(北)
// 三元: d1(中) d2(發) d3(白)
// 花牌: f1(春) f2(夏) f3(秋) f4(冬) f5(梅) f6(蘭) f7(竹) f8(菊)

export type Suit = 'm' | 'p' | 's' | 'w' | 'd' | 'f';

export interface TileMeta {
  code: string;
  suit: Suit;
  num: number;
  name: string;        // 顯示/語音中文名稱，如 "一萬"、"東風"、"紅中"、"春"
  shortLabel: string;  // 簡短標籤
  voiceKey: string;    // 預留國語語音檔名 key，如 "m1"
  order: number;       // 排序權重
  isFlower: boolean;
  isHonor: boolean;
}

const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export const ALL_TILE_CODES: string[] = [
  'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9',
  'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9',
  's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9',
  'w1', 'w2', 'w3', 'w4',
  'd1', 'd2', 'd3',
  'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8',
];

export const HONOR_NAMES: Record<string, string> = {
  w1: '東風',
  w2: '南風',
  w3: '西風',
  w4: '北風',
  d1: '紅中',
  d2: '青發',
  d3: '白板',
};

export const HONOR_SHORT: Record<string, string> = {
  w1: '東',
  w2: '南',
  w3: '西',
  w4: '北',
  d1: '中',
  d2: '發',
  d3: '白',
};

export const FLOWER_NAMES: Record<string, string> = {
  f1: '春',
  f2: '夏',
  f3: '秋',
  f4: '冬',
  f5: '梅',
  f6: '蘭',
  f7: '竹',
  f8: '菊',
};

export const WIND_NAMES = ['東', '南', '西', '北'] as const;

export const TILE_META_MAP: Record<string, TileMeta> = (() => {
  const map: Record<string, TileMeta> = {};
  let order = 0;

  for (let i = 1; i <= 9; i++) {
    const code = `m${i}`;
    map[code] = {
      code,
      suit: 'm',
      num: i,
      name: `${CN_NUM[i]}萬`,
      shortLabel: `${CN_NUM[i]}萬`,
      voiceKey: code,
      order: order++,
      isFlower: false,
      isHonor: false,
    };
  }
  for (let i = 1; i <= 9; i++) {
    const code = `p${i}`;
    map[code] = {
      code,
      suit: 'p',
      num: i,
      name: `${CN_NUM[i]}筒`,
      shortLabel: `${CN_NUM[i]}筒`,
      voiceKey: code,
      order: order++,
      isFlower: false,
      isHonor: false,
    };
  }
  for (let i = 1; i <= 9; i++) {
    const code = `s${i}`;
    map[code] = {
      code,
      suit: 's',
      num: i,
      name: `${CN_NUM[i]}索`,
      shortLabel: `${CN_NUM[i]}索`,
      voiceKey: code,
      order: order++,
      isFlower: false,
      isHonor: false,
    };
  }
  for (let i = 1; i <= 4; i++) {
    const code = `w${i}`;
    map[code] = {
      code,
      suit: 'w',
      num: i,
      name: HONOR_NAMES[code],
      shortLabel: HONOR_SHORT[code],
      voiceKey: code,
      order: order++,
      isFlower: false,
      isHonor: true,
    };
  }
  for (let i = 1; i <= 3; i++) {
    const code = `d${i}`;
    map[code] = {
      code,
      suit: 'd',
      num: i,
      name: HONOR_NAMES[code],
      shortLabel: HONOR_SHORT[code],
      voiceKey: code,
      order: order++,
      isFlower: false,
      isHonor: true,
    };
  }
  for (let i = 1; i <= 8; i++) {
    const code = `f${i}`;
    map[code] = {
      code,
      suit: 'f',
      num: i,
      name: FLOWER_NAMES[code],
      shortLabel: FLOWER_NAMES[code],
      voiceKey: code,
      order: order++,
      isFlower: true,
      isHonor: false,
    };
  }
  return map;
})();

export function getTileMeta(code: string): TileMeta {
  return TILE_META_MAP[code] ?? {
    code,
    suit: 'm',
    num: 1,
    name: code,
    shortLabel: code,
    voiceKey: code,
    order: 999,
    isFlower: false,
    isHonor: false,
  };
}

export function isFlowerTile(code: string): boolean {
  return code.startsWith('f');
}

export function isSuitTile(code: string): boolean {
  return code[0] === 'm' || code[0] === 'p' || code[0] === 's';
}

export function isHonorTile(code: string): boolean {
  return code[0] === 'w' || code[0] === 'd';
}

export function sortTiles(tiles: string[]): string[] {
  return [...tiles].sort((a, b) => getTileMeta(a).order - getTileMeta(b).order);
}

/** 建立標準 144 張台灣麻將牌堆 */
export function buildStandardDeck(): string[] {
  const deck: string[] = [];
  for (const code of ALL_TILE_CODES) {
    const copies = isFlowerTile(code) ? 1 : 4;
    for (let i = 0; i < copies; i++) {
      deck.push(code);
    }
  }
  return deck;
}

/** 判斷某花牌是否為該門風的正花（0=東, 1=南, 2=西, 3=北） */
export function isOwnFlower(flowerCode: string, seatIndex: number): boolean {
  const num = Number(flowerCode.slice(1)); // 1..8
  const target = (seatIndex % 4) + 1;
  return num === target || num === target + 4;
}
