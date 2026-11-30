import React, { useEffect, useState } from 'react';
import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { CRAFT_RECIPES, MAX_BARRICADES, MAX_TURRETS } from '../game/rules';
import type { CraftActionId, HudSnapshot } from '../game/types';
import {
  BarricadeIcon,
  BerryIcon,
  FlameIcon,
  HeartIcon,
  StoneIcon,
  SunMoonIcon,
  TurretIcon,
  WoodIcon,
} from './HudIcons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onCraft: (id: CraftActionId) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onCraft,
  onTogglePause,
  onToggleMute,
  onRestart,
}) => {
  // Delayed trailing ghost HP bar for crisp damage readability
  const [ghostHp, setGhostHp] = useState(hud.hp);

  useEffect(() => {
    if (hud.hp > ghostHp) {
      setGhostHp(hud.hp);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostHp(hud.hp);
    }, 340);
    return () => window.clearTimeout(timer);
  }, [hud.hp, ghostHp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHp / hud.maxHp) * 100));
  const hungerPct = Math.max(0, Math.min(100, (hud.hunger / hud.maxHunger) * 100));
  const firePct = Math.max(0, Math.min(100, (hud.campfireFuel / hud.maxCampfireFuel) * 100));
  const phaseLabel =
    hud.phase === 'day' ? 'Ban ngày' : hud.phase === 'dusk' ? 'Hoàng hôn' : 'Đêm tối';

  const craftOrder: CraftActionId[] = ['stoke', 'eat', 'turret', 'barricade'];

  const isCraftReady = (id: CraftActionId): boolean => {
    const r = CRAFT_RECIPES[id];
    const hasRes = hud.wood >= r.wood && hud.stone >= r.stone && hud.berries >= r.berries;
    if (!hasRes) return false;
    if (id === 'stoke') return hud.nearCampfire && hud.campfireFuel < 99;
    if (id === 'turret') return hud.turretCount < MAX_TURRETS;
    if (id === 'barricade') return hud.barricadeCount < MAX_BARRICADES;
    return true;
  };

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none select-none"
      aria-live="polite"
    >
      {/* Low-HP subtle peripheral vignette */}
      {hud.hp <= 32 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 96px rgba(185, 34, 34, 0.45)',
          }}
        />
      )}

      {/* TOP-LEFT: Compact Survival Vitals Cluster (sits below compact top bar on narrow mobile, top-left corner on md+) */}
      <div
        className="fixed top-[62px] left-3 right-3 sm:right-auto md:top-4 md:left-4 md:w-[248px] rounded-xl px-3.5 py-2 md:py-2.5 border"
        style={{
          backgroundColor: 'rgba(17, 23, 20, 0.88)',
          borderColor: 'rgba(218, 195, 154, 0.24)',
          boxShadow: '0 8px 22px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* HP Bar with trailing ghost damage bar */}
        <div className="mb-1.5 md:mb-2">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 font-semibold text-[#f2e8d5]">
              <HeartIcon className="w-4 h-4 shrink-0" />
              <span>Máu</span>
            </span>
            <span className="font-mono-num text-sm font-bold text-[#f7efe0]">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full overflow-hidden bg-[#2b2020] border border-black/60">
            <div
              className="absolute inset-y-0 left-0 bg-[#f5c27a] transition-all duration-300"
              style={{ width: `${ghostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-[#d94646] transition-all duration-100"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        {/* Hunger + Campfire Compact Dual Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="flex items-center gap-1 text-[#d8cdb8]">
                <BerryIcon className="w-3.5 h-3.5 shrink-0" />
                <span>No</span>
              </span>
              <span className="font-mono-num font-bold text-[#f0e5d1]">{hud.hunger}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden bg-[#232b24] border border-black/50">
              <div
                className="h-full bg-[#60a85b] transition-all duration-150"
                style={{ width: `${hungerPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="flex items-center gap-1 text-[#f3ca8c]">
                <FlameIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Lửa</span>
              </span>
              <span className="font-mono-num font-bold text-[#ffd699]">{hud.campfireFuel}%</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden bg-[#2e2219] border border-black/50">
              <div
                className="h-full bg-[#ef7b26] transition-all duration-150"
                style={{ width: `${firePct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* TOP-CENTER (left-aligned on mobile so it clears top-right utilities): Day/Night Dial & Score */}
      <div
        className="fixed top-3 left-3 md:top-4 md:left-1/2 md:-translate-x-1/2 flex items-center gap-3 md:gap-4 rounded-xl px-3 md:px-4 py-1.5 md:py-2 border"
        style={{
          backgroundColor: 'rgba(17, 23, 20, 0.88)',
          borderColor:
            hud.phase === 'night'
              ? 'rgba(130, 174, 232, 0.34)'
              : 'rgba(224, 184, 118, 0.28)',
          boxShadow: '0 8px 22px rgba(0, 0, 0, 0.45)',
        }}
      >
        <div className="flex items-center gap-2">
          <SunMoonIcon phase={hud.phase} className="w-5 h-5 md:w-6 md:h-6 shrink-0" />
          <div>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-display text-sm md:text-base font-bold text-[#f7efe0] whitespace-nowrap">
                Ngày {hud.dayNumber}/{hud.targetDays}
              </span>
              <span className="hidden sm:inline text-xs text-[#cbbda4] whitespace-nowrap">{phaseLabel}</span>
            </div>
            <div className="mt-1 h-1.5 w-20 md:w-28 rounded-full overflow-hidden bg-black/50">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.round(hud.phaseProgress * 100)}%`,
                  backgroundColor:
                    hud.phase === 'night'
                      ? '#7da9e0'
                      : hud.phase === 'dusk'
                        ? '#e8823c'
                        : '#e8c468',
                }}
              />
            </div>
          </div>
        </div>

        <div className="h-6 md:h-7 w-px bg-[#d8c4a0]/20" />

        <div className="text-right leading-none">
          <div className="text-[10px] font-semibold tracking-wider text-[#b7aa92] uppercase">
            Điểm
          </div>
          <div className="font-mono-num text-base md:text-lg font-bold text-[#ffd68a] mt-0.5">
            {hud.score}
          </div>
        </div>

        {hud.activeEnemies > 0 && (
          <>
            <div className="h-6 md:h-7 w-px bg-[#d8c4a0]/20" />
            <div className="text-right leading-none">
              <div className="text-[10px] font-semibold tracking-wider text-[#e09386] uppercase">
                Quái
              </div>
              <div className="font-mono-num text-base md:text-lg font-bold text-[#ff8773] mt-0.5">
                {hud.activeEnemies}
              </div>
            </div>
          </>
        )}
      </div>

      {/* TOP-RIGHT: Compact Square Utility Icon Buttons */}
      <div className="fixed top-3 right-3 md:top-4 md:right-4 flex items-center gap-1.5 md:gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
          title={muted ? 'Bật âm thanh [M]' : 'Tắt âm thanh [M]'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg flex items-center justify-center border transition-colors cursor-pointer text-[#ebe0cc] hover:text-white"
          style={{
            backgroundColor: 'rgba(17, 23, 20, 0.88)',
            borderColor: 'rgba(218, 195, 154, 0.24)',
          }}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Tạm dừng (Esc)"
          title="Tạm dừng [Esc / P]"
          onClick={(e) => {
            e.currentTarget.blur();
            onTogglePause();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg flex items-center justify-center border transition-colors cursor-pointer text-[#ebe0cc] hover:text-white"
          style={{
            backgroundColor: 'rgba(17, 23, 20, 0.88)',
            borderColor: 'rgba(218, 195, 154, 0.24)',
          }}
        >
          <Pause className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Chơi lại (R)"
          title="Chơi lại"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg flex items-center justify-center border transition-colors cursor-pointer text-[#ebe0cc] hover:text-white"
          style={{
            backgroundColor: 'rgba(17, 23, 20, 0.88)',
            borderColor: 'rgba(218, 195, 154, 0.24)',
          }}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Transient World Guidance Banner (non-blocking) */}
      {hud.statusMessage && (
        <div className="fixed top-[150px] md:top-[76px] left-1/2 -translate-x-1/2 max-w-[92vw]">
          <div
            className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-[#f7ebd2] border text-center"
            style={{
              backgroundColor: 'rgba(20, 26, 22, 0.88)',
              borderColor: 'rgba(229, 178, 97, 0.34)',
            }}
          >
            {hud.statusMessage}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Unified Resource Counter & Quick-Craft Action Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 max-w-[96vw]">
        {/* Resource Inventory Strip (clean unboxed typographic counters) */}
        <div
          className="flex items-center gap-5 px-4 py-1.5 rounded-lg border text-sm"
          style={{
            backgroundColor: 'rgba(17, 23, 20, 0.88)',
            borderColor: 'rgba(218, 195, 154, 0.22)',
          }}
        >
          <div className="flex items-center gap-1.5" title="Gỗ">
            <WoodIcon className="w-4 h-4" />
            <span className="text-xs text-[#c7bba4]">Gỗ</span>
            <span className="font-mono-num font-bold text-[#f7efe0]">{hud.wood}</span>
          </div>
          <span className="text-[#d8c4a0]/30" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5" title="Đá">
            <StoneIcon className="w-4 h-4" />
            <span className="text-xs text-[#c7bba4]">Đá</span>
            <span className="font-mono-num font-bold text-[#f7efe0]">{hud.stone}</span>
          </div>
          <span className="text-[#d8c4a0]/30" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5" title="Quả mọng">
            <BerryIcon className="w-4 h-4" />
            <span className="text-xs text-[#c7bba4]">Quả</span>
            <span className="font-mono-num font-bold text-[#f7efe0]">{hud.berries}</span>
          </div>
          <span className="hidden sm:inline text-[#d8c4a0]/30" aria-hidden="true">·</span>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#b8ac95]">
            <span>Lướt [Shift]</span>
            <span className="font-mono-num font-semibold text-[#e6d5b8]">
              {hud.dashCooldownRatio <= 0.02 ? 'Sẵn sàng' : `${(hud.dashCooldownRatio * 1.65).toFixed(1)}s`}
            </span>
          </div>
        </div>

        {/* Interactive Field Craft Slots */}
        <div
          className="flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-xl border pointer-events-auto max-w-[96vw] overflow-x-auto"
          style={{
            backgroundColor: 'rgba(15, 20, 18, 0.92)',
            borderColor: 'rgba(218, 195, 154, 0.26)',
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.52)',
          }}
        >
          {craftOrder.map((id) => {
            const recipe = CRAFT_RECIPES[id];
            const ready = isCraftReady(id);
            const costParts: string[] = [];
            if (recipe.wood > 0) costParts.push(`${recipe.wood} Gỗ`);
            if (recipe.stone > 0) costParts.push(`${recipe.stone} Đá`);
            if (recipe.berries > 0) costParts.push(`${recipe.berries} Quả`);

            return (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCraft(id);
                }}
                className={`group flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-lg border text-left transition-transform duration-150 cursor-pointer active:scale-[0.97] shrink-0 ${
                  ready
                    ? 'text-[#f7efe0] hover:border-[#e5a84f]'
                    : 'text-[#8c8475] opacity-65'
                }`}
                style={{
                  backgroundColor: ready
                    ? 'rgba(34, 44, 38, 0.94)'
                    : 'rgba(22, 27, 25, 0.8)',
                  borderColor: ready
                    ? 'rgba(229, 168, 79, 0.42)'
                    : 'rgba(160, 150, 130, 0.16)',
                }}
                aria-label={`${recipe.name} (${costParts.join(', ')}) phím ${recipe.keyLabel}`}
              >
                <span className="w-5 h-5 rounded bg-[#101513] border border-[#d8b47c]/45 text-[11px] font-mono-num font-bold text-[#f2d49b] flex items-center justify-center shrink-0">
                  {recipe.keyLabel}
                </span>
                <div className="shrink-0">
                  {id === 'stoke' && <FlameIcon className="w-5 h-5" />}
                  {id === 'eat' && <BerryIcon className="w-5 h-5" />}
                  {id === 'turret' && <TurretIcon className="w-5 h-5" />}
                  {id === 'barricade' && <BarricadeIcon className="w-5 h-5" />}
                </div>
                <div className="leading-tight whitespace-nowrap">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <span>{recipe.name}</span>
                    <span className="font-mono-num text-[10px] text-[#e0b875]">
                      {costParts.join(' · ')}
                    </span>
                  </div>
                  <div className="hidden md:block text-[10px] text-[#afa38d] mt-0.5">
                    {recipe.role}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
