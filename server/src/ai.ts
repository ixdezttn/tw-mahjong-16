import { PendingActionOption } from '@twmj/shared';
import { scoreDiscardCandidate } from './rules.js';

/** AI 挑選要打出的牌（傾向打最孤立的牌，尤其單張字牌或邊張） */
export function chooseAiDiscard(handTiles: string[]): string {
  if (handTiles.length === 0) return '';
  let worstTile = handTiles[0];
  let worstScore = Infinity;

  for (const tile of handTiles) {
    const score = scoreDiscardCandidate(handTiles, tile) + Math.random() * 1.2;
    if (score < worstScore) {
      worstScore = score;
      worstTile = tile;
    }
  }
  return worstTile;
}

/** AI 面對吃/碰/槓/胡時的決策 */
export function chooseAiClaim(options: PendingActionOption[]): PendingActionOption | null {
  // 必胡
  const hu = options.find((o) => o.type === 'hu');
  if (hu) return hu;

  // 槓優先
  const kong = options.find((o) => o.type === 'kong');
  if (kong && Math.random() < 0.75) return kong;

  // 碰高機率
  const pong = options.find((o) => o.type === 'pong');
  if (pong && Math.random() < 0.65) return pong;

  // 吃適度機率
  const chow = options.find((o) => o.type === 'chow');
  if (chow && Math.random() < 0.45) return chow;

  return null;
}
