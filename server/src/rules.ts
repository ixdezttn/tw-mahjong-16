import {
  ALL_TILE_CODES,
  Meld,
  PendingActionOption,
  SelfKongOption,
  TaiItem,
  getTileMeta,
  isFlowerTile,
  isHonorTile,
  isOwnFlower,
  isSuitTile,
  sortTiles,
} from '@twmj/shared';

const SUIT_INDEX: Record<string, number> = { m: 0, p: 9, s: 18, w: 27, d: 31 };
const INDEX_TO_CODE: string[] = [
  'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9',
  'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9',
  's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9',
  'w1', 'w2', 'w3', 'w4',
  'd1', 'd2', 'd3',
];

export const PLAYABLE_TILE_CODES = ALL_TILE_CODES.filter((c) => !isFlowerTile(c));

export function tileToIndex(code: string): number {
  const base = SUIT_INDEX[code[0]];
  if (base === undefined) return -1;
  const num = Number(code.slice(1));
  return base + (num - 1);
}

export function tilesToCounts(tiles: string[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) {
    const idx = tileToIndex(t);
    if (idx >= 0) counts[idx]++;
  }
  return counts;
}

export interface HandGroup {
  type: 'pong' | 'chow';
  tiles: string[];
}

export interface StandardDecomposition {
  pair: string;
  groups: HandGroup[];
}

/** 回傳所有合法的「N 組面子」拆解（遞迴剪枝） */
function decomposeMelds(counts: number[], groups: HandGroup[], results: StandardDecomposition[], pair: string, need: number): void {
  if (groups.length === need) {
    results.push({ pair, groups: [...groups] });
    return;
  }

  let first = -1;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0) {
      first = i;
      break;
    }
  }
  if (first === -1) return;

  // 嘗試刻子
  if (counts[first] >= 3) {
    counts[first] -= 3;
    groups.push({ type: 'pong', tiles: [INDEX_TO_CODE[first], INDEX_TO_CODE[first], INDEX_TO_CODE[first]] });
    decomposeMelds(counts, groups, results, pair, need);
    groups.pop();
    counts[first] += 3;
  }

  // 嘗試順子（僅萬/筒/索，且不可跨花色）
  if (first < 27 && first % 9 <= 6 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    counts[first]--;
    counts[first + 1]--;
    counts[first + 2]--;
    groups.push({
      type: 'chow',
      tiles: [INDEX_TO_CODE[first], INDEX_TO_CODE[first + 1], INDEX_TO_CODE[first + 2]],
    });
    decomposeMelds(counts, groups, results, pair, need);
    groups.pop();
    counts[first]++;
    counts[first + 1]++;
    counts[first + 2]++;
  }
}

/** 檢查手牌是否符合台灣 16 張胡牌型（含副露共 5 面子 + 1 眼） */
export function findWinningDecompositions(handTiles: string[], meldCount: number): StandardDecomposition[] {
  const neededMelds = 5 - meldCount;
  if (neededMelds < 0 || handTiles.length !== neededMelds * 3 + 2) return [];

  const counts = tilesToCounts(handTiles);
  const results: StandardDecomposition[] = [];

  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 2) {
      counts[i] -= 2;
      decomposeMelds(counts, [], results, INDEX_TO_CODE[i], neededMelds);
      counts[i] += 2;
      if (results.length >= 6) break; // 足夠選出最高台拆解
    }
  }
  return results;
}

