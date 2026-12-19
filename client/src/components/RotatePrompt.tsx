import React, { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';

export const RotatePrompt: React.FC = () => {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const mobileLike = window.innerWidth < 720;
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortraitMobile(mobileLike && portrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0c4736]/95 p-6 text-center text-white backdrop-blur-sm">
      <div className="cute-card max-w-xs rounded-3xl bg-[#fffdf7] p-6 text-[#1b2a24]">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 border-3 border-[#1b2a24]">
          <RotateCw className="h-8 w-8 text-emerald-700 animate-spin" style={{ animationDuration: '3.5s' }} />
        </div>
        <h2 className="text-xl font-black mb-2">橫放手機更好打牌！</h2>
        <p className="text-sm font-medium text-emerald-900/80 mb-5">
          台灣 16 張手牌較寬，旋轉成橫向畫面會超清楚、更好點選喔～
        </p>
        <button
          onClick={() => setDismissed(true)}
          className="cute-btn w-full rounded-2xl bg-amber-300 px-4 py-2.5 text-sm font-black text-[#1b2a24]"
        >
          先維持直向遊玩
        </button>
      </div>
    </div>
  );
};
