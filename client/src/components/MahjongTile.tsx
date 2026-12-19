import React from 'react';
import { FLOWER_NAMES, HONOR_SHORT, getTileMeta } from '@twmj/shared';

interface MahjongTileProps {
  code?: string;
  back?: boolean;
  size?: 'river' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  selected?: boolean;
  highlight?: boolean;
  dimmed?: boolean;
  horizontal?: boolean;
  className?: string;
  onClick?: () => void;
  title?: string;
}

const SIZE_CLASSES: Record<NonNullable<MahjongTileProps['size']>, string> = {
  river: 'mj-tile-river rounded-[3px] sm:rounded-[4px]',
  xs: 'w-[20px] h-[28px] sm:w-[25px] sm:h-[34px] rounded-[4px]',
  sm: 'w-[26px] h-[36px] sm:w-[32px] sm:h-[44px] rounded-[5px]',
  md: 'w-[34px] h-[48px] sm:w-[40px] sm:h-[56px] rounded-[6px]',
  lg: 'mj-tile-hand rounded-[5px] sm:rounded-[7px]',
  xl: 'w-[46px] h-[64px] rounded-[8px]',
};

const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

// 筒子圓點座標（標準麻將佈局，viewBox 0 0 100 130）
const PIN_DOTS: Record<number, { x: number; y: number; color: string; r: number }[]> = {
  1: [{ x: 50, y: 65, color: '#dc2626', r: 24 }],
  2: [
    { x: 50, y: 38, color: '#16a34a', r: 16 },
    { x: 50, y: 92, color: '#1d4ed8', r: 16 },
  ],
  3: [
    { x: 28, y: 30, color: '#1d4ed8', r: 14 },
    { x: 50, y: 65, color: '#dc2626', r: 14 },
    { x: 72, y: 100, color: '#16a34a', r: 14 },
  ],
  4: [
    { x: 30, y: 36, color: '#1d4ed8', r: 14 },
    { x: 70, y: 36, color: '#16a34a', r: 14 },
    { x: 30, y: 94, color: '#16a34a', r: 14 },
    { x: 70, y: 94, color: '#1d4ed8', r: 14 },
  ],
  5: [
    { x: 28, y: 32, color: '#1d4ed8', r: 13 },
    { x: 72, y: 32, color: '#16a34a', r: 13 },
    { x: 50, y: 65, color: '#dc2626', r: 13 },
    { x: 28, y: 98, color: '#16a34a', r: 13 },
    { x: 72, y: 98, color: '#1d4ed8', r: 13 },
  ],
  6: [
    { x: 31, y: 28, color: '#16a34a', r: 13 },
    { x: 69, y: 28, color: '#16a34a', r: 13 },
    { x: 31, y: 68, color: '#dc2626', r: 13 },
    { x: 69, y: 68, color: '#dc2626', r: 13 },
    { x: 31, y: 102, color: '#dc2626', r: 13 },
    { x: 69, y: 102, color: '#dc2626', r: 13 },
  ],
  7: [
    { x: 26, y: 24, color: '#16a34a', r: 11.5 },
    { x: 50, y: 34, color: '#16a34a', r: 11.5 },
    { x: 74, y: 44, color: '#16a34a', r: 11.5 },
    { x: 31, y: 74, color: '#dc2626', r: 12 },
    { x: 69, y: 74, color: '#dc2626', r: 12 },
    { x: 31, y: 104, color: '#dc2626', r: 12 },
    { x: 69, y: 104, color: '#dc2626', r: 12 },
  ],
  8: [
    { x: 31, y: 22, color: '#1d4ed8', r: 11.5 },
    { x: 69, y: 22, color: '#1d4ed8', r: 11.5 },
    { x: 31, y: 51, color: '#1d4ed8', r: 11.5 },
    { x: 69, y: 51, color: '#1d4ed8', r: 11.5 },
    { x: 31, y: 80, color: '#1d4ed8', r: 11.5 },
    { x: 69, y: 80, color: '#1d4ed8', r: 11.5 },
    { x: 31, y: 109, color: '#1d4ed8', r: 11.5 },
    { x: 69, y: 109, color: '#1d4ed8', r: 11.5 },
  ],
  9: [
    { x: 24, y: 28, color: '#16a34a', r: 11.5 },
    { x: 50, y: 28, color: '#16a34a', r: 11.5 },
    { x: 76, y: 28, color: '#16a34a', r: 11.5 },
    { x: 24, y: 65, color: '#dc2626', r: 11.5 },
    { x: 50, y: 65, color: '#dc2626', r: 11.5 },
    { x: 76, y: 65, color: '#dc2626', r: 11.5 },
    { x: 24, y: 102, color: '#1d4ed8', r: 11.5 },
    { x: 50, y: 102, color: '#1d4ed8', r: 11.5 },
    { x: 76, y: 102, color: '#1d4ed8', r: 11.5 },
  ],
};

