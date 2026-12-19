import {
  CHARACTERS,
  ClientGameState,
  GamePhase,
  LastActionEvent,
  Meld,
  PendingActionOption,
  PlayerPublicInfo,
  RoomSettings,
  SelfKongOption,
  SettlementResult,
  buildStandardDeck,
  getTileMeta,
  isFlowerTile,
  sortTiles,
} from '@twmj/shared';
import { chooseAiClaim, chooseAiDiscard } from './ai.js';
import {
  calculateTaiwanTai,
  canOpenKongTile,
  canPongTile,
  canWinHand,
  getChowOptions,
  getSelfKongOptions,
  getTenpaiTiles,
} from './rules.js';

export interface SeatPlayer {
  seat: number;
  id: string;
  name: string;
  characterId: string;
  isAI: boolean;
  isHost: boolean;
  connected: boolean;
  socketId: string | null;
  score: number;
  hand: string[];
  melds: Meld[];
  flowers: string[];
  discards: string[];
  isReady: boolean;
  drawnTile: string | null;
}

interface PendingClaim {
  seat: number;
  options: PendingActionOption[];
  chosen: PendingActionOption | null | 'undecided';
}

const DEFAULT_SETTINGS: RoomSettings = {
  basePoints: 30,
  pointPerTai: 10,
  totalRounds: 1, // 預設東風戰（1圈），可調成 4（一將）
  turnSeconds: 20,
  enableVoice: true,
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class MahjongGame {
  readonly roomCode: string;
  settings: RoomSettings;
  phase: GamePhase = 'lobby';
  players: (SeatPlayer | null)[] = [null, null, null, null];

  private wall: string[] = [];
  private dealerSeat = 0;
  private dealerStreak = 0;
  private windRound = 0;
  private handNumber = 0;
  private currentTurn = 0;
  private dice: [number, number, number] = [1, 1, 1];
  private lastDiscard: { seat: number; tile: string } | null = null;
  private pendingClaims: PendingClaim[] = [];
  private lastDrawWasKong = false;
  private turnDeadline: number | null = null;
  private settlement: SettlementResult | null = null;
  private eventSeq = 0;
  private lastEvent: LastActionEvent | null = null;
  private timerHandle: ReturnType<typeof setTimeout> | null = null;
  private aiHandle: ReturnType<typeof setTimeout> | null = null;
  private onStateChange: () => void;
  started = false;

  constructor(roomCode: string, settings: Partial<RoomSettings> | undefined, onStateChange: () => void) {
    this.roomCode = roomCode;
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.onStateChange = onStateChange;
  }

  private emitEvent(partial: Omit<LastActionEvent, 'seq'>): void {
    this.eventSeq++;
    this.lastEvent = { seq: this.eventSeq, ...partial };
  }

  private clearTimers(): void {
    if (this.timerHandle) {
      clearTimeout(this.timerHandle);
      this.timerHandle = null;
    }
    if (this.aiHandle) {
      clearTimeout(this.aiHandle);
      this.aiHandle = null;
    }
  }

  private notify(): void {
    this.onStateChange();
  }

  addHumanPlayer(player: { id: string; name: string; characterId: string; socketId: string; isHost: boolean }): number {
    const emptySeat = this.players.findIndex((p) => p === null);
    if (emptySeat === -1) return -1;

    this.players[emptySeat] = {
      seat: emptySeat,
      id: player.id,
      name: player.name.trim() || `牌咖${emptySeat + 1}`,
      characterId: player.characterId || CHARACTERS[emptySeat].id,
      isAI: false,
      isHost: player.isHost,
      connected: true,
      socketId: player.socketId,
      score: 1000,
      hand: [],
      melds: [],
      flowers: [],
      discards: [],
      isReady: true,
      drawnTile: null,
    };
    this.notify();
    return emptySeat;
  }

  fillWithAI(): void {
    const usedChars = new Set(this.players.filter(Boolean).map((p) => p!.characterId));
    for (let seat = 0; seat < 4; seat++) {
      if (this.players[seat] !== null) continue;
      const availableChar = CHARACTERS.find((c) => !usedChars.has(c.id)) ?? CHARACTERS[seat];
      usedChars.add(availableChar.id);
      this.players[seat] = {
        seat,
        id: `ai-${this.roomCode}-${seat}`,
        name: `${availableChar.name}(AI)`,
        characterId: availableChar.id,
        isAI: true,
        isHost: false,
        connected: true,
        socketId: null,
        score: 1000,
        hand: [],
        melds: [],
        flowers: [],
        discards: [],
        isReady: true,
        drawnTile: null,
      };
    }
  }

  updatePlayerInfo(seat: number, name: string, characterId: string): void {
    const p = this.players[seat];
    if (!p || p.isAI) return;
    p.name = name.trim() || p.name;
    p.characterId = characterId || p.characterId;
    this.notify();
  }

  startGame(): void {
    if (this.started && this.phase !== 'lobby' && this.phase !== 'finished') return;
    this.fillWithAI();
    this.started = true;
    this.dealerSeat = 0;
    this.dealerStreak = 0;
    this.windRound = 0;
    this.handNumber = 0;
    for (const p of this.players) {
      if (p) p.score = 1000;
    }
    this.startNextHand();
  }

  startNextHand(): void {
    this.clearTimers();
    this.handNumber++;
    this.settlement = null;
    this.lastDiscard = null;
    this.pendingClaims = [];
    this.lastDrawWasKong = false;

    this.dice = [
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
      Math.floor(Math.random() * 6) + 1,
    ];

    this.wall = shuffle(buildStandardDeck());
    for (const p of this.players) {
      if (!p) continue;
      p.hand = [];
      p.melds = [];
      p.flowers = [];
      p.discards = [];
      p.drawnTile = null;
    }

    // 發牌：每位玩家先拿 16 張，莊家多拿 1 張（共 17 張）
    for (let i = 0; i < 16; i++) {
      for (let s = 0; s < 4; s++) {
        const seat = (this.dealerSeat + s) % 4;
        const p = this.players[seat]!;
        const tile = this.wall.pop()!;
        p.hand.push(tile);
      }
    }
    // 莊家開門多摸 1 張
    const dealer = this.players[this.dealerSeat]!;
    const extra = this.wall.pop()!;
    dealer.hand.push(extra);
    dealer.drawnTile = extra;

    // 全部補花
    for (let s = 0; s < 4; s++) {
      const seat = (this.dealerSeat + s) % 4;
      this.replaceFlowersForSeat(seat);
    }

    // 重新整理手牌
    for (const p of this.players) {
      if (p) {
        p.hand = sortTiles(p.hand);
      }
    }

    this.phase = 'playing';
    this.currentTurn = this.dealerSeat;
    this.emitEvent({
      type: 'draw',
      seat: this.dealerSeat,
      text: `第 ${this.handNumber} 局開始！${dealer.name} 當莊`,
      voiceText: '開局',
    });

    this.scheduleTurnAction();
    this.notify();
  }

  private replaceFlowersForSeat(seat: number): boolean {
    const p = this.players[seat];
    if (!p) return false;
    let replaced = false;
    let found = true;
    while (found) {
      found = false;
      const idx = p.hand.findIndex((t) => isFlowerTile(t));
      if (idx >= 0) {
        const [flower] = p.hand.splice(idx, 1);
        p.flowers.push(flower);
        if (this.wall.length === 0) {
          return true;
        }
        const replacement = this.wall.shift()!; // 從牌尾補花
        p.hand.push(replacement);
        p.drawnTile = replacement;
        replaced = true;
        found = true;
      }
    }
    return replaced;
  }

  private drawTileForSeat(seat: number, fromBack: boolean): boolean {
    const p = this.players[seat]!;
    // 台灣 16 張剩餘鐵八墩（16張）流局
    if (this.wall.length <= 16) {
      this.finishDrawGame();
      return false;
    }

    const tile = fromBack ? this.wall.shift()! : this.wall.pop()!;
    p.hand.push(tile);
    p.drawnTile = tile;
    this.lastDrawWasKong = fromBack;

    // 若摸到花牌，自動補花直到非花
    if (isFlowerTile(tile)) {
      p.hand.pop();
      p.flowers.push(tile);
      this.emitEvent({
        type: 'flower',
        seat,
        tile,
        text: `${p.name} 補花：${getTileMeta(tile).name}`,
        voiceText: '補花',
        voiceKey: 'flower',
      });
      return this.drawTileForSeat(seat, true);
    }

    p.hand = sortTiles(p.hand);
    return true;
  }

  private scheduleTurnAction(): void {
    this.clearTimers();
    if (this.phase !== 'playing') return;

    const p = this.players[this.currentTurn];
    if (!p) return;

    this.turnDeadline = Date.now() + this.settings.turnSeconds * 1000;

    if (p.isAI || !p.connected) {
      this.aiHandle = setTimeout(() => {
        if (this.phase !== 'playing' || this.currentTurn !== p.seat) return;
        // 檢查 AI 能否自摸
        if (canWinHand(p.hand, p.melds.length)) {
          this.handleSelfHu(p.seat);
          return;
        }
        // AI 出牌
        const discardTile = chooseAiDiscard(p.hand);
        this.handleDiscard(p.seat, discardTile);
      }, 850 + Math.floor(Math.random() * 450));
    } else {
      // 真人超時自動出牌（優先出剛摸的牌）
      this.timerHandle = setTimeout(() => {
        if (this.phase !== 'playing' || this.currentTurn !== p.seat) return;
        const autoTile = p.drawnTile && p.hand.includes(p.drawnTile) ? p.drawnTile : p.hand[p.hand.length - 1];
        if (autoTile) {
          this.handleDiscard(p.seat, autoTile);
        }
      }, this.settings.turnSeconds * 1000 + 300);
    }
  }

  private scheduleClaimsTimer(): void {
    this.clearTimers();
    if (this.phase !== 'claiming') return;

    this.turnDeadline = Date.now() + 12 * 1000;

    // 讓所有 AI 先決定
    const hasAIUndecided = this.pendingClaims.some((c) => {
      const p = this.players[c.seat]!;
      return (p.isAI || !p.connected) && c.chosen === 'undecided';
    });

    if (hasAIUndecided) {
      this.aiHandle = setTimeout(() => {
        if (this.phase !== 'claiming') return;
        for (const c of this.pendingClaims) {
          const p = this.players[c.seat]!;
          if ((p.isAI || !p.connected) && c.chosen === 'undecided') {
            c.chosen = chooseAiClaim(c.options);
          }
        }
        this.resolveClaimsIfReady();
      }, 750);
    }

    // 超時自動過牌
    this.timerHandle = setTimeout(() => {
      if (this.phase !== 'claiming') return;
      for (const c of this.pendingClaims) {
        if (c.chosen === 'undecided') c.chosen = null;
      }
      this.resolveClaimsIfReady();
    }, 12 * 1000 + 300);
  }

  handleDiscard(seat: number, tile: string): boolean {
    if (this.phase !== 'playing' || this.currentTurn !== seat) return false;
    const p = this.players[seat];
    if (!p) return false;

    const idx = p.hand.indexOf(tile);
    if (idx === -1) return false;

    p.hand.splice(idx, 1);
    p.hand = sortTiles(p.hand);
    p.drawnTile = null;
    p.discards.push(tile);
    this.lastDiscard = { seat, tile };
    this.lastDrawWasKong = false;

    const meta = getTileMeta(tile);
    this.emitEvent({
      type: 'discard',
      seat,
      tile,
      text: `${p.name} 打出 ${meta.name}`,
      voiceText: meta.name,
      voiceKey: meta.voiceKey,
    });

    // 檢查其他 3 家是否可 胡 / 槓 / 碰 / 吃
    this.pendingClaims = [];
    for (let offset = 1; offset <= 3; offset++) {
      const otherSeat = (seat + offset) % 4;
      const other = this.players[otherSeat]!;
      const options: PendingActionOption[] = [];

      if (canWinHand([...other.hand, tile], other.melds.length)) {
        options.push({ type: 'hu', targetTile: tile });
      }
      if (canOpenKongTile(other.hand, tile) && this.wall.length > 16) {
        options.push({ type: 'kong', targetTile: tile });
      }
      if (canPongTile(other.hand, tile)) {
        options.push({ type: 'pong', targetTile: tile });
      }
      if (offset === 1) {
        options.push(...getChowOptions(other.hand, tile));
      }

      if (options.length > 0) {
        this.pendingClaims.push({
          seat: otherSeat,
          options,
          chosen: 'undecided',
        });
      }
    }

    if (this.pendingClaims.length > 0) {
      this.phase = 'claiming';
      this.scheduleClaimsTimer();
      this.notify();
    } else {
      this.advanceToNextTurn((seat + 1) % 4);
    }
    return true;
  }

  handleClaimResponse(seat: number, action: PendingActionOption | null): boolean {
    if (this.phase !== 'claiming') return false;
    const claim = this.pendingClaims.find((c) => c.seat === seat);
    if (!claim || claim.chosen !== 'undecided') return false;

    if (action === null) {
      claim.chosen = null;
    } else {
      const matched = claim.options.find((opt) => {
        if (opt.type !== action.type) return false;
        if (opt.type === 'chow') {
          return JSON.stringify(opt.tiles) === JSON.stringify(action.tiles);
        }
        return true;
      });
      if (!matched) return false;
      claim.chosen = matched;
    }

    this.resolveClaimsIfReady();
    return true;
  }

  private resolveClaimsIfReady(): void {
    const priority = (t: string | undefined) => {
      if (t === 'hu') return 4;
      if (t === 'kong') return 3;
      if (t === 'pong') return 2;
      if (t === 'chow') return 1;
      return 0;
    };

    // 若還有人沒表態，檢查是否已經有人選了「最高優先權且不低於其他未決者」
    const undecidedMax = Math.max(
      0,
      ...this.pendingClaims
        .filter((c) => c.chosen === 'undecided')
        .map((c) => Math.max(...c.options.map((o) => priority(o.type))))
    );

    const decidedChoices = this.pendingClaims
      .filter((c) => c.chosen !== 'undecided' && c.chosen !== null)
      .sort((a, b) => {
        const pa = priority(a.chosen && a.chosen !== 'undecided' ? a.chosen.type : undefined);
        const pb = priority(b.chosen && b.chosen !== 'undecided' ? b.chosen.type : undefined);
        if (pb !== pa) return pb - pa;
        // 同優先權以離放槍者最近（逆時針順序）優先
        const from = this.lastDiscard?.seat ?? 0;
        return ((a.seat - from + 4) % 4) - ((b.seat - from + 4) % 4);
      });

    if (decidedChoices.length > 0) {
      const top = decidedChoices[0];
      const topPrio = priority(top.chosen && top.chosen !== 'undecided' ? top.chosen.type : undefined);
      if (topPrio >= undecidedMax && undecidedMax === 0) {
        this.executeClaim(top.seat, top.chosen as PendingActionOption);
        return;
      }
      if (topPrio > undecidedMax) {
        this.executeClaim(top.seat, top.chosen as PendingActionOption);
        return;
      }
    }

    const stillWaiting = this.pendingClaims.some((c) => c.chosen === 'undecided');
    if (stillWaiting) {
      this.notify();
      return;
    }

    // 全部過牌
    const discardSeat = this.lastDiscard?.seat ?? this.currentTurn;
    this.pendingClaims = [];
    this.advanceToNextTurn((discardSeat + 1) % 4);
  }

  private executeClaim(seat: number, action: PendingActionOption): void {
    this.clearTimers();
    const discard = this.lastDiscard;
    if (!discard) return;

    const p = this.players[seat]!;
    const fromPlayer = this.players[discard.seat]!;
    this.pendingClaims = [];

    if (action.type === 'hu') {
      this.finishRonWin(seat, discard.seat, discard.tile);
      return;
    }

    // 從放槍者牌河移出被叫的那張
    fromPlayer.discards.pop();
    this.lastDiscard = null;

    if (action.type === 'pong') {
      this.removeTiles(p.hand, [discard.tile, discard.tile]);
      p.melds.push({
        type: 'pong',
        tiles: [discard.tile, discard.tile, discard.tile],
        calledTile: discard.tile,
        fromSeat: discard.seat,
      });
      this.phase = 'playing';
      this.currentTurn = seat;
      p.drawnTile = null;
      this.emitEvent({
        type: 'pong',
        seat,
        tile: discard.tile,
        text: `${p.name} 碰 ${getTileMeta(discard.tile).name}`,
        voiceText: '碰',
        voiceKey: 'pong',
      });
      this.scheduleTurnAction();
      this.notify();
      return;
    }

    if (action.type === 'kong') {
      this.removeTiles(p.hand, [discard.tile, discard.tile, discard.tile]);
      p.melds.push({
        type: 'kong_open',
        tiles: [discard.tile, discard.tile, discard.tile, discard.tile],
        calledTile: discard.tile,
        fromSeat: discard.seat,
      });
      this.phase = 'playing';
      this.currentTurn = seat;
      this.emitEvent({
        type: 'kong',
        seat,
        tile: discard.tile,
        text: `${p.name} 槓 ${getTileMeta(discard.tile).name}`,
        voiceText: '槓',
        voiceKey: 'kong',
      });
      if (this.drawTileForSeat(seat, true)) {
        this.scheduleTurnAction();
        this.notify();
      }
      return;
    }

    if (action.type === 'chow' && action.tiles) {
      this.removeTiles(p.hand, action.tiles);
      const meldTiles = sortTiles([...action.tiles, discard.tile]);
      p.melds.push({
        type: 'chow',
        tiles: meldTiles,
        calledTile: discard.tile,
        fromSeat: discard.seat,
      });
      this.phase = 'playing';
      this.currentTurn = seat;
      p.drawnTile = null;
      this.emitEvent({
        type: 'chow',
        seat,
        tile: discard.tile,
        text: `${p.name} 吃 ${action.comboLabel ?? getTileMeta(discard.tile).name}`,
        voiceText: '吃',
        voiceKey: 'chow',
      });
      this.scheduleTurnAction();
      this.notify();
    }
  }

  handleSelfKong(seat: number, opt: SelfKongOption): boolean {
    if (this.phase !== 'playing' || this.currentTurn !== seat) return false;
    const p = this.players[seat]!;
    const available = getSelfKongOptions(p.hand, p.melds);
    const matched = available.find((o) => o.type === opt.type && o.tile === opt.tile);
    if (!matched) return false;

    if (matched.type === 'kong_closed') {
      this.removeTiles(p.hand, [matched.tile, matched.tile, matched.tile, matched.tile]);
      p.melds.push({
        type: 'kong_closed',
        tiles: [matched.tile, matched.tile, matched.tile, matched.tile],
      });
    } else {
      const m = p.melds.find((x) => x.type === 'pong' && x.tiles[0] === matched.tile);
      if (!m) return false;
      this.removeTiles(p.hand, [matched.tile]);
      m.type = 'kong_add';
      m.tiles.push(matched.tile);
    }

    this.emitEvent({
      type: 'kong',
      seat,
      tile: matched.tile,
      text: `${p.name} 槓 ${getTileMeta(matched.tile).name}`,
      voiceText: '槓',
      voiceKey: 'kong',
    });

    if (this.drawTileForSeat(seat, true)) {
      this.scheduleTurnAction();
      this.notify();
    }
    return true;
  }

  handleSelfHu(seat: number): boolean {
    if (this.phase !== 'playing' || this.currentTurn !== seat) return false;
    const p = this.players[seat]!;
    if (!canWinHand(p.hand, p.melds.length)) return false;

    this.clearTimers();
    const winningTile = p.drawnTile ?? p.hand[p.hand.length - 1];
    const seatWind = (seat - this.dealerSeat + 4) % 4;

    const { items, totalTai } = calculateTaiwanTai({
      handTiles: p.hand,
      melds: p.melds,
      flowers: p.flowers,
      winningTile,
      isSelfDraw: true,
      isDealer: seat === this.dealerSeat,
      dealerStreak: this.dealerStreak,
      windRound: this.windRound,
      seatWind,
      isLastTile: this.wall.length <= 16,
      isKongWin: this.lastDrawWasKong,
      isRobbingKong: false,
      isFirstTurn: false,
    });

    const eachPay = this.settings.basePoints + totalTai * this.settings.pointPerTai;
    const scoreDeltas = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) {
      if (s === seat) {
        scoreDeltas[s] = eachPay * 3;
      } else {
        scoreDeltas[s] = -eachPay;
      }
      this.players[s]!.score += scoreDeltas[s];
    }

    this.applyDealerRotation(seat);
    this.phase = 'settlement';
    this.turnDeadline = null;
    this.settlement = {
      reason: 'tsumo',
      winnerSeat: seat,
      winningTile,
      taiItems: items,
      totalTai,
      scoreDeltas,
      dealerStreakAfter: this.dealerStreak,
      revealedHands: this.players.map((pl) => sortTiles(pl?.hand ?? [])),
    };
    this.emitEvent({
      type: 'tsumo',
      seat,
      tile: winningTile,
      text: `${p.name} 自摸！(${totalTai} 台)`,
      voiceText: '自摸',
      voiceKey: 'tsumo',
    });
    this.notify();
    return true;
  }

  private finishRonWin(winnerSeat: number, loserSeat: number, winningTile: string): void {
    const winner = this.players[winnerSeat]!;
    const loser = this.players[loserSeat]!;
    const fullHand = sortTiles([...winner.hand, winningTile]);
    const seatWind = (winnerSeat - this.dealerSeat + 4) % 4;

    const { items, totalTai } = calculateTaiwanTai({
      handTiles: fullHand,
      melds: winner.melds,
      flowers: winner.flowers,
      winningTile,
      isSelfDraw: false,
      isDealer: winnerSeat === this.dealerSeat,
      dealerStreak: this.dealerStreak,
      windRound: this.windRound,
      seatWind,
      isLastTile: this.wall.length <= 16,
      isKongWin: false,
      isRobbingKong: false,
      isFirstTurn: false,
    });

    const pay = this.settings.basePoints + totalTai * this.settings.pointPerTai;
    const scoreDeltas = [0, 0, 0, 0];
    scoreDeltas[winnerSeat] = pay;
    scoreDeltas[loserSeat] = -pay;
    winner.score += pay;
    loser.score -= pay;

    this.applyDealerRotation(winnerSeat);
    this.phase = 'settlement';
    this.turnDeadline = null;
    this.settlement = {
      reason: 'ron',
      winnerSeat,
      loserSeat,
      winningTile,
      taiItems: items,
      totalTai,
      scoreDeltas,
      dealerStreakAfter: this.dealerStreak,
      revealedHands: this.players.map((pl, s) => (s === winnerSeat ? fullHand : sortTiles(pl?.hand ?? []))),
    };
    this.emitEvent({
      type: 'hu',
      seat: winnerSeat,
      tile: winningTile,
      text: `${winner.name} 胡牌！(${totalTai} 台)`,
      voiceText: '胡了',
      voiceKey: 'hu',
    });
    this.notify();
  }

  private finishDrawGame(): void {
    this.clearTimers();
    this.dealerStreak++; // 台灣麻將臭莊連莊
    this.phase = 'settlement';
    this.turnDeadline = null;
    this.settlement = {
      reason: 'draw',
      taiItems: [],
      totalTai: 0,
      scoreDeltas: [0, 0, 0, 0],
      dealerStreakAfter: this.dealerStreak,
      revealedHands: this.players.map((pl) => sortTiles(pl?.hand ?? [])),
    };
    this.emitEvent({
      type: 'draw_game',
      seat: this.dealerSeat,
      text: '流局（臭莊），莊家連莊！',
      voiceText: '流局',
      voiceKey: 'draw_game',
    });
    this.notify();
  }

  private applyDealerRotation(winnerSeat: number): void {
    if (winnerSeat === this.dealerSeat) {
      this.dealerStreak++;
    } else {
      this.dealerStreak = 0;
      const nextDealer = (this.dealerSeat + 1) % 4;
      if (nextDealer === 0) {
        this.windRound++;
      }
      this.dealerSeat = nextDealer;
    }
  }

  private advanceToNextTurn(seat: number): void {
    this.phase = 'playing';
    this.currentTurn = seat;
    if (this.drawTileForSeat(seat, false)) {
      this.scheduleTurnAction();
      this.notify();
    }
  }

  private removeTiles(hand: string[], targets: string[]): void {
    for (const t of targets) {
      const idx = hand.indexOf(t);
      if (idx >= 0) hand.splice(idx, 1);
    }
  }

  private countVisibleTile(tile: string, mySeat: number): number {
    let seen = 0;
    for (const p of this.players) {
      if (!p) continue;
      seen += p.discards.filter((t) => t === tile).length;
      for (const m of p.melds) {
        seen += m.tiles.filter((t) => t === tile).length;
      }
      if (p.seat === mySeat) {
        seen += p.hand.filter((t) => t === tile).length;
      }
    }
    return Math.max(0, 4 - seen);
  }

  buildClientState(forSeat: number): ClientGameState {
    const me = this.players[forSeat];
    const playersPublic: PlayerPublicInfo[] = this.players.map((p, idx) =>
      p
        ? {
            seat: p.seat,
            id: p.id,
            name: p.name,
            characterId: p.characterId,
            isAI: p.isAI,
            isHost: p.isHost,
            connected: p.connected,
            score: p.score,
            handCount: p.hand.length,
            melds: p.melds,
            flowers: p.flowers,
            discards: p.discards,
            isReady: p.isReady,
          }
        : {
            seat: idx,
            id: '',
            name: '等待加入…',
            characterId: CHARACTERS[idx].id,
            isAI: false,
            isHost: false,
            connected: false,
            score: 1000,
            handCount: 0,
            melds: [],
            flowers: [],
            discards: [],
            isReady: false,
          }
    );

    const claim = this.phase === 'claiming' ? this.pendingClaims.find((c) => c.seat === forSeat && c.chosen === 'undecided') : undefined;
    const isMyTurn = this.phase === 'playing' && this.currentTurn === forSeat && !!me;

    const tenpaiTiles = me && me.hand.length === (5 - me.melds.length) * 3 + 1 ? getTenpaiTiles(me.hand, me.melds.length) : [];
    const tenpaiList = tenpaiTiles.map((t) => ({
      tile: t,
      remaining: this.countVisibleTile(t, forSeat),
    }));

    return {
      roomCode: this.roomCode,
      phase: this.phase,
      settings: this.settings,
      mySeat: forSeat,
      players: playersPublic,
      myHand: me ? sortTiles(me.hand) : [],
      drawnTile: me ? me.drawnTile : null,
      currentTurn: this.currentTurn,
      dealerSeat: this.dealerSeat,
      dealerStreak: this.dealerStreak,
      windRound: this.windRound,
      handNumber: this.handNumber,
      wallRemaining: Math.max(0, this.wall.length - 16),
      dice: this.dice,
      lastDiscard: this.lastDiscard,
      availableClaims: claim ? claim.options : [],
      canSelfHu: isMyTurn && canWinHand(me!.hand, me!.melds.length),
      selfKongs: isMyTurn ? getSelfKongOptions(me!.hand, me!.melds) : [],
      tenpaiList,
      turnDeadline: this.turnDeadline,
      settlement: this.settlement,
      lastEvent: this.lastEvent,
      started: this.started,
    };
  }

  dispose(): void {
    this.clearTimers();
  }
}
