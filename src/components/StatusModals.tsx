import React, { useState } from 'react';
import {
  ArrowRight,
  Backpack,
  BookOpen,
  Home,
  Map,
  Play,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ASSETS, MedalTier, SaveProfile, StageSummary } from '../types/game';
import { audioSystem } from '../game/systems/audioSystem';
import {
  ArtPortrait,
  BottleSvg,
  CapSvg,
  CoinSvg,
  CrabSvg,
  MedalSvg,
  StrawSvg,
} from './Icons';

const MEDAL_LABEL: Record<MedalTier, string> = {
  gold: 'Medalha de Ouro',
  silver: 'Medalha de Prata',
  bronze: 'Medalha de Bronze',
  none: 'Sem medalha',
};

/* ===========================
   TELA 8 — PAUSA
   =========================== */
interface PauseModalProps {
  profile: SaveProfile;
  levelTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenLevels: () => void;
  onOpenInventory: () => void;
  onOpenInstructions: () => void;
  onMenu: () => void;
  onUpdateAudio: (patch: Partial<SaveProfile['audio']>) => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  profile,
  levelTitle,
  onResume,
  onRestart,
  onOpenLevels,
  onOpenInventory,
  onOpenInstructions,
  onMenu,
  onUpdateAudio,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#041830]/78">
      <div className="wood-panel w-full max-w-md rounded-3xl p-5 sm:p-6 flex flex-col gap-4 text-amber-50">
        <div className="text-center">
          <h2 className="font-display font-bold text-3xl text-amber-200 title-stroke">Jogo Pausado</h2>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-0.5 truncate">{levelTitle}</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onResume();
            }}
            className="btn-cartoon w-full min-h-[48px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-[#064E3B] text-white font-display font-bold text-lg flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Continuar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onRestart();
            }}
            className="btn-cartoon w-full min-h-[44px] rounded-xl bg-sky-500 border-2 border-sky-900 text-white font-display font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reiniciar Fase</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onOpenLevels();
            }}
            className="btn-cartoon w-full min-h-[44px] rounded-xl bg-amber-400 border-2 border-[#78350F] text-[#3F1D09] font-display font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Map className="w-4 h-4" />
            <span>Escolher Fase</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onOpenInventory();
              }}
              className="btn-cartoon min-h-[44px] rounded-xl bg-[#0D3A68] border-2 border-sky-300/70 text-sky-50 font-display font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Backpack className="w-4 h-4" />
              <span>Mochila</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onOpenInstructions();
              }}
              className="btn-cartoon min-h-[44px] rounded-xl bg-[#0D3A68] border-2 border-sky-300/70 text-sky-50 font-display font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Instruções</span>
            </button>
          </div>
        </div>

        {/* Audio sliders */}
        <div className="rounded-2xl bg-[#4A260C]/75 border border-amber-200/25 p-3.5 space-y-2.5 text-xs font-semibold">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="music-vol">Música</label>
              <button
                type="button"
                onClick={() => onUpdateAudio({ musicEnabled: !profile.audio.musicEnabled })}
                className="text-amber-300 underline cursor-pointer"
              >
                {profile.audio.musicEnabled ? 'Ligada' : 'Desligada'}
              </button>
            </div>
            <input
              id="music-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={profile.audio.musicVolume}
              onChange={(e) => onUpdateAudio({ musicVolume: Number(e.target.value), musicEnabled: true })}
              className="wood-range w-full"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="sfx-vol">Efeitos Sonoros</label>
              <button
                type="button"
                onClick={() => onUpdateAudio({ sfxEnabled: !profile.audio.sfxEnabled })}
                className="text-amber-300 underline cursor-pointer"
              >
                {profile.audio.sfxEnabled ? 'Ligados' : 'Desligados'}
              </button>
            </div>
            <input
              id="sfx-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={profile.audio.sfxVolume}
              onChange={(e) => onUpdateAudio({ sfxVolume: Number(e.target.value), sfxEnabled: true })}
              className="wood-range w-full"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            audioSystem.playClick();
            onMenu();
          }}
          className="btn-cartoon w-full min-h-[44px] rounded-xl bg-[#4A260C] border-2 border-amber-200/40 text-amber-100 font-display font-semibold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Voltar ao Menu Inicial</span>
        </button>
      </div>
    </div>
  );
};

/* ===========================
   TELA 9 — DERROTA (GAME OVER)
   =========================== */
interface GameOverModalProps {
  stageScore: number;
  trashCollected: number;
  onRetry: () => void;
  onLevels: () => void;
  onMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  stageScore,
  trashCollected,
  onRetry,
  onLevels,
  onMenu,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#041830]/84">
    <div className="ocean-panel w-full max-w-md rounded-3xl p-6 text-center flex flex-col items-center gap-4">
      <div className="w-20 h-20 rounded-2xl bg-rose-500/20 border-2 border-rose-400 flex items-center justify-center">
        <CrabSvg color="#F43F5E" className="w-12 h-12" />
      </div>