// 索子竹節座標
const SOU_STICKS: Record<number, { x: number; y: number; h: number; color: string; rot?: number }[]> = {
  2: [
    { x: 50, y: 36, h: 42, color: '#15803d' },
    { x: 50, y: 94, h: 42, color: '#15803d' },
  ],
  3: [
    { x: 50, y: 32, h: 38, color: '#15803d' },
    { x: 30, y: 92, h: 40, color: '#15803d' },
    { x: 70, y: 92, h: 40, color: '#15803d' },
  ],
  4: [
    { x: 32, y: 36, h: 40, color: '#1d4ed8' },
    { x: 68, y: 36, h: 40, color: '#15803d' },
    { x: 32, y: 94, h: 40, color: '#15803d' },
    { x: 68, y: 94, h: 40, color: '#1d4ed8' },
  ],
  5: [
    { x: 28, y: 34, h: 38, color: '#1d4ed8' },
    { x: 72, y: 34, h: 38, color: '#15803d' },
    { x: 50, y: 65, h: 36, color: '#dc2626' },
    { x: 28, y: 96, h: 38, color: '#15803d' },
    { x: 72, y: 96, h: 38, color: '#1d4ed8' },
  ],
  6: [
    { x: 28, y: 36, h: 40, color: '#15803d' },
    { x: 50, y: 36, h: 40, color: '#15803d' },
    { x: 72, y: 36, h: 40, color: '#15803d' },
    { x: 28, y: 94, h: 40, color: '#15803d' },
    { x: 50, y: 94, h: 40, color: '#15803d' },
    { x: 72, y: 94, h: 40, color: '#15803d' },
  ],
  7: [
    { x: 50, y: 27, h: 30, color: '#dc2626' },
    { x: 26, y: 65, h: 30, color: '#15803d' },
    { x: 50, y: 65, h: 30, color: '#15803d' },
    { x: 74, y: 65, h: 30, color: '#15803d' },
    { x: 26, y: 103, h: 30, color: '#1d4ed8' },
    { x: 50, y: 103, h: 30, color: '#1d4ed8' },
    { x: 74, y: 103, h: 30, color: '#1d4ed8' },
  ],
  8: [
    { x: 24, y: 30, h: 32, color: '#15803d' },
    { x: 50, y: 30, h: 32, color: '#15803d', rot: 22 },
    { x: 76, y: 30, h: 32, color: '#15803d' },
    { x: 24, y: 65, h: 32, color: '#15803d' },
    { x: 76, y: 65, h: 32, color: '#15803d' },
    { x: 24, y: 100, h: 32, color: '#15803d' },
    { x: 50, y: 100, h: 32, color: '#15803d', rot: -22 },
    { x: 76, y: 100, h: 32, color: '#15803d' },
  ],
  9: [
    { x: 24, y: 27, h: 30, color: '#15803d' },
    { x: 50, y: 27, h: 30, color: '#1d4ed8' },
    { x: 76, y: 27, h: 30, color: '#dc2626' },
    { x: 24, y: 65, h: 30, color: '#15803d' },
    { x: 50, y: 65, h: 30, color: '#1d4ed8' },
    { x: 76, y: 65, h: 30, color: '#dc2626' },
    { x: 24, y: 103, h: 30, color: '#15803d' },
    { x: 50, y: 103, h: 30, color: '#1d4ed8' },
    { x: 76, y: 103, h: 30, color: '#dc2626' },
  ],
};

