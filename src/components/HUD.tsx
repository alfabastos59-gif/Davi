import React from 'react';
import { Map, Star } from 'lucide-react';
import { LevelHudState, SaveProfile } from '../types/game';
import { audioSystem } from '../game/systems/audioSystem';
import { CoinSvg } from './Icons';

interface GameplayHudProps {
  hud: LevelHudState;
  profile: SaveProfile;
  onOpenLevels: () => void;
}

export const GameplayHud: React.FC<GameplayHudProps> = ({
  hud,
  profile,
  onOpenLevels,
}) => {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex items-start justify-between gap-2 p-2.5 sm:p-4">
      {/* Top-Left: Scores only (Moedas + Pontos) */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pointer-events-auto">
        <div
          className="relative flex items-center pl-5 sm:pl-6"
          aria-label={`Moedas: ${profile.coins}`}
          title="Moedas"
        >
          <CoinSvg className="w-9 h-9 sm:w-11 sm:h-11 absolute left-0 z-10 drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]" />
          <div className="wood-plank-hud rounded-xl pl-5 sm:pl-6 pr-3.5 sm:pr-4 h-9 sm:h-10 min-w-[72px] sm:min-w-[88px] flex items-center justify-center">
            <span className="font-display font-bold text-lg sm:text-xl text-white hud-num-stroke tabular-nums leading-none">
              {profile.coins}
            </span>
          </div>
        </div>

        <div
          className="relative flex items-center pl-4 sm:pl-5"
          aria-label={`Pontos: ${hud.stageScore}`}
          title="Pontos da fase"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-b from-[#FFE042] to-[#F59E0B] border-[2.5px] border-[#4A260C] flex items-center justify-center absolute left-0 z-10 shadow-[0_3px_3px_rgba(0,0,0,0.4)]">
            <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-white text-[#7C3A00]" strokeWidth={2.4} />
          </div>
          <div className="wood-plank-hud rounded-xl pl-5 sm:pl-6 pr-3.5 sm:pr-4 h-9 sm:h-10 min-w-[72px] sm:min-w-[88px] flex items-center justify-center">
            <span className="font-display font-bold text-lg sm:text-xl text-[#FFE042] hud-num-stroke tabular-nums leading-none">
              {hud.stageScore}
            </span>
          </div>
        </div>
      </div>

      {/* Top-Right: Stage Switch only */}
      <button
        type="button"
        onClick={() => {
          audioSystem.playClick();
          onOpenLevels();
        }}
        aria-label="Trocar de fase"
        title="Trocar de fase"
        className="btn-cartoon wood-badge h-9 sm:h-10 px-3 sm:px-4 rounded-xl flex items-center justify-center gap-1.5 text-amber-100 font-display font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 pointer-events-auto cursor-pointer"
      >
        <Map className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
        <span>Fases</span>
      </button>
    </div>
  );
};
