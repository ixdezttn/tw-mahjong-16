import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClientGameState,
  PendingActionOption,
  PlayerPublicInfo,
  SelfKongOption,
  WIND_NAMES,
  getCharacterById,
  getTileMeta,
} from '@twmj/shared';
import { Volume2, VolumeX, Mic, MicOff, HelpCircle, LogOut, Copy, Check, Users } from 'lucide-react';
import { MahjongTile } from './MahjongTile';
import { ActionButtons } from './ActionButtons';
import { SettlementModal } from './SettlementModal';
import { soundManager } from '../utils/audio';
import { voiceManager } from '../utils/voice';

interface GameTableProps {
  state: ClientGameState;
  onDiscard: (tile: string) => void;
  onClaim: (action: PendingActionOption | null) => void;
  onSelfHu: () => void;
  onSelfKong: (opt: SelfKongOption) => void;
  onStartGame: () => void;
  onNextHand: () => void;
  onLeave: () => void;
}

export const GameTable: React.FC<GameTableProps> = ({
  state,
  onDiscard,
  onClaim,
  onSelfHu,
  onSelfKong,
  onStartGame,
  onNextHand,
  onLeave,
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sfxOn, setSfxOn] = useState(soundManager.enabled);
  const [voiceOn, setVoiceOn] = useState(voiceManager.enabled);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [discardPreview, setDiscardPreview] = useState<{
    seq: number;
    seat: number;
    tile: string;
  } | null>(null);
  const lastSeqRef = useRef<number>(0);
  const discardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 相對座位映射：bottom=自己, right=下家, top=對家, left=上家
  const relSeats = useMemo(() => {
    const me = state.mySeat;
    return {
      bottom: me,
      right: (me + 1) % 4,
      top: (me + 2) % 4,
      left: (me + 3) % 4,
    };
  }, [state.mySeat]);

  const isMyTurn = state.phase === 'playing' && state.currentTurn === state.mySeat;

  // 倒數計時
  useEffect(() => {
    if (!state.turnDeadline) {
      setCountdown(null);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((state.turnDeadline! - Date.now()) / 1000));
      setCountdown(left);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [state.turnDeadline]);

  // 播放事件音效與國語報牌語音
  useEffect(() => {
    const ev = state.lastEvent;
    if (!ev || ev.seq <= lastSeqRef.current) return;
    lastSeqRef.current = ev.seq;

    if (ev.type === 'discard') {
      soundManager.playTileClack(1);
      if (ev.tile) {
        if (discardTimerRef.current) clearTimeout(discardTimerRef.current);
        setDiscardPreview({ seq: ev.seq, seat: ev.seat, tile: ev.tile });
        discardTimerRef.current = setTimeout(() => setDiscardPreview(null), 1300);
      }
    } else if (ev.type === 'chow' || ev.type === 'pong' || ev.type === 'kong') {
      soundManager.playClaim();
      if (discardTimerRef.current) clearTimeout(discardTimerRef.current);
      setDiscardPreview(null);
      setBannerText(ev.type === 'chow' ? '吃！' : ev.type === 'pong' ? '碰！' : '槓！');
      setTimeout(() => setBannerText(null), 1350);
    } else if (ev.type === 'hu' || ev.type === 'tsumo') {
      soundManager.playWinFanfare();
      if (discardTimerRef.current) clearTimeout(discardTimerRef.current);
      setDiscardPreview(null);
      setBannerText(ev.type === 'tsumo' ? '自摸！' : '胡牌！');
      setTimeout(() => setBannerText(null), 1600);
    } else if (ev.type === 'flower') {
      soundManager.playTileClack(1.25);
    }

    if (ev.voiceText) {
      voiceManager.speak(ev.voiceText, ev.voiceKey);
    }
  }, [state.lastEvent]);

  // 將剛摸進的牌獨立抽出來，固定擺在手牌最右邊空一格
  const { mainHand, drawnTileRight } = useMemo(() => {
    if (!isMyTurn || !state.drawnTile) {
      return { mainHand: state.myHand, drawnTileRight: null as string | null };
    }
    const idx = state.myHand.indexOf(state.drawnTile);
    if (idx === -1) {
      return { mainHand: state.myHand, drawnTileRight: null as string | null };
    }
    const rest = [...state.myHand];
    const [picked] = rest.splice(idx, 1);
    return { mainHand: rest, drawnTileRight: picked };
  }, [isMyTurn, state.myHand, state.drawnTile]);

  // 輪到自己換牌或非自己回合時清除選取
  useEffect(() => {
    if (!isMyTurn) setSelectedKey(null);
  }, [isMyTurn, state.myHand.length]);

  const handleTileClick = (key: string, tile: string) => {
    soundManager.unlock();
    if (!isMyTurn) {
      soundManager.playTileSelect();
      setSelectedKey(selectedKey === key ? null : key);
      return;
    }
    if (selectedKey === key) {
      // 第二次點擊出牌（手機防誤觸）
      soundManager.playTileClack(1.05);
      setSelectedKey(null);
      onDiscard(tile);
    } else {
      soundManager.playTileSelect();
      setSelectedKey(key);
    }
  };

  const selectedTileCode = useMemo(() => {
    if (!selectedKey) return null;
    if (selectedKey === 'drawn') return drawnTileRight;
    if (selectedKey.startsWith('hand-')) {
      const idx = Number(selectedKey.slice(5));
      return mainHand[idx] ?? null;
    }
    return null;
  }, [selectedKey, drawnTileRight, mainHand]);

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(state.roomCode).catch(() => {});
    setCopied(true);
    soundManager.playButton();
    setTimeout(() => setCopied(false), 1500);
  };

  const toggleSfx = () => {
    soundManager.enabled = !sfxOn;
    setSfxOn(!sfxOn);
    if (!sfxOn) soundManager.playButton();
  };

  const toggleVoice = () => {
    const next = !voiceOn;
    voiceManager.enabled = next;
    setVoiceOn(next);
    soundManager.playButton();
    if (next) voiceManager.speak('國語報牌已開啟');
  };

  const renderPlayerBadge = (player: PlayerPublicInfo, compact = false) => {
    const ch = getCharacterById(player.characterId);
    const isTurn = state.phase === 'playing' && state.currentTurn === player.seat;
    const isDealer = state.dealerSeat === player.seat;
    const seatWind = WIND_NAMES[(player.seat - state.dealerSeat + 4) % 4];

    return (
      <div
        className={`relative flex items-center gap-1.5 sm:gap-2 rounded-2xl border-2 border-[#1b2a24] bg-[#0b3d2e]/85 px-2 py-1 text-white shadow-md backdrop-blur-[2px] ${
          isTurn ? 'animate-turn-glow ring-3 ring-yellow-300' : ''
        }`}
      >
        <div className="relative shrink-0">
          <div className={`${compact ? 'h-9 w-9 sm:h-11 sm:w-11' : 'h-10 w-10 sm:h-12 sm:w-12'} overflow-hidden rounded-full border-2 border-amber-300 bg-white`}>
            <img src={ch.avatar} alt={player.name} className="h-full w-full object-contain p-0.5" />
          </div>
          {isDealer && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#1b2a24] bg-amber-300 text-[10px] font-black text-[#1b2a24]">
              莊
            </span>
          )}
          <span className="absolute -bottom-1 -left-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#1b2a24] bg-emerald-700 text-[9px] font-black text-amber-200">
            {seatWind}
          </span>
        </div>

        <div className="min-w-0 leading-tight">
          <div className="max-w-[74px] sm:max-w-[96px] truncate text-[10px] sm:text-xs font-black text-amber-100">
            {player.name}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold text-emerald-200">
            <span>{player.score}分</span>
            {player.flowers.length > 0 && (
              <span className="text-[9px] font-black text-rose-200">
                花{player.flowers.length}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderHandBacks = (count: number, maxShown = 13) => {
    if (count <= 0) return null;
    const shown = Math.min(count, maxShown);
    return (
      <div className="flex items-center gap-1 rounded-full bg-black/25 px-1.5 py-0.5">
        <div className="flex items-center">
          {Array.from({ length: shown }).map((_, i) => (
            <div key={i} className="tile-back h-3 w-2 sm:h-3.5 sm:w-2.5 rounded-[2px] -ml-[2px] first:ml-0" />
          ))}
        </div>
        <span className="text-[9px] sm:text-[10px] font-black text-emerald-100">{count}</span>
      </div>
    );
  };

  const renderMelds = (player: PlayerPublicInfo, size: 'river' | 'xs' | 'sm' = 'river') => {
    if (player.melds.length === 0) return null;
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {player.melds.map((m, mi) => (
          <div key={mi} className="flex items-center gap-[1px] rounded-md bg-black/20 p-[1.5px]">
            {m.tiles.map((t, ti) => (
              <MahjongTile
                key={ti}
                code={t}
                back={m.type === 'kong_closed' && ti > 0 && ti < 3}
                size={size}
              />
            ))}
          </div>
        ))}
      </div>
    );
  };

  const renderDiscards = (seat: number, maxCols = 10) => {
    const p = state.players[seat];
    if (!p || p.discards.length === 0) return null;
    const hasMyClaim = state.availableClaims.length > 0;
    return (
      <div
        className="grid gap-[2px] justify-center"
        style={{ gridTemplateColumns: `repeat(${maxCols}, min-content)` }}
      >
        {p.discards.map((tile, i) => {
          const isLatest = state.lastDiscard?.seat === seat && i === p.discards.length - 1;
          const isClaimableTile = isLatest && hasMyClaim;
          const matchesSelected = !!selectedTileCode && tile === selectedTileCode;
          return (
            <div key={`${seat}-${i}`} className="relative">
              <MahjongTile
                code={tile}
                size="river"
                highlight={isLatest || matchesSelected}
                className={
                  isClaimableTile
                    ? 'z-10 ring-3 sm:ring-4 ring-rose-400 shadow-[0_0_16px_rgba(251,113,133,0.95)] animate-pulse'
                    : ''
                }
              />
              {isClaimableTile && (
                <div className="pointer-events-none absolute -inset-[3px] z-20 rounded-[5px] border-2 border-dashed border-yellow-200" />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // 等待開局的連線房間大廳（尚未按下開始）
  if (state.phase === 'lobby') {
    const humanCount = state.players.filter((p) => p.id && !p.isAI).length;
    const isHost = state.players[state.mySeat]?.isHost;

    return (
      <div className="mj-table-bg flex h-[100dvh] w-full items-center justify-center p-4">
        <div className="cute-card w-full max-w-lg rounded-3xl bg-[#fffdf7] p-5 text-[#1b2a24]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-emerald-800">等待牌咖入座</h2>
              <p className="text-xs font-bold text-emerald-900/70">
                目前 {humanCount} 位真人，開始時空位會自動補 AI！
              </p>
            </div>
            <button
              onClick={copyRoomCode}
              className="cute-btn flex items-center gap-1.5 rounded-2xl bg-amber-200 px-3 py-1.5 text-sm font-black"
            >
              房號 {state.roomCode}
              {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
            {state.players.map((p, idx) => {
              const occupied = !!p.id;
              const ch = getCharacterById(p.characterId);
              return (
                <div
                  key={idx}
                  className={`flex flex-col items-center rounded-2xl border-2 p-2.5 ${
                    occupied ? 'border-[#1b2a24] bg-emerald-50' : 'border-dashed border-emerald-900/30 bg-slate-50'
                  }`}
                >
                  <div className="h-14 w-14 overflow-hidden rounded-full border-2 border-[#1b2a24] bg-white mb-1.5">
                    {occupied ? (
                      <img src={ch.avatar} alt={p.name} className="h-full w-full object-contain p-0.5" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-emerald-900/35">
                        <Users className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="text-xs font-black truncate max-w-full">{occupied ? p.name : 'AI 補位待命'}</div>
                  <div className="text-[10px] font-bold text-emerald-700">{WIND_NAMES[idx]}風</div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onLeave}
              className="cute-btn flex-1 rounded-2xl bg-slate-200 py-2.5 text-sm font-black"
            >
              離開
            </button>
            <button
              disabled={!isHost}
              onClick={() => {
                soundManager.playButton();
                onStartGame();
              }}
              className="cute-btn flex-[2] rounded-2xl bg-gradient-to-b from-amber-300 to-orange-400 py-2.5 text-base font-black disabled:opacity-50"
            >
              {isHost ? '開始對戰（空位補AI）' : '等待房主開始…'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const me = state.players[relSeats.bottom];
  const right = state.players[relSeats.right];
  const top = state.players[relSeats.top];
  const left = state.players[relSeats.left];

  return (
    <div className="mj-table-bg relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden">
      {/* 頂部 HUD（參考圖左上圈風 + 對家 + 右上圓形控制鈕） */}
      <div className="relative z-20 flex items-start justify-between px-2 sm:px-4 pt-1 sm:pt-1.5 pointer-events-none">
        {/* 左上：圈風、剩餘牌數、房號 */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 sm:gap-2">
          <div className="rounded-2xl border-2 border-amber-300/80 bg-[#0b3d2e]/85 px-2 sm:px-3 py-0.5 sm:py-1 text-amber-200 shadow">
            <span className="text-[11px] sm:text-sm font-black">
              {WIND_NAMES[state.windRound % 4]}風圈
            </span>
            {state.dealerStreak > 0 && (
              <span className="ml-1 rounded-full bg-amber-300 px-1.5 text-[9px] font-black text-[#1b2a24]">
                連{state.dealerStreak}
              </span>
            )}
          </div>
          <div className="rounded-2xl border-2 border-white/25 bg-black/30 px-2 py-0.5 sm:py-1 text-[10px] sm:text-xs font-black text-emerald-100">
            餘 <span className="text-amber-300">{state.wallRemaining}</span> 張
          </div>
          <button
            onClick={copyRoomCode}
            className="hidden sm:flex items-center gap-1 rounded-2xl border-2 border-white/25 bg-black/30 px-2 py-0.5 sm:py-1 text-[10px] sm:text-xs font-black text-white hover:bg-black/45"
          >
            房號 {state.roomCode}
            {copied ? <Check className="h-3 w-3 text-lime-300" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>

        {/* 對家資訊、明牌與牌背（緊湊單行排列不遮擋牌河） */}
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {renderPlayerBadge(top, true)}
            {renderHandBacks(top.handCount, 8)}
          </div>
          {renderMelds(top, 'river')}
        </div>

        {/* 右上：圓形圖示按鈕 */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-2">
          <button
            onClick={toggleSfx}
            className="cute-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-gradient-to-b from-emerald-300 to-emerald-500 text-[#1b2a24]"
            title="切換音效"
          >
            {sfxOn ? <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
          <button
            onClick={toggleVoice}
            className="cute-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-gradient-to-b from-sky-300 to-sky-500 text-[#1b2a24]"
            title="切換國語報牌"
          >
            {voiceOn ? <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <MicOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
          <button
            onClick={() => setShowHelp((v) => !v)}
            className="cute-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-gradient-to-b from-indigo-300 to-indigo-500 text-white"
            title="說明"
          >
            <HelpCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            onClick={onLeave}
            className="cute-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-gradient-to-b from-rose-300 to-rose-500 text-white"
            title="離開房間"
          >
            <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      {/* 中央對戰牌桌區（左家 / 中央四方牌河與輪盤 / 右家） */}
      <div className="relative z-10 flex flex-1 min-h-0 items-center justify-between px-1.5 sm:px-4 gap-1 sm:gap-2">
        {/* 左家（上家） */}
        <div className="flex flex-col items-start gap-1 shrink-0 max-w-[140px]">
          {renderPlayerBadge(left, true)}
          {renderHandBacks(left.handCount, 8)}
          {renderMelds(left, 'river')}
        </div>

        {/* 中央：四家牌河與方位輪盤（絕不裁切任何牌河） */}
        <div className="relative flex flex-1 max-w-[700px] min-h-0 flex-col items-center justify-center gap-1 py-0.5">
          {/* 對家牌河 */}
          <div className="flex items-end justify-center min-h-[26px]">
            {renderDiscards(relSeats.top, 10)}
          </div>

          {/* 左右牌河 + 方位輪盤 */}
          <div className="flex w-full items-center justify-center gap-1.5 sm:gap-3">
            <div className="flex justify-end w-[36%] max-w-[220px]">
              {renderDiscards(relSeats.left, 6)}
            </div>

            {/* 中央方位羅盤與倒數（參考圖正中央元素） */}
            <div className="relative flex h-13 w-13 sm:h-16 sm:w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 sm:border-3 border-amber-300/80 bg-[#0b3d2e] text-white shadow-inner">
              <span
                className={`text-[9px] sm:text-[10px] font-black leading-none ${
                  state.currentTurn === relSeats.top ? 'text-yellow-300 scale-110' : 'text-emerald-200/70'
                }`}
              >
                {WIND_NAMES[(relSeats.top - state.dealerSeat + 4) % 4]}
              </span>
              <div className="my-[1px] flex w-full items-center justify-around px-0.5">
                <span
                  className={`text-[9px] sm:text-[10px] font-black ${
                    state.currentTurn === relSeats.left ? 'text-yellow-300 scale-110' : 'text-emerald-200/70'
                  }`}
                >
                  {WIND_NAMES[(relSeats.left - state.dealerSeat + 4) % 4]}
                </span>
                <span className={`text-sm sm:text-lg font-black leading-none ${countdown !== null && countdown <= 5 ? 'text-rose-300 animate-pulse' : 'text-amber-300'}`}>
                  {countdown ?? '--'}
                </span>
                <span
                  className={`text-[9px] sm:text-[10px] font-black ${
                    state.currentTurn === relSeats.right ? 'text-yellow-300 scale-110' : 'text-emerald-200/70'
                  }`}
                >
                  {WIND_NAMES[(relSeats.right - state.dealerSeat + 4) % 4]}
                </span>
              </div>
              <span
                className={`text-[9px] sm:text-[10px] font-black leading-none ${
                  state.currentTurn === relSeats.bottom ? 'text-yellow-300 scale-110' : 'text-emerald-200/70'
                }`}
              >
                {WIND_NAMES[(relSeats.bottom - state.dealerSeat + 4) % 4]}
              </span>
            </div>

            <div className="flex justify-start w-[36%] max-w-[220px]">
              {renderDiscards(relSeats.right, 6)}
            </div>
          </div>

          {/* 自家牌河 */}
          <div className="flex items-start justify-center min-h-[26px]">
            {renderDiscards(relSeats.bottom, 10)}
          </div>
        </div>

        {/* 右家（下家） */}
        <div className="flex flex-col items-end gap-1 shrink-0 max-w-[140px]">
          {renderPlayerBadge(right, true)}
          {renderHandBacks(right.handCount, 8)}
          {renderMelds(right, 'river')}
        </div>
      </div>

      {/* 聽牌小提示（左上靠手牌上方） */}
      {state.tenpaiList.length > 0 && (
        <div className="relative z-20 flex items-center gap-1.5 px-3 pb-1.5">
          <div className="cute-card flex items-center gap-2 rounded-2xl bg-amber-100/95 px-2.5 py-1.5 text-[#1b2a24]">
            <span className="text-xs font-black text-amber-800 shrink-0">聽牌</span>
            <div className="flex items-center gap-1.5">
              {state.tenpaiList.slice(0, 8).map((item) => (
                <div key={item.tile} className="relative flex flex-col items-center">
                  <MahjongTile code={item.tile} size="river" />
                  <span className="mt-2 rounded-full bg-emerald-700 px-1.5 py-[1px] text-[9px] sm:text-[10px] font-black text-white leading-tight whitespace-nowrap">
                    剩{item.remaining}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 底部自家手牌區（放大清晰、手機好點、不壓縮中央牌河） */}
      <div className="relative z-20 w-full px-1.5 sm:px-4 pb-[max(4px,env(safe-area-inset-bottom))] pt-0.5 bg-gradient-to-t from-[#083326]/90 via-[#0d4d3a]/55 to-transparent">
        {/* 自家頭像與狀態提示 */}
        <div className="mb-0.5 flex items-end justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {renderPlayerBadge(me, true)}
            {renderMelds(me, 'river')}
          </div>

          <div className="flex items-center gap-2">
            {isMyTurn ? (
              <span className="rounded-full border-2 border-[#1b2a24] bg-amber-300 px-2.5 sm:px-3 py-0.5 text-[11px] sm:text-sm font-black text-[#1b2a24] shadow">
                {selectedKey !== null && selectedTileCode
                  ? `再點一次打出「${getTileMeta(selectedTileCode).name}」`
                  : '輪到你出牌！'}
              </span>
            ) : (
              <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-emerald-100">
                {state.lastEvent?.text ?? '等待對手出牌…'}
              </span>
            )}
          </div>
        </div>

        {/* 自家 16/17 張手牌（剛摸到的牌固定擺在最右側並空一格） */}
        <div className="flex items-end justify-center gap-[2px] sm:gap-[3px] overflow-x-auto pb-1 pt-2">
          {mainHand.map((tile, idx) => {
            const key = `hand-${idx}`;
            return (
              <MahjongTile
                key={`${key}-${tile}`}
                code={tile}
                size="lg"
                selected={selectedKey === key}
                onClick={() => handleTileClick(key, tile)}
              />
            );
          })}
          {drawnTileRight && (
            <MahjongTile
              key={`drawn-${drawnTileRight}-${state.myHand.length}`}
              code={drawnTileRight}
              size="lg"
              selected={selectedKey === 'drawn'}
              className="ml-3 sm:ml-5"
              onClick={() => handleTileClick('drawn', drawnTileRight)}
            />
          )}
        </div>
      </div>

      {/* 動作大圓鈕（胡 / 摸 / 槓 / 碰 / 吃 / 取消） */}
      <ActionButtons
        availableClaims={state.availableClaims}
        canSelfHu={state.canSelfHu}
        selfKongs={state.selfKongs}
        onClaim={onClaim}
        onSelfHu={onSelfHu}
        onSelfKong={onSelfKong}
      />

      {/* 每位玩家出牌時放大預覽；若此張可吃/碰/槓/胡，則持續用亮框標示在中央 */}
      {!bannerText && (() => {
        const isClaimingNow = state.availableClaims.length > 0 && state.lastDiscard !== null;
        const target = isClaimingNow
          ? { key: `claim-${state.lastDiscard!.seat}-${state.lastDiscard!.tile}`, seat: state.lastDiscard!.seat, tile: state.lastDiscard!.tile }
          : discardPreview
          ? { key: `disc-${discardPreview.seq}`, seat: discardPreview.seat, tile: discardPreview.tile }
          : null;
        if (!target) return null;

        const who = state.players[target.seat];
        const ch = who ? getCharacterById(who.characterId) : null;
        const claimLabels = isClaimingNow
          ? Array.from(
              new Set(
                state.availableClaims.map((c) =>
                  c.type === 'hu' ? '胡' : c.type === 'kong' ? '槓' : c.type === 'pong' ? '碰' : '吃'
                )
              )
            ).join(' / ')
          : null;

        return (
          <div
            key={target.key}
            className={`pointer-events-none fixed left-1/2 top-[43%] z-30 ${
              isClaimingNow ? '-translate-x-1/2 -translate-y-1/2' : 'animate-discard-pop'
            }`}
          >
            <div
              className={`cute-card flex flex-col items-center gap-1 rounded-2xl bg-[#fffdf7]/95 px-3 py-2 shadow-2xl ${
                isClaimingNow ? 'ring-4 ring-rose-400 shadow-[0_0_24px_rgba(251,113,133,0.85)]' : ''
              }`}
            >
              {isClaimingNow && claimLabels && (
                <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-[10px] font-black text-white tracking-wide">
                  可 {claimLabels}！
                </span>
              )}
              {who && ch && (
                <div className="flex items-center gap-1">
                  <img
                    src={ch.avatar}
                    alt={who.name}
                    className="h-5 w-5 rounded-full border border-[#1b2a24] bg-white object-contain"
                  />
                  <span className="max-w-[90px] truncate text-[11px] font-black text-emerald-900">
                    {who.name}
                  </span>
                </div>
              )}
              <MahjongTile code={target.tile} size="xl" highlight />
              <span className="mt-1 text-xs font-black text-[#1b2a24]">
                {getTileMeta(target.tile).name}
              </span>
            </div>
          </div>
        );
      })()}

      {/* 動作大字幕特效（吃！碰！槓！胡！） */}
      {bannerText && (
        <div className="pointer-events-none fixed left-1/2 top-[44%] z-40 animate-float-pop">
          <div className="text-5xl sm:text-7xl font-black text-amber-300 drop-shadow-[0_6px_0_#1b2a24] tracking-wider">
            {bannerText}
          </div>
        </div>
      )}

      {/* 簡易操作說明彈窗 */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="cute-card max-w-sm rounded-3xl bg-[#fffdf7] p-5 text-[#1b2a24]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black text-emerald-800 mb-2">快速操作說明</h3>
            <ul className="space-y-1.5 text-sm font-bold text-emerald-950/90">
              <li>• 點第 1 次選牌（並高亮牌河相同牌），再點第 2 次出牌。</li>
              <li>• 採用標準台灣 16 張（144 張含 8 張花牌自動補花）。</li>
              <li>• 搶答優先權：胡 &gt; 槓 &gt; 碰 &gt; 吃。</li>
              <li>• 國語報牌已預留 MP3 接口：放至 <code className="rounded bg-emerald-100 px-1 text-xs">public/audio/zh-TW/</code> 即可自動替換。</li>
            </ul>
            <button
              onClick={() => setShowHelp(false)}
              className="cute-btn mt-4 w-full rounded-2xl bg-amber-300 py-2 text-sm font-black"
            >
              知道了！
            </button>
          </div>
        </div>
      )}

      {/* 結算畫面 */}
      {state.phase === 'settlement' && (
        <SettlementModal state={state} onNextHand={onNextHand} onLeave={onLeave} />
      )}
    </div>
  );
};
