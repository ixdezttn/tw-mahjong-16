import React, { useState } from 'react';
import { CHARACTERS, RoomSettings } from '@twmj/shared';
import { Users, Play, DoorOpen, Volume2, VolumeX, Mic, MicOff } from 'lucide-react';
import { soundManager } from '../utils/audio';
import { voiceManager } from '../utils/voice';

interface LobbyScreenProps {
  connected: boolean;
  error: string | null;
  onCreateRoom: (payload: {
    name: string;
    characterId: string;
    singlePlayer: boolean;
    settings: Partial<RoomSettings>;
  }) => void;
  onJoinRoom: (payload: { roomCode: string; name: string; characterId: string }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  connected,
  error,
  onCreateRoom,
  onJoinRoom,
}) => {
  const [name, setName] = useState(() => localStorage.getItem('twmj_name') || '可愛牌咖');
  const [characterId, setCharacterId] = useState(() => localStorage.getItem('twmj_char') || CHARACTERS[0].id);
  const [roomCode, setRoomCode] = useState('');
  const [basePoints, setBasePoints] = useState(30);
  const [pointPerTai, setPointPerTai] = useState(10);
  const [sfxOn, setSfxOn] = useState(soundManager.enabled);
  const [voiceOn, setVoiceOn] = useState(voiceManager.enabled);

  const persist = () => {
    localStorage.setItem('twmj_name', name.trim() || '可愛牌咖');
    localStorage.setItem('twmj_char', characterId);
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

  return (
    <div className="mj-table-bg flex h-[100dvh] w-full items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="relative z-10 w-full max-w-4xl">
        {/* 頂部標題與音效控制 */}
        <div className="mb-3 sm:mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="cute-card flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-amber-300 text-2xl">
              🀄
            </div>
            <div>
              <h1 className="text-xl sm:text-3xl font-black text-amber-200 drop-shadow-[0_3px_0_#1b2a24]">
                草裙台灣16張麻將
              </h1>
              <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-emerald-100/90">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    connected ? 'bg-lime-300' : 'bg-rose-400 animate-pulse'
                  }`}
                />
                {connected ? '連線就緒 · 144 張標準含花牌 · 缺位自動補 AI' : '連線中…'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleSfx}
              className="cute-btn flex h-10 w-10 items-center justify-center rounded-full bg-[#fffdf7] text-[#1b2a24]"
              title={sfxOn ? '關閉音效' : '開啟音效'}
            >
              {sfxOn ? <Volume2 className="h-5 w-5 text-emerald-700" /> : <VolumeX className="h-5 w-5 text-slate-400" />}
            </button>
            <button
              onClick={toggleVoice}
              className="cute-btn flex h-10 w-10 items-center justify-center rounded-full bg-[#fffdf7] text-[#1b2a24]"
              title={voiceOn ? '關閉國語報牌' : '開啟國語報牌'}
            >
              {voiceOn ? <Mic className="h-5 w-5 text-sky-600" /> : <MicOff className="h-5 w-5 text-slate-400" />}
            </button>
          </div>
        </div>

        {/* 主卡片 */}
        <div className="cute-card grid grid-cols-1 md:grid-cols-12 gap-4 rounded-3xl bg-[#fffdf7]/95 p-4 sm:p-6 text-[#1b2a24]">
          {/* 左側：暱稱與 4 位可愛角色選擇 */}
          <div className="md:col-span-7 flex flex-col gap-3">
            <div>
              <label className="mb-1 block text-xs font-black text-emerald-900">你的暱稱</label>
              <input
                type="text"
                maxLength={12}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="輸入暱稱"
                className="w-full rounded-2xl border-3 border-[#1b2a24] bg-white px-3.5 py-2 text-base font-black outline-none focus:ring-4 focus:ring-amber-200"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-black text-emerald-900">選擇出戰角色</span>
                <span className="text-[11px] font-bold text-emerald-700/80">4 位草裙夥伴陪你摸牌</span>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                {CHARACTERS.map((ch) => {
                  const selected = characterId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => {
                        soundManager.unlock();
                        soundManager.playButton();
                        setCharacterId(ch.id);
                      }}
                      className={`group flex flex-col items-center rounded-2xl border-3 p-1.5 sm:p-2 transition-all ${
                        selected
                          ? 'border-[#1b2a24] bg-amber-100 shadow-[0_4px_0_#1b2a24] -translate-y-1'
                          : 'border-emerald-900/20 bg-white hover:border-[#1b2a24]/50'
                      }`}
                    >
                      <div className="relative h-14 w-14 sm:h-16 sm:w-16 overflow-hidden rounded-full border-2 border-[#1b2a24] bg-white">
                        <img
                          src={ch.avatar}
                          alt={ch.name}
                          className="h-full w-full object-contain p-0.5 group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <span className="mt-1 text-[11px] sm:text-xs font-black leading-tight text-center">
                        {ch.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 底台設定 */}
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[#1b2a24]/20 bg-emerald-50 px-3 py-2 text-xs font-black">
              <span className="text-emerald-900">底 / 台：</span>
              {[
                { base: 30, tai: 10, label: '30/10' },
                { base: 50, tai: 20, label: '50/20' },
                { base: 100, tai: 20, label: '100/20' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  onClick={() => {
                    soundManager.playButton();
                    setBasePoints(opt.base);
                    setPointPerTai(opt.tai);
                  }}
                  className={`rounded-full border-2 border-[#1b2a24] px-2.5 py-0.5 ${
                    basePoints === opt.base && pointPerTai === opt.tai
                      ? 'bg-amber-300 text-[#1b2a24]'
                      : 'bg-white text-emerald-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 右側：開始遊戲與 2-4 人連線 */}
          <div className="md:col-span-5 flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-2.5">
              <button
                disabled={!connected}
                onClick={() => {
                  soundManager.unlock();
                  soundManager.playButton();
                  persist();
                  onCreateRoom({
                    name: name.trim() || '可愛牌咖',
                    characterId,
                    singlePlayer: true,
                    settings: { basePoints, pointPerTai },
                  });
                }}
                className="cute-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-400 px-4 py-3 text-base sm:text-lg font-black text-[#1b2a24] disabled:opacity-50"
              >
                <Play className="h-5 w-5 fill-current" />
                快速開局（+3 AI）
              </button>

              <button
                disabled={!connected}
                onClick={() => {
                  soundManager.unlock();
                  soundManager.playButton();
                  persist();
                  onCreateRoom({
                    name: name.trim() || '可愛牌咖',
                    characterId,
                    singlePlayer: false,
                    settings: { basePoints, pointPerTai },
                  });
                }}
                className="cute-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-2.5 text-sm sm:text-base font-black text-white disabled:opacity-50"
              >
                <Users className="h-5 w-5" />
                建立連線房間（2～4人）
              </button>
            </div>

            {/* 加入房間 */}
            <div className="rounded-2xl border-2 border-[#1b2a24] bg-sky-50 p-3">
              <div className="mb-1.5 text-xs font-black text-sky-900">輸入 4 碼房號加入朋友</div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="例如 1234"
                  className="w-full min-w-0 rounded-xl border-2 border-[#1b2a24] bg-white px-3 py-1.5 text-center text-base font-black tracking-widest outline-none"
                />
                <button
                  disabled={!connected || roomCode.length !== 4}
                  onClick={() => {
                    soundManager.unlock();
                    soundManager.playButton();
                    persist();
                    onJoinRoom({
                      roomCode,
                      name: name.trim() || '可愛牌咖',
                      characterId,
                    });
                  }}
                  className="cute-btn shrink-0 flex items-center gap-1 rounded-xl bg-sky-400 px-3.5 py-1.5 text-sm font-black text-[#1b2a24] disabled:opacity-45"
                >
                  <DoorOpen className="h-4 w-4" />
                  加入
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border-2 border-rose-700 bg-rose-100 px-3 py-1.5 text-xs font-black text-rose-800">
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
