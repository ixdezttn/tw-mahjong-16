import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStandardDeck } from '@twmj/shared';
import { calculateTaiwanTai, canWinHand, getChowOptions, getTenpaiTiles } from './rules.js';

test('標準台灣16張牌堆為144張（含8張花牌）', () => {
  const deck = buildStandardDeck();
  assert.equal(deck.length, 144);
  const flowers = deck.filter((t) => t.startsWith('f'));
  assert.equal(flowers.length, 8);
});

test('17張標準胡牌判定（5面子+1眼）', () => {
  const hand = [
    'm1', 'm2', 'm3',
    'm4', 'm5', 'm6',
    'p2', 'p3', 'p4',
    's5', 's5', 's5',
    'w1', 'w1', 'w1',
    'd1', 'd1',
  ];
  assert.equal(canWinHand(hand, 0), true);
  assert.equal(getTenpaiTiles(hand.slice(0, 16), 0).includes('d1'), true);
});

test('混一色與三元台計算', () => {
  const hand = [
    'm1', 'm1', 'm1',
    'm2', 'm3', 'm4',
    'm7', 'm8', 'm9',
    'd1', 'd1', 'd1',
    'd2', 'd2', 'd2',
    'm5', 'm5',
  ];
  const res = calculateTaiwanTai({
    handTiles: hand,
    melds: [],
    flowers: ['f1'],
    winningTile: 'm5',
    isSelfDraw: true,
    isDealer: true,
    dealerStreak: 1,
    windRound: 0,
    seatWind: 0,
    isLastTile: false,
    isKongWin: false,
    isRobbingKong: false,
    isFirstTurn: false,
  });
  const names = res.items.map((x) => x.name);
  assert.ok(names.includes('莊家'));
  assert.ok(names.includes('連1拉1'));
  assert.ok(names.includes('門清自摸'));
  assert.ok(names.includes('混一色'));
  assert.ok(names.includes('正花'));
  assert.ok(res.totalTai >= 12);
});

test('吃牌組合判斷', () => {
  const options = getChowOptions(['m2', 'm3', 'm5', 'm6'], 'm4');
  assert.equal(options.length, 3);
});