export function canWinHand(handTiles: string[], meldCount: number): boolean {
  const neededMelds = 5 - meldCount;
  if (neededMelds < 0 || handTiles.length !== neededMelds * 3 + 2) return false;

  const counts = tilesToCounts(handTiles);
  const checkMelds = (left: number): boolean => {
    if (left === 0) return true;
    let first = -1;
    for (let i = 0; i < 34; i++) {
      if (counts[i] > 0) {
        first = i;
        break;
      }
    }
    if (first === -1) return false;
    if (counts[first] >= 3) {
      counts[first] -= 3;
      if (checkMelds(left - 1)) {
        counts[first] += 3;
        return true;
      }
      counts[first] += 3;
    }
    if (first < 27 && first % 9 <= 6 && counts[first + 1] > 0 && counts[first + 2] > 0) {
      counts[first]--;
      counts[first + 1]--;
      counts[first + 2]--;
      if (checkMelds(left - 1)) {
        counts[first]++;
        counts[first + 1]++;
        counts[first + 2]++;
        return true;
      }
      counts[first]++;
      counts[first + 1]++;
      counts[first + 2]++;
    }
    return false;
  };

  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 2) {
      counts[i] -= 2;
      const ok = checkMelds(neededMelds);
      counts[i] += 2;
      if (ok) return true;
    }
  }
  return false;
}

/** 計算目前 16 張（或含副露剩餘 N*3+1 張）聽哪些牌 */
export function getTenpaiTiles(handTiles: string[], meldCount: number): string[] {
  const neededMelds = 5 - meldCount;
  if (handTiles.length !== neededMelds * 3 + 1) return [];
  const waits: string[] = [];
  for (const code of PLAYABLE_TILE_CODES) {
    if (canWinHand([...handTiles, code], meldCount)) {
      waits.push(code);
    }
  }
  return waits;
}

/** 計算吃牌的所有合法組合（只有上家打出的萬/筒/索可吃） */
export function getChowOptions(handTiles: string[], tile: string): PendingActionOption[] {
  if (!isSuitTile(tile)) return [];
  const suit = tile[0];
  const num = Number(tile.slice(1));
  const counts = tilesToCounts(handTiles);
  const has = (n: number) => n >= 1 && n <= 9 && counts[tileToIndex(`${suit}${n}`)] > 0;
  const suitName = suit === 'm' ? '萬' : suit === 'p' ? '筒' : '索';

  const options: PendingActionOption[] = [];
  const candidates: [number, number][] = [
    [num - 2, num - 1],
    [num - 1, num + 1],
    [num + 1, num + 2],
  ];

  for (const [a, b] of candidates) {
    if (has(a) && has(b)) {
      const seq = [a, b, num].sort((x, y) => x - y);
      options.push({
        type: 'chow',
        tiles: [`${suit}${a}`, `${suit}${b}`],
        targetTile: tile,
        comboLabel: `${seq[0]}${seq[1]}${seq[2]}${suitName}`,
      });
    }
  }
  return options;
}

export function canPongTile(handTiles: string[], tile: string): boolean {
  return handTiles.filter((t) => t === tile).length >= 2;
}

export function canOpenKongTile(handTiles: string[], tile: string): boolean {
  return handTiles.filter((t) => t === tile).length >= 3;
}

export function getSelfKongOptions(handTiles: string[], melds: Meld[]): SelfKongOption[] {
  const options: SelfKongOption[] = [];
  const counts = new Map<string, number>();
  for (const t of handTiles) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  // 暗槓
  for (const [tile, count] of counts.entries()) {
    if (count === 4) {
      options.push({ type: 'kong_closed', tile });
    }
  }
  // 加槓（原本碰過的牌，手上摸到第 4 張）
  for (const m of melds) {
    if (m.type === 'pong' && (counts.get(m.tiles[0]) ?? 0) >= 1) {
      options.push({ type: 'kong_add', tile: m.tiles[0] });
    }
  }
  return options;
}

export interface ScoreContext {
  handTiles: string[];     // 含胡的那張牌
  melds: Meld[];
  flowers: string[];
  winningTile: string;
  isSelfDraw: boolean;     // 自摸
  isDealer: boolean;       // 莊家
  dealerStreak: number;    // 連莊數 (0=初莊)
  windRound: number;       // 圈風 0=東 1=南 2=西 3=北
  seatWind: number;        // 門風 0=東 1=南 2=西 3=北
  isLastTile: boolean;     // 海底撈月 / 河底撈魚
  isKongWin: boolean;      // 槓上開花
  isRobbingKong: boolean;  // 搶槓胡
  isFirstTurn: boolean;    // 天聽/地聽簡化保留
}

