import React from 'react';
import type { HudSnapshot } from '../game/types';
import { TitleEmblemSvg } from './HudIcons';

interface TitleOverlayProps {
  bestScore: number;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ bestScore, onStart }) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle left-side scrim for crisp typography contrast over the live 3D forest pan */}
      <div
        className="fixed inset-y-0 left-0 w-full sm:w-[56%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(12, 17, 15, 0.84) 0%, rgba(12, 17, 15, 0.56) 62%, rgba(12, 17, 15, 0) 100%)',
        }}
      />

      {/* Main Asymmetric Left Focal Column */}
      <div className="relative z-10 flex-1 flex items-center px-7 sm:px-14 lg:px-20">
        <div className="max-w-md pointer-events-auto">
          <TitleEmblemSvg />

          <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#dfd5c3] max-w-sm">
            Thu thập gỗ, đá và quả mọng dưới ánh nắng. Giữ bếp lửa bùng cháy, dựng tháp đuốc và sống sót qua 3 đêm rừng thẳm.
          </p>

          <div className="mt-7 flex items-center gap-4">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="px-7 py-3.5 rounded-lg font-display text-base font-bold tracking-wide text-[#17120c] bg-[#e8a13c] hover:bg-[#f2b254] active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap shadow-[0_6px_22px_rgba(0,0,0,0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd68a]"
            >
              Bắt đầu sinh tồn
            </button>

            {bestScore > 0 && (
              <div className="text-xs text-[#cbbfa8] leading-snug">
                <div className="uppercase tracking-wider text-[10px] text-[#a59984]">Kỷ lục</div>
                <div className="font-mono-num text-base font-bold text-[#ffd68a]">{bestScore}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Single Flat, Borderless Control Hint Line in Bottom Safe Margin */}
      <div className="relative z-10 pb-5 px-7 sm:px-14 lg:px-20">
        <p className="text-xs text-[#cfc4b0] tracking-wide hud-text-stroke">
          WASD Di chuyển · Space / Chuột trái Chém &amp; Thu thập · Shift Lướt né · 1–4 Chế tạo · Esc Tạm dừng
        </p>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({ onResume, onRestart, onTitle }) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 14, 12, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl p-6 border"
        style={{
          backgroundColor: '#161e1a',
          borderColor: 'rgba(218, 195, 154, 0.28)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
        }}
      >
        <h2
          id="pause-title"
          className="font-display text-2xl font-bold text-[#f7efe0] text-center"
        >
          Tạm dừng
        </h2>
        <p className="mt-1.5 text-xs text-[#b8ac95] text-center">
          Bếp lửa đang chờ bạn quay lại khu rừng.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-lg font-display text-sm font-bold text-[#17120c] bg-[#e8a13c] hover:bg-[#f2b254] transition-colors cursor-pointer"
          >
            Tiếp tục
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-lg text-sm font-semibold text-[#ede2ce] bg-[#25302a] hover:bg-[#2f3d35] border border-[#d8c4a0]/20 transition-colors cursor-pointer"
          >
            Chơi lại từ đầu
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 rounded-lg text-sm font-medium text-[#b8ac95] hover:text-[#f7efe0] transition-colors cursor-pointer"
          >
            Về màn hình chính
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRestart, onTitle }) => {
  const isVictory = hud.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 14, 12, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-title"
    >
      <div
        className="w-full max-w-md rounded-2xl p-7 border"
        style={{
          backgroundColor: '#161e1a',
          borderColor: isVictory
            ? 'rgba(232, 168, 72, 0.45)'
            : 'rgba(217, 78, 70, 0.38)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.7)',
        }}
      >
        <div className="text-center">
          <div
            className={`text-xs font-semibold tracking-widest uppercase ${
              isVictory ? 'text-[#f0bd65]' : 'text-[#e37d75]'
            }`}
          >
            {isVictory ? 'Chiến thắng bình minh' : 'Hành trình kết thúc'}
          </div>
          <h2
            id="outcome-title"
            className="mt-1.5 font-display text-3xl font-extrabold text-[#f7efe0]"
          >
            {isVictory ? 'Sống sót qua 3 đêm!' : 'Ngọn lửa đã tắt'}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#c2b69f]">
            {isVictory
              ? 'Ánh mặt trời đã xua tan bóng tối khu rừng thông.'
              : `Bạn đã trụ vững đến Ngày ${hud.dayNumber}/${hud.targetDays}. Hãy dựng thêm tháp đuốc và giữ ấm bếp lửa.`}
          </p>
        </div>

        {/* 3 Frozen Tabular-Nums Run Metrics */}
        <div className="mt-6 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl p-3 bg-[#1e2722] border border-[#d8c4a0]/15 text-center">
            <div className="text-[11px] text-[#afa38d]">Điểm số</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#ffd68a]">
              {hud.score}
            </div>
            <div className="mt-0.5 text-[10px] text-[#8f8573] font-mono-num">
              Kỷ lục {hud.bestScore}
            </div>
          </div>

          <div className="rounded-xl p-3 bg-[#1e2722] border border-[#d8c4a0]/15 text-center">
            <div className="text-[11px] text-[#afa38d]">Quái hạ gục</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f7efe0]">
              {hud.enemiesDefeated}
            </div>
            <div className="mt-0.5 text-[10px] text-[#8f8573] font-mono-num">
              Công trình {hud.structuresBuilt}
            </div>
          </div>

          <div className="rounded-xl p-3 bg-[#1e2722] border border-[#d8c4a0]/15 text-center">
            <div className="text-[11px] text-[#afa38d]">Tài nguyên</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f7efe0]">
              {hud.resourcesGathered}
            </div>
            <div className="mt-0.5 text-[10px] text-[#8f8573] font-mono-num">
              Ngày {hud.dayNumber}/{hud.targetDays}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="w-full py-3.5 rounded-lg font-display text-sm font-bold text-[#17120c] bg-[#e8a13c] hover:bg-[#f2b254] transition-colors cursor-pointer"
          >
            {isVictory ? 'Chơi lại thử thách' : 'Thử lại ngay'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 rounded-lg text-sm font-medium text-[#b8ac95] hover:text-[#f7efe0] transition-colors cursor-pointer"
          >
            Về màn hình chính
          </button>
        </div>
      </div>
    </div>
  );
};