      <div>
        <h2 className="font-display font-bold text-3xl text-rose-300 title-stroke">
          Os caranguejos venceram!
        </h2>
        <p className="text-sm text-sky-200 mt-1">
          Seus pontos e moedas reciclados já foram salvos na sua carteira. Tente novamente!
        </p>
      </div>

      <p className="text-sm font-display font-bold text-amber-300 tabular-nums">
        {stageScore} pontos · {trashCollected} resíduos reciclados
      </p>

      <div className="w-full flex flex-col gap-2.5 mt-1">
        <button
          type="button"
          onClick={() => {
            audioSystem.playClick();
            onRetry();
          }}
          className="btn-cartoon w-full min-h-[48px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-[#064E3B] text-white font-display font-bold text-lg flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-5 h-5" />
          <span>Tentar Novamente</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onLevels();
            }}
            className="btn-cartoon min-h-[44px] rounded-xl bg-sky-600 border-2 border-sky-950 text-white font-display font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Map className="w-4 h-4" />
            <span>Fases</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onMenu();
            }}
            className="btn-cartoon min-h-[44px] rounded-xl bg-[#4A260C] border-2 border-amber-300/40 text-amber-100 font-display font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  </div>
);

/* ===========================
   TELA 10A — VITÓRIA DA FASE
   =========================== */
interface VictoryModalProps {
  summary: StageSummary;
  onNext: () => void;
  onReplay: () => void;
  onOpenShop: () => void;
  onMenu: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  summary,
  onNext,
  onReplay,
  onOpenShop,
  onMenu,
}) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#041830]/82">
    <div className="ocean-panel w-full max-w-lg rounded-3xl overflow-hidden flex flex-col">
      <div className="wood-panel border-x-0 border-t-0 rounded-t-[20px] px-6 py-4 text-center">
        <h2 className="font-display font-bold text-3xl text-amber-200 title-stroke">
          Fase Concluída!
        </h2>
        <p className="text-xs sm:text-sm text-amber-100 font-semibold mt-0.5">{summary.levelTitle}</p>
      </div>

      <div className="p-5 sm:p-6 flex flex-col items-center gap-4 text-sky-50">
        <div className="flex items-center gap-3">
          <MedalSvg tier={summary.medal} className="w-16 h-16" />
          <div>
            <p className="font-display font-bold text-xl text-amber-300">
              {MEDAL_LABEL[summary.medal]}
            </p>
            {summary.isNewBest && (
              <p className="text-xs font-semibold text-emerald-300">Novo recorde na fase!</p>
            )}
          </div>
        </div>

        <div className="w-full rounded-2xl bg-[#0C2F57] border border-sky-400/35 p-4 grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm tabular-nums">
          <div>
            <p className="text-xs text-sky-200/80">Pontuação</p>
            <p className="font-display font-bold text-lg text-white">{summary.stageScore} pts</p>
          </div>
          <div>
            <p className="text-xs text-sky-200/80">Resíduos reciclados</p>
            <p className="font-display font-bold text-lg text-emerald-300">
              {summary.trashCollected}/{summary.trashTotal}
            </p>
          </div>
          <div>
            <p className="text-xs text-sky-200/80">Moedas ganhas</p>
            <p className="font-display font-bold text-lg text-amber-300 inline-flex items-center gap-1">
              <CoinSvg className="w-4 h-4" />
              +{summary.coinsEarnedFromPoints + summary.stageCoinsFound}
            </p>
          </div>
          <div>
            <p className="text-xs text-sky-200/80">Caranguejos vencidos</p>
            <p className="font-display font-bold text-lg text-white">{summary.enemiesDefeated}</p>
          </div>
        </div>

        <div className="w-full flex flex-col gap-2.5">
          {summary.nextLevelId && (
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onNext();
              }}
              className="btn-cartoon w-full min-h-[50px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-[#064E3B] text-white font-display font-bold text-lg flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{summary.nextLevelId === 5 ? 'Ir para o Resgate da Sereia' : 'Próxima Fase'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onOpenShop();
              }}
              className="btn-cartoon min-h-[44px] rounded-xl bg-amber-400 border-2 border-[#78350F] text-[#3F1D09] font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Loja</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onReplay();
              }}
              className="btn-cartoon min-h-[44px] rounded-xl bg-sky-600 border-2 border-sky-950 text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Repetir</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onMenu();
              }}
              className="btn-cartoon min-h-[44px] rounded-xl bg-[#4A260C] border-2 border-amber-200/40 text-amber-100 font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);