/** 計算台灣 16 張常見台數（取最高台拆解） */
export function calculateTaiwanTai(ctx: ScoreContext): { items: TaiItem[]; totalTai: number } {
  const decomps = findWinningDecompositions(ctx.handTiles, ctx.melds.length);
  const allTiles = [...ctx.handTiles, ...ctx.melds.flatMap((m) => m.tiles)];

  const isMenQing = ctx.melds.every((m) => m.type === 'kong_closed');
  const dragonTiles = ['d1', 'd2', 'd3'];
  const windTiles = ['w1', 'w2', 'w3', 'w4'];

  const evaluateCommonTai = (): TaiItem[] => {
    const items: TaiItem[] = [];

    if (ctx.isDealer) {
      items.push({ name: '莊家', tai: 1 });
      if (ctx.dealerStreak > 0) {
        items.push({ name: `連${ctx.dealerStreak}拉${ctx.dealerStreak}`, tai: ctx.dealerStreak * 2 });
      }
    }

    if (isMenQing && ctx.isSelfDraw) {
      items.push({ name: '門清自摸', tai: 3 });
    } else {
      if (isMenQing) items.push({ name: '門清', tai: 1 });
      if (ctx.isSelfDraw) items.push({ name: '自摸', tai: 1 });
    }

    if (ctx.isKongWin) items.push({ name: '槓上開花', tai: 1 });
    if (ctx.isRobbingKong) items.push({ name: '搶槓胡', tai: 1 });
    if (ctx.isLastTile) items.push({ name: ctx.isSelfDraw ? '海底撈月' : '河底撈魚', tai: 1 });

    // 正花
    let ownFlowerCount = 0;
    for (const f of ctx.flowers) {
      if (isOwnFlower(f, ctx.seatWind)) ownFlowerCount++;
    }
    if (ownFlowerCount > 0) {
      items.push({ name: '正花', tai: ownFlowerCount });
    }

    // 花槓（春夏秋冬 或 梅蘭竹菊 全齊）
    const springSet = ['f1', 'f2', 'f3', 'f4'];
    const plumSet = ['f5', 'f6', 'f7', 'f8'];
    const hasSpring = springSet.every((f) => ctx.flowers.includes(f));
    const hasPlum = plumSet.every((f) => ctx.flowers.includes(f));
    if (hasSpring && hasPlum) {
      items.push({ name: '八仙過海', tai: 8 });
    } else if (hasSpring || hasPlum) {
      items.push({ name: '花槓', tai: 2 });
    }

    // 混一色 / 清一色 / 字一色
    const suits = new Set<string>();
    let hasHonor = false;
    for (const t of allTiles) {
      if (isHonorTile(t)) hasHonor = true;
      else if (isSuitTile(t)) suits.add(t[0]);
    }
    if (suits.size === 0 && hasHonor) {
      items.push({ name: '字一色', tai: 16 });
    } else if (suits.size === 1 && !hasHonor) {
      items.push({ name: '清一色', tai: 8 });
    } else if (suits.size === 1 && hasHonor) {
      items.push({ name: '混一色', tai: 4 });
    }

    return items;
  };

  const common = evaluateCommonTai();
  let best: { items: TaiItem[]; totalTai: number } = {
    items: common,
    totalTai: common.reduce((s, x) => s + x.tai, 0),
  };

  // 評估每一種拆解的牌型台
  for (const d of decomps) {
    const items = [...common];
    const allGroups: HandGroup[] = [
      ...d.groups,
      ...ctx.melds.map((m) => ({
        type: m.type === 'chow' ? ('chow' as const) : ('pong' as const),
        tiles: m.tiles,
      })),
    ];

    // 三元牌（中/發/白）刻子
    let dragonPongs = 0;
    for (const dr of dragonTiles) {
      if (allGroups.some((g) => g.type === 'pong' && g.tiles[0] === dr)) {
        dragonPongs++;
        items.push({ name: `${getTileMeta(dr).shortLabel}台`, tai: 1 });
      }
    }
    if (dragonPongs === 3) {
      items.push({ name: '大三元', tai: 8 });
    } else if (dragonPongs === 2 && dragonTiles.includes(d.pair)) {
      items.push({ name: '小三元', tai: 4 });
    }

    // 圈風 / 門風
    const roundWindCode = windTiles[ctx.windRound % 4];
    const seatWindCode = windTiles[ctx.seatWind % 4];
    if (allGroups.some((g) => g.type === 'pong' && g.tiles[0] === roundWindCode)) {
      items.push({ name: `圈風${getTileMeta(roundWindCode).shortLabel}`, tai: 1 });
    }
    if (allGroups.some((g) => g.type === 'pong' && g.tiles[0] === seatWindCode)) {
      items.push({ name: `門風${getTileMeta(seatWindCode).shortLabel}`, tai: 1 });
    }

    // 大四喜 / 小四喜
    const windPongs = windTiles.filter((w) =>
      allGroups.some((g) => g.type === 'pong' && g.tiles[0] === w)
    ).length;
    if (windPongs === 4) {
      items.push({ name: '大四喜', tai: 16 });
    } else if (windPongs === 3 && windTiles.includes(d.pair)) {
      items.push({ name: '小四喜', tai: 8 });
    }

    // 碰碰胡（全部刻子）
    const isAllPongs = allGroups.every((g) => g.type === 'pong');
    if (isAllPongs) {
      items.push({ name: '碰碰胡', tai: 4 });
    }

    // 平胡（無花、無字、全順子、門清非自摸、雙頭聽）
    const isAllChows = allGroups.every((g) => g.type === 'chow');
    if (
      isAllChows &&
      ctx.flowers.length === 0 &&
      !isHonorTile(d.pair) &&
      !ctx.isSelfDraw &&
      isMenQing
    ) {
      items.push({ name: '平胡', tai: 2 });
    }

    // 獨聽（單釣/邊張/嵌張）— 以「去除胡張後是否只聽這 1 張」近似判斷
    const baseWithoutWin = [...ctx.handTiles];
    const idx = baseWithoutWin.indexOf(ctx.winningTile);
    if (idx >= 0) {
      baseWithoutWin.splice(idx, 1);
      const waits = getTenpaiTiles(baseWithoutWin, ctx.melds.length);
      if (waits.length === 1 && waits[0] === ctx.winningTile) {
        items.push({ name: '獨聽', tai: 1 });
      }
    }

    const totalTai = items.reduce((s, x) => s + x.tai, 0);
    if (totalTai > best.totalTai) {
      best = { items, totalTai };
    }
  }

  return best;
}

/** 簡單計算某張手牌的「孤張程度」（供 AI 判斷要打哪一張） */
export function scoreDiscardCandidate(handTiles: string[], candidate: string): number {
  const rest = [...handTiles];
  const idx = rest.indexOf(candidate);
  if (idx >= 0) rest.splice(idx, 1);

  const countSame = rest.filter((t) => t === candidate).length;
  let value = countSame * 14; // 對子/刻子保留價值高

  if (isSuitTile(candidate)) {
    const suit = candidate[0];
    const num = Number(candidate.slice(1));
    const has = (d: number) => rest.includes(`${suit}${num + d}`);
    if (has(-1)) value += 7;
    if (has(1)) value += 7;
    if (has(-2)) value += 3;
    if (has(2)) value += 3;
    // 邊張 1、9 略低價值
    if (num === 1 || num === 9) value -= 2;
  } else {
    // 字牌沒有對子時優先打出
    if (countSame === 0) value -= 5;
  }
  return value;
}

export { sortTiles };
