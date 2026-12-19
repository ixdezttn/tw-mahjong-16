import React, { useState } from 'react';
import { PendingActionOption, SelfKongOption } from '@twmj/shared';
import { MahjongTile } from './MahjongTile';

interface ActionButtonsProps {
  availableClaims: PendingActionOption[];
  canSelfHu: boolean;
  selfKongs: SelfKongOption[];
  onClaim: (action: PendingActionOption | null) => void;
  onSelfHu: () => void;
  onSelfKong: (opt: SelfKongOption) => void;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  availableClaims,
  canSelfHu,
  selfKongs,
  onClaim,
  onSelfHu,
  onSelfKong,
}) => {
  const [showChowPicker, setShowChowPicker] = useState(false);

  const huClaim = availableClaims.find((c) => c.type === 'hu');
  const pongClaim = availableClaims.find((c) => c.type === 'pong');
  const kongClaim = availableClaims.find((c) => c.type === 'kong');
  const chowClaims = availableClaims.filter((c) => c.type === 'chow');

  const hasAnyClaim = availableClaims.length > 0;
  const hasAnySelf = canSelfHu || selfKongs.length > 0;
  if (!hasAnyClaim && !hasAnySelf) return null;

  return (
    <div className="fixed right-3 sm:right-6 bottom-[clamp(66px,15vh,108px)] z-30 flex flex-col items-end gap-2">
      {/* 吃牌組合選擇列 */}
      {showChowPicker && chowClaims.length > 1 && (
        <div className="cute-card flex items-center gap-2 rounded-2xl bg-[#fffdf7]/95 p-2.5">
          {chowClaims.map((opt, idx) => (
            <button
              key={idx}
              onClick={() => {
                setShowChowPicker(false);
                onClaim(opt);
              }}
              className="cute-btn flex items-center gap-1 rounded-xl bg-emerald-100 px-2 py-1.5 hover:bg-emerald-200"
            >
              {[...(opt.tiles ?? []), opt.targetTile ?? '']
                .sort()
                .map((t, i) => (
                  <MahjongTile key={i} code={t} size="xs" />
                ))}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* 吃 */}
        {chowClaims.length > 0 && (
          <button
            onClick={() => {
              if (chowClaims.length === 1) {
                onClaim(chowClaims[0]);
              } else {
                setShowChowPicker((v) => !v);
              }
            }}
            className="action-orb flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 text-2xl sm:text-3xl font-black text-white"
          >
            吃
          </button>
        )}

        {/* 碰 */}
        {pongClaim && (
          <button
            onClick={() => onClaim(pongClaim)}
            className="action-orb flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-gradient-to-b from-sky-400 to-blue-600 text-2xl sm:text-3xl font-black text-white"
          >
            碰
          </button>
        )}

        {/* 槓（明槓 / 暗槓 / 加槓） */}
        {kongClaim && (
          <button
            onClick={() => onClaim(kongClaim)}
            className="action-orb flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-gradient-to-b from-violet-400 to-purple-600 text-2xl sm:text-3xl font-black text-white"
          >
            槓
          </button>
        )}

        {selfKongs.map((sk, idx) => (
          <button
            key={idx}
            onClick={() => onSelfKong(sk)}
            className="action-orb flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-gradient-to-b from-violet-400 to-purple-600 text-2xl sm:text-3xl font-black text-white"
          >
            槓
          </button>
        ))}

        {/* 胡 / 自摸（參考圖大金橙圓鈕） */}
        {(huClaim || canSelfHu) && (
          <button
            onClick={() => {
              if (canSelfHu) onSelfHu();
              else if (huClaim) onClaim(huClaim);
            }}
            className="action-orb animate-bounce flex h-16 w-16 sm:h-[74px] sm:w-[74px] items-center justify-center rounded-full bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-3xl sm:text-4xl font-black text-[#fffdf7] drop-shadow"
            style={{ animationDuration: '1.2s' }}
          >
            {canSelfHu ? '摸' : '胡'}
          </button>
        )}

        {/* 取消（參考圖青藍圓鈕） */}
        {hasAnyClaim && (
          <button
            onClick={() => {
              setShowChowPicker(false);
              onClaim(null);
            }}
            className="action-orb flex h-13 w-13 sm:h-15 sm:w-15 items-center justify-center rounded-full bg-gradient-to-b from-teal-500/90 to-slate-700/90 text-sm sm:text-base font-black text-white"
          >
            取消
          </button>
        )}
      </div>
    </div>
  );
};