function renderTileSvg(code: string) {
  const suit = code[0];
  const num = Number(code.slice(1));

  if (suit === 'm') {
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full">
        <text
          x="50"
          y="55"
          textAnchor="middle"
          fill="#1f2937"
          fontSize="50"
          fontWeight="900"
          fontFamily="Noto Sans TC, Microsoft JhengHei, sans-serif"
        >
          {CN_NUM[num]}
        </text>
        <text
          x="50"
          y="108"
          textAnchor="middle"
          fill="#dc2626"
          fontSize="48"
          fontWeight="900"
          fontFamily="Noto Sans TC, Microsoft JhengHei, sans-serif"
        >
          萬
        </text>
      </svg>
    );
  }

  if (suit === 'p') {
    const dots = PIN_DOTS[num] ?? [];
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full">
        {dots.map((d, i) => (
          <g key={i}>
            <circle cx={d.x} cy={d.y} r={d.r} fill={d.color} stroke="#1b2a24" strokeWidth="2.5" />
            <circle cx={d.x} cy={d.y} r={d.r * 0.52} fill="none" stroke="#fffdf7" strokeWidth="3.2" />
            <circle cx={d.x} cy={d.y} r={d.r * 0.22} fill="#fffdf7" />
          </g>
        ))}
      </svg>
    );
  }

  if (suit === 's') {
    if (num === 1) {
      // 可愛版一索（翡翠小鳥）
      return (
        <svg viewBox="0 0 100 130" className="w-full h-full">
          <ellipse cx="50" cy="70" rx="22" ry="30" fill="#16a34a" stroke="#1b2a24" strokeWidth="3" />
          <circle cx="50" cy="36" r="14" fill="#dc2626" stroke="#1b2a24" strokeWidth="3" />
          <polygon points="62,33 78,38 62,43" fill="#f59e0b" stroke="#1b2a24" strokeWidth="2" />
          <circle cx="52" cy="34" r="3" fill="#1b2a24" />
          <path d="M34 65 Q50 52 66 65 Q50 82 34 65" fill="#bbf7d0" stroke="#1b2a24" strokeWidth="2" />
          <rect x="42" y="98" width="6" height="16" rx="2" fill="#f59e0b" />
          <rect x="52" y="98" width="6" height="16" rx="2" fill="#f59e0b" />
        </svg>
      );
    }
    const sticks = SOU_STICKS[num] ?? [];
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full">
        {sticks.map((s, i) => (
          <g key={i} transform={`translate(${s.x}, ${s.y}) rotate(${s.rot ?? 0})`}>
            <rect
              x="-6.5"
              y={-s.h / 2}
              width="13"
              height={s.h}
              rx="6"
              fill={s.color}
              stroke="#1b2a24"
              strokeWidth="2"
            />
            <rect x="-5" y="-2.5" width="10" height="5" rx="2" fill="#fffdf7" />
          </g>
        ))}
      </svg>
    );
  }

  if (suit === 'w') {
    const ch = HONOR_SHORT[code] ?? '東';
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full">
        <text
          x="50"
          y="85"
          textAnchor="middle"
          fill="#111827"
          fontSize="66"
          fontWeight="900"
          fontFamily="Noto Sans TC, Microsoft JhengHei, sans-serif"
        >
          {ch}
        </text>
      </svg>
    );
  }

  if (suit === 'd') {
    if (code === 'd3') {
      // 白板（經典藍框）
      return (
        <svg viewBox="0 0 100 130" className="w-full h-full">
          <rect
            x="16"
            y="18"
            width="68"
            height="94"
            rx="8"
            fill="none"
            stroke="#1d4ed8"
            strokeWidth="7"
          />
          <rect
            x="26"
            y="28"
            width="48"
            height="74"
            rx="4"
            fill="none"
            stroke="#93c5fd"
            strokeWidth="2.5"
          />
        </svg>
      );
    }
    const ch = code === 'd1' ? '中' : '發';
    const color = code === 'd1' ? '#dc2626' : '#15803d';
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full">
        <text
          x="50"
          y="86"
          textAnchor="middle"
          fill={color}
          fontSize="68"
          fontWeight="900"
          fontFamily="Noto Sans TC, Microsoft JhengHei, sans-serif"
        >
          {ch}
        </text>
      </svg>
    );
  }

  // 花牌 f1-f8
  const label = FLOWER_NAMES[code] ?? '花';
  const isRed = num <= 4;
  return (
    <svg viewBox="0 0 100 130" className="w-full h-full">
      <circle cx="50" cy="65" r="34" fill={isRed ? '#ffe4e6' : '#dcfce7'} stroke={isRed ? '#e11d48' : '#15803d'} strokeWidth="4" />
      <text
        x="50"
        y="83"
        textAnchor="middle"
        fill={isRed ? '#be123c' : '#166534'}
        fontSize="52"
        fontWeight="900"
      >
        {label}
      </text>
      <text x="50" y="26" textAnchor="middle" fill={isRed ? '#be123c' : '#166534'} fontSize="22" fontWeight="900">
        {isRed ? num : num - 4}
      </text>
    </svg>
  );
}

export const MahjongTile: React.FC<MahjongTileProps> = ({
  code,
  back = false,
  size = 'md',
  selected = false,
  highlight = false,
  dimmed = false,
  horizontal = false,
  className = '',
  onClick,
  title,
}) => {
  const clickable = !!onClick;
  const meta = code ? getTileMeta(code) : null;

  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') onClick?.();
            }
          : undefined
      }
      title={title ?? meta?.name}
      className={[
        'relative flex items-center justify-center shrink-0 transition-transform duration-150',
        back ? 'tile-back' : 'tile-face',
        SIZE_CLASSES[size],
        selected ? '-translate-y-3 sm:-translate-y-4 ring-4 ring-yellow-300 z-20' : '',
        highlight ? 'ring-3 ring-amber-300 shadow-[0_0_12px_rgba(253,224,71,0.85)]' : '',
        dimmed ? 'opacity-65' : '',
        horizontal ? 'rotate-90 mx-1' : '',
        clickable ? 'cursor-pointer active:scale-95 hover:-translate-y-1.5' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {back || !code ? (
        <div className="w-[70%] h-[70%] rounded-[3px] border border-white/25 bg-white/10" />
      ) : (
        <div className="w-[90%] h-[90%] flex items-center justify-center pointer-events-none">
          {renderTileSvg(code)}
        </div>
      )}
    </div>
  );
};
