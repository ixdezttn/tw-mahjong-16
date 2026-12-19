export type MeldType = 'chow' | 'pong' | 'kong_open' | 'kong_closed' | 'kong_add';

export interface Meld {
  type: MeldType;
  tiles: string[];        // 已排序的牌，例如 ['m2','m3','m4'] 或 ['p5','p5','p5']
  calledTile?: string;    // 吃/碰/槓別人的那一張
  fromSeat?: number;      // 來自哪個座位 (0..3)
}

export interface RoomSettings {
  basePoints: number;     // 底（預設 30）
  pointPerTai: number;    // 台（預設 10）
  totalRounds: number;    // 總圈數（1=東風戰, 4=一將）
  turnSeconds: number;    // 出牌倒數秒數
  enableVoice: boolean;   // 房間預設開啟國語報牌
}

export interface PlayerPublicInfo {
  seat: number;           // 0..3 (東/南/西/北 初始方位)
  id: string;
  name: string;
  characterId: string;
  isAI: boolean;
  isHost: boolean;
  connected: boolean;
  score: number;
  handCount: number;      // 手牌張數（不暴露別人的牌）
  melds: Meld[];
  flowers: string[];
  discards: string[];
  isReady: boolean;
}

export type ClaimActionType = 'hu' | 'pong' | 'kong' | 'chow';

export interface PendingActionOption {
  type: ClaimActionType;
  tiles?: string[];       // 若為吃牌，表示玩家手中需拿出的兩張牌（如 ['m2','m4']）
  targetTile?: string;    // 要吃/碰/槓/胡的那張牌
  comboLabel?: string;    // 例如 "2-3-4萬"
}

export interface SelfKongOption {
  type: 'kong_closed' | 'kong_add';
  tile: string;
}

export interface TaiItem {
  name: string;
  tai: number;
}

export interface SettlementResult {
  reason: 'ron' | 'tsumo' | 'draw';
  winnerSeat?: number;
  loserSeat?: number;     // 放槍者座位（自摸與流局為 undefined）
  winningTile?: string;
  taiItems: TaiItem[];
  totalTai: number;
  scoreDeltas: number[];  // 4 家分數變化
  dealerStreakAfter: number;
  revealedHands: string[][]; // 結算攤牌
}

export type GamePhase =
  | 'lobby'
  | 'dealing'
  | 'playing'
  | 'claiming'
  | 'settlement'
  | 'finished';

export interface LastActionEvent {
  seq: number;
  type: 'discard' | 'draw' | 'flower' | 'chow' | 'pong' | 'kong' | 'hu' | 'tsumo' | 'draw_game';
  seat: number;
  tile?: string;
  text: string;
  voiceText?: string;
  voiceKey?: string;
}

export interface ClientGameState {
  roomCode: string;
  phase: GamePhase;
  settings: RoomSettings;
  mySeat: number;
  players: PlayerPublicInfo[];
  myHand: string[];
  drawnTile: string | null;       // 剛摸到的那一張（方便視覺微分離）
  currentTurn: number;            // 目前輪到誰出牌 / 剛出完牌的人
  dealerSeat: number;             // 莊家座位
  dealerStreak: number;           // 連莊次數 (0=初莊)
  windRound: number;              // 0=東風圈, 1=南風圈, 2=西風圈, 3=北風圈
  handNumber: number;             // 第幾局
  wallRemaining: number;          // 牌牆剩餘張數
  dice: [number, number, number];
  lastDiscard: { seat: number; tile: string } | null;
  availableClaims: PendingActionOption[]; // 輪到我搶答的 吃/碰/槓/胡
  canSelfHu: boolean;                     // 輪到我時可自摸
  selfKongs: SelfKongOption[];            // 輪到我時可暗槓/加槓
  tenpaiList: { tile: string; remaining: number }[]; // 目前聽牌清單
  turnDeadline: number | null;            // 倒數截止 timestamp
  settlement: SettlementResult | null;
  lastEvent: LastActionEvent | null;
  started: boolean;
}

export interface LobbyRoomSummary {
  roomCode: string;
  playerCount: number;
  humanCount: number;
  phase: GamePhase;
}

export interface CreateRoomPayload {
  name: string;
  characterId: string;
  settings?: Partial<RoomSettings>;
  singlePlayer?: boolean;
}

export interface JoinRoomPayload {
  roomCode: string;
  name: string;
  characterId: string;
}

export interface RejoinRoomPayload {
  roomCode: string;
  playerId: string;
}

export interface RoomJoinedAck {
  ok: boolean;
  error?: string;
  roomCode?: string;
  playerId?: string;
  seat?: number;
}
