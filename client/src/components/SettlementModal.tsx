import React from 'react';
import { ClientGameState, getCharacterById } from '@twmj/shared';
import { MahjongTile } from './MahjongTile';

interface SettlementModalProps {
  state: ClientGameState;
  onNextHand: () => void;
  onLeave: () => void;
}

export const SettlementModal: React.FC<SettlementModalProps> = ({ state, onNextHand, onLeave }) => {
  const s = state.settlement;
  if (!s) return null;

  const isDraw = s.reason === 'draw';
  const winner = s.winnerSeat !== undefined ? state.players[s.winnerSeat] : null;
  const winnerChar = winner ? getCharacterById(winner.characterId) : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-[2px]">
      <div className="cute-card w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#fffdf7] p-4 sm:p-6 text-[#1b2a24]">
        {/* 標題列 */}
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            {winnerChar && (
              <div className="h-14 w-14 overflow-hidden rounded-full border-3 border-[#1b2a24] bg-amber-100 shrink-0">
                <img src={winnerChar.avatar} alt={winner?.name} className="h-full w-full object-cover" />
              </div>
            )}
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-emerald-800">
                {isDraw ? '流局（臭莊）' : s.reason === 'tsumo' ? `自摸！${winner?.name}` : `胡牌！${winner?.name}`}
              </h2>
              <p className="text-xs sm:text-sm font-bold text-emerald-900/70">
                {isDraw
                  ? `莊家連 ${s.dealerStreakAfter}，準備開始下一局`
                  : `總計 ${s.totalTai} 台（底 ${state.settings.basePoints} / 台 ${state.settings.pointPerTai}）`}
              </p>
            </div>
          </div>

          {s.winningTile && (
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-black text-amber-700 mb-0.5">胡牌張</span>
              <MahjongTile code={s.winningTile} size="md" highlight />
            </div>
          )}
        </div>

        {/* 勝者攤牌 */}
        {!isDraw && s.winnerSeat !== undefined && (
          <div className="mb-3 rounded-2xl border-2 border-[#1b2a24] bg-emerald-50 p-2.5">
            <div className="flex flex-wrap gap-1 justify-center">
              {s.revealedHands[s.winnerSeat]?.map((tile, i) => (
                <MahjongTile key={i} code={tile} size="xs" highlight={tile === s.winningTile} />
              ))}
            </div>
          </div>
        )}

        {/* 台數明細 */}
        {!isDraw && (
          <div className="mb-4 rounded-2xl border-2 border-[#1b2a24] bg-amber-50/70 p-3">
            <div className="text-xs font-black text-amber-900 mb-1.5">台數明細</div>
            {s.taiItems.length === 0 ? (
              <div className="text-sm font-bold text-amber-900/70">屁胡（0 台，計算底分）</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {s.taiItems.map((item, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-full border-2 border-[#1b2a24] bg-white px-2.5 py-0.5 text-xs font-black"
                  >
                    {item.name}
                    <span className="text-orange-600">+{item.tai}台</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 四家分數結算 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          {state.players.map((p, idx) => {
            const delta = s.scoreDeltas[idx] ?? 0;
            const c = getCharacterById(p.characterId);
            return (
              <div
                key={p.seat}
                className={`rounded-2xl border-2 border-[#1b2a24] p-2 text-center ${
                  idx === s.winnerSeat ? 'bg-yellow-100' : 'bg-white'
                }`}
              >
                <img
                  src={c.avatar}
                  alt={p.name}
                  className="mx-auto mb-1 h-9 w-9 rounded-full border-2 border-[#1b2a24] object-cover bg-white"
                />
                <div className="truncate text-xs font-black">{p.name}</div>
                <div
                  className={`text-sm font-black ${
                    delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </div>
                <div className="text-[11px] font-bold text-slate-600">總分 {p.score}</div>
              </div>
            );
          })}
        </div>

        {/* 操作按鈕 */}
        <div className="flex items-center gap-3">
          <button
            onClick={onLeave}
            className="cute-btn flex-1 rounded-2xl bg-slate-200 px-4 py-2.5 text-sm sm:text-base font-black text-[#1b2a24]"
          >
            回大廳
          </button>
          <button
            onClick={onNextHand}
            className="cute-btn flex-[2] rounded-2xl bg-gradient-to-b from-amber-300 to-orange-400 px-4 py-2.5 text-sm sm:text-base font-black text-[#1b2a24]"
          >
            繼續下一局
          </button>
        </div>
      </div>
    </div>
  );
};