/* ===========================
   TELA 10B — VITÓRIA FINAL (RESGATE)
   =========================== */
interface FinalVictoryModalProps {
  profile: SaveProfile;
  onReplayRescue: () => void;
  onLevels: () => void;
  onMenu: () => void;
  onResetProgress: () => void;
}

export const FinalVictoryModal: React.FC<FinalVictoryModalProps> = ({
  profile,
  onReplayRescue,
  onLevels,
  onMenu,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const totalTrash =
    profile.trashTotals.bottle + profile.trashTotals.cap + profile.trashTotals.straw;
  const goldMedals = Object.values(profile.levelRecords).filter((r) => r.medal === 'gold').length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#041830]/84">
      <div className="ocean-panel w-full max-w-xl max-h-[92vh] rounded-3xl overflow-hidden flex flex-col">
        <div className="wood-panel border-x-0 border-t-0 rounded-t-[20px] px-6 py-4 text-center">
          <p className="font-display text-xs uppercase tracking-wider text-amber-200 inline-flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-300" />
            Sereia salva &amp; Jetski conquistado!
          </p>
          <h2 className="font-display font-bold text-3xl sm:text-4xl text-amber-200 title-stroke mt-0.5">
            MISSÃO CONCLUÍDA!
          </h2>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex flex-col items-center gap-4 text-center text-sky-50">
          <div className="flex items-center justify-center gap-3 sm:gap-4">
            <ArtPortrait
              src={ASSETS.daviSheet}
              alt="Davi herói da praia"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-3 border-amber-300 shadow-lg"
              imgClassName="w-full h-full object-cover object-left-top scale-150"
              fallbackText="Davi"
            />
            <ArtPortrait
              src={ASSETS.jetskiSheet}
              alt="Prêmio Jetski Vermelho"
              className="w-24 h-20 sm:w-28 sm:h-24 rounded-2xl border-3 border-red-400 shadow-lg"
              imgClassName="w-full h-full object-cover object-[50%_18%] scale-125"
              fallbackText="Jetski"
            />
            <ArtPortrait
              src={ASSETS.mermaidSheet}
              alt="Sereia resgatada"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-3 border-emerald-300 shadow-lg"
              imgClassName="w-full h-full object-cover object-[53%_28%] scale-[2.2]"
              fallbackText="Sereia"
            />
          </div>

          <p className="font-display text-base sm:text-lg text-emerald-200">
            “Cuidar do meio ambiente é uma aventura de herói!”
          </p>

          <div className="w-full rounded-2xl bg-[#0C2F57] border border-sky-400/35 p-4 space-y-3 tabular-nums">
            <div className="flex items-center justify-around text-sm">
              <div>
                <p className="text-xs text-sky-200/80">Total de Pontos</p>
                <p className="font-display font-bold text-xl text-amber-300">{profile.totalPoints}</p>
              </div>
              <div>
                <p className="text-xs text-sky-200/80">Reciclados</p>
                <p className="font-display font-bold text-xl text-emerald-300">{totalTrash}</p>
              </div>
              <div>
                <p className="text-xs text-sky-200/80">Ouros</p>
                <p className="font-display font-bold text-xl text-white">{goldMedals}/9</p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-sky-400/20 flex items-center justify-center gap-4 text-xs text-sky-100">
              <span className="inline-flex items-center gap-1">
                <BottleSvg className="w-4 h-4" /> {profile.trashTotals.bottle} garrafas
              </span>
              <span className="inline-flex items-center gap-1">
                <CapSvg className="w-4 h-4" /> {profile.trashTotals.cap} tampinhas
              </span>
              <span className="inline-flex items-center gap-1">
                <StrawSvg className="w-4 h-4" /> {profile.trashTotals.straw} canudos
              </span>
            </div>
          </div>

          <div className="w-full flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onMenu();
              }}
              className="btn-cartoon w-full min-h-[48px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-[#064E3B] text-white font-display font-bold text-lg flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="w-5 h-5" />
              <span>Voltar ao Menu</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  audioSystem.playClick();
                  onLevels();
                }}
                className="btn-cartoon min-h-[44px] rounded-xl bg-sky-600 border-2 border-sky-950 text-white font-display font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Map className="w-4 h-4" />
                <span>Seleção de Fases</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioSystem.playClick();
                  onReplayRescue();
                }}
                className="btn-cartoon min-h-[44px] rounded-xl bg-[#4A260C] border-2 border-amber-300/40 text-amber-100 font-display font-semibold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Rever Resgate</span>
              </button>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs text-sky-300/75 hover:text-rose-300 underline mt-1 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Zerar progresso salvo</span>
              </button>
            ) : (
              <div className="flex items-center justify-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Confirmar zerar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-700 text-sky-100 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
