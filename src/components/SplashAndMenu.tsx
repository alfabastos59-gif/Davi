import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  Map,
  Play,
  Recycle,
  Volume2,
  VolumeX,
  Music,
  X,
} from 'lucide-react';
import {
  ASSETS,
  COINS_PER_CONVERSION,
  LEVELS,
  LevelId,
  POINTS_PER_CONVERSION,
  POPSICLE_CATALOG,
  SaveProfile,
  TRASH_POINTS,
} from '../types/game';
import { audioSystem } from '../game/systems/audioSystem';
import {
  ArtPortrait,
  BottleSvg,
  CapSvg,
  CoinSvg,
  MedalSvg,
  PopsicleSvg,
  StrawSvg,
} from './Icons';

/* ===========================
   TELA 1 — ABERTURA (SPLASH)
   =========================== */
interface SplashScreenProps {
  progress: number;
  ready: boolean;
  onEnter: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ progress, ready, onEnter }) => {
  const pct = Math.max(8, Math.min(100, Math.round(progress * 100)));
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-gradient-to-b from-[#0369A1] via-[#0B3B6B] to-[#061A33]">
      <div className="w-full max-w-xl flex flex-col items-center text-center gap-5">
        <div className="w-full aspect-[16/9] max-h-[290px] rounded-3xl overflow-hidden border-4 border-[#4A260C] shadow-[0_14px_34px_rgba(3,14,30,0.65)]">
          <ArtPortrait
            src={ASSETS.coverArt}
            alt="Davi e os Caranguejos na Praia"
            className="w-full h-full"
            imgClassName="w-full h-full object-cover object-center"
            fallbackText="Davi e os Caranguejos"
          />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display font-bold text-4xl sm:text-5xl text-amber-300 title-stroke tracking-tight leading-tight">
            Davi e os Caranguejos
          </h1>
          <p className="font-display text-base sm:text-lg text-sky-100">
            Cuidar do meio ambiente é uma aventura de herói!
          </p>
        </div>

        <div className="w-full max-w-sm space-y-2">
          <div className="w-full h-5 rounded-full bg-[#06192E] border-2 border-[#38BDF8] overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-orange-400 transition-all duration-200"
              style={{ width: `${ready ? 100 : pct}%` }}
            />
          </div>
          <p className="text-xs font-semibold text-sky-200 tabular-nums">
            {ready ? 'Pronto para a aventura!' : `Carregando praia e corais... ${pct}%`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            audioSystem.unlock();
            audioSystem.playClick();
            onEnter();
          }}
          className="btn-cartoon wood-panel px-9 py-3.5 rounded-2xl font-display font-bold text-xl text-amber-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[48px] flex items-center gap-2.5"
        >
          <Play className="w-6 h-6 fill-amber-300 text-amber-300" />
          <span>Entrar</span>
        </button>
      </div>
    </div>
  );
};

/* ===========================
   TELA 2 — MENU INICIAL
   =========================== */
interface MainMenuScreenProps {
  profile: SaveProfile;
  totalPopsicles: number;
  onPlay: () => void;
  onOpenLevels: () => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
  onOpenInstructions: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export const MainMenuScreen: React.FC<MainMenuScreenProps> = ({
  profile,
  onPlay,
  onOpenLevels,
  onToggleMusic,
  onToggleSfx,
}) => {
  const medalsCount = Object.values(profile.levelRecords).filter((r) => r.medal !== 'none').length;
  const totalTrash =
    profile.trashTotals.bottle + profile.trashTotals.cap + profile.trashTotals.straw;
  const [showDownloads, setShowDownloads] = useState(false);

  const zipParts = [
    {
      file: 'davi-parte1-codigo.zip',
      label: 'Parte 1 — Código e configurações',
      size: '4,97 MB · 44 arquivos',
    },
    {
      file: 'davi-parte2-assets.zip',
      label: 'Parte 2 — Trilhas e imagens grandes',
      size: '22,41 MB · 5 arquivos',
    },
    {
      file: 'davi-parte3-assets.zip',
      label: 'Parte 3 — Sprites e cenários',
      size: '22,60 MB · 12 arquivos',
    },
    {
      file: 'davi-parte4-assets.zip',
      label: 'Parte 4 — Sprites e áudios extras',
      size: '18,26 MB · 35 arquivos',
    },
  ];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 bg-gradient-to-b from-[#041830]/45 via-transparent to-[#041830]/75 pointer-events-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 pointer-events-auto">
        <div className="wood-badge rounded-2xl px-4 py-2 flex items-center gap-3 text-amber-50 text-sm font-semibold">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <CoinSvg className="w-5 h-5" />
            {profile.coins} moedas
          </span>
          <span className="text-amber-300/60" aria-hidden="true">·</span>
          <span className="hidden sm:inline tabular-nums">{totalTrash} reciclados</span>
          <span className="hidden sm:inline text-amber-300/60" aria-hidden="true">·</span>
          <span className="tabular-nums">{medalsCount}/{LEVELS.length} medalhas</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              audioSystem.unlock();
              onToggleMusic();
            }}
            aria-label={profile.audio.musicEnabled ? 'Desligar música' : 'Ligar música'}
            title={profile.audio.musicEnabled ? 'Música ligada' : 'Música desligada'}
            className="btn-cartoon wood-badge w-11 h-11 rounded-xl flex items-center justify-center text-amber-100 cursor-pointer"
          >
            <Music className={`w-5 h-5 ${profile.audio.musicEnabled ? 'text-amber-200' : 'opacity-40'}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              audioSystem.unlock();
              onToggleSfx();
            }}
            aria-label={profile.audio.sfxEnabled ? 'Desligar efeitos sonoros' : 'Ligar efeitos sonoros'}
            title={profile.audio.sfxEnabled ? 'Efeitos ligados' : 'Efeitos desligados'}
            className="btn-cartoon wood-badge w-11 h-11 rounded-xl flex items-center justify-center text-amber-100 cursor-pointer"
          >
            {profile.audio.sfxEnabled ? (
              <Volume2 className="w-5 h-5 text-amber-200" />
            ) : (
              <VolumeX className="w-5 h-5 opacity-40" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              setShowDownloads(true);
            }}
            aria-label="Baixar todos os arquivos em ZIP"
            title="Baixar projeto (.zip)"
            className="btn-cartoon wood-badge h-11 px-3 rounded-xl flex items-center justify-center gap-1.5 text-amber-100 font-display font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-200 shrink-0" />
            <span className="hidden sm:inline">Baixar ZIP</span>
          </button>
        </div>
      </div>

      {showDownloads && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 pointer-events-auto">
          <div className="wood-panel w-full max-w-md rounded-3xl p-5 flex flex-col gap-3.5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-xl text-amber-200">
                Baixar Projeto (4 partes)
              </h2>
              <button
                type="button"
                onClick={() => setShowDownloads(false)}
                aria-label="Fechar janela de downloads"
                className="btn-cartoon wood-badge w-9 h-9 rounded-xl flex items-center justify-center text-amber-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-amber-50/90 leading-snug">
              Os arquivos foram divididos em partes menores (&lt; 23 MB cada) para não corromper no
              download. Baixe as 4 partes e extraia todas na mesma pasta.
            </p>
            <div className="flex flex-col gap-2">
              {zipParts.map((part) => (
                <a
                  key={part.file}
                  href={`/downloads/${part.file}`}
                  download={part.file}
                  className="btn-cartoon wood-badge rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-amber-50 hover:brightness-110 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-amber-200 truncate">
                      {part.label}
                    </div>
                    <div className="text-xs text-amber-100/80 tabular-nums">{part.size}</div>
                  </div>
                  <Download className="w-5 h-5 text-emerald-300 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Center Content */}
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center gap-5 pointer-events-auto my-auto py-2">
        <div className="flex flex-col items-center gap-2.5">
          <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[58px] leading-[1.04] text-amber-300 title-stroke">
            Davi e os Caranguejos
          </h1>
          <p className="font-display text-lg sm:text-xl text-white drop-shadow-[0_2px_4px_rgba(4,20,40,0.85)]">
            Recicle, junte pontos e salve a sereia!
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              audioSystem.unlock();
              audioSystem.playClick();
              onPlay();
            }}
            className="btn-cartoon min-w-[220px] min-h-[64px] rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 border-[3px] border-[#064E3B] shadow-[0_5px_0_#064E3B,0_14px_28px_rgba(3,14,30,0.45)] text-white font-display font-bold text-2xl sm:text-3xl tracking-wide flex items-center justify-center gap-3 px-9 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-7 h-7 fill-white" />
            <span>JOGAR</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioSystem.unlock();
              audioSystem.playClick();
              onOpenLevels();
            }}
            className="btn-cartoon min-w-[210px] min-h-[64px] rounded-2xl bg-gradient-to-b from-sky-400 to-sky-600 border-[3px] border-[#0C4A6E] shadow-[0_5px_0_#0C4A6E,0_14px_28px_rgba(3,14,30,0.45)] text-white font-display font-bold text-xl sm:text-2xl tracking-wide flex items-center justify-center gap-2.5 px-7 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Map className="w-6 h-6" />
            <span>Escolher Fase</span>
          </button>
        </div>
      </div>

      {/* Footer educational line */}
      <div className="text-center pointer-events-none">
        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
          <Recycle className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>Cuidar do meio ambiente é uma aventura de herói! · Recorde: </span>
          <span className="tabular-nums text-amber-300">{profile.highScore} pts</span>
        </p>
      </div>
    </div>
  );
};

/* ===========================
   TELA 3 — SELEÇÃO DE FASES
   =========================== */
interface LevelSelectScreenProps {
  profile: SaveProfile;
  onSelectLevel: (id: LevelId) => void;
  onBack: () => void;
}

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  profile,
  onSelectLevel,
  onBack,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-[#041830]/80">
      <div className="ocean-panel w-full max-w-4xl max-h-[92vh] rounded-3xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="wood-panel border-x-0 border-t-0 rounded-t-[20px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onBack();
            }}
            className="btn-cartoon min-h-[44px] px-3.5 rounded-xl bg-[#4A260C] text-amber-100 font-display font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Voltar</span>
          </button>

          <h2 className="font-display font-bold text-2xl sm:text-3xl text-amber-100 title-stroke truncate">
            Seleção de Fases
          </h2>

          <div className="hidden sm:flex items-center gap-1.5 text-amber-200 font-display font-bold tabular-nums">
            <CoinSvg className="w-5 h-5" />
            <span>{profile.coins}</span>
          </div>
        </div>

        {/* Stages List */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {LEVELS.map((lvl) => {
            const rec = profile.levelRecords[lvl.id];

            return (
              <div
                key={lvl.id}
                className="rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 transition-transform bg-[#0C2F57] border-sky-400/70"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-xl text-white border-2 border-white/30 shrink-0"
                      style={{ backgroundColor: lvl.themeColor }}
                    >
                      {lvl.id}
                    </div>
                    <MedalSvg tier={rec.medal} className="w-9 h-9 shrink-0" />
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-lg text-white leading-snug">
                      {lvl.title.replace(/^Fase \d+ — /, '')}
                    </h3>
                    <p className="text-xs text-sky-200/90 mt-0.5 leading-relaxed">{lvl.subtitle}</p>
                  </div>

                  <p className="text-xs text-amber-200/95 tabular-nums">
                    {rec.completed
                      ? `Recorde ${rec.bestScore} pts · Lixo ${rec.bestTrash}/${rec.totalTrashInLevel || 1}`
                      : 'Pronta para jogar'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    audioSystem.unlock();
                    audioSystem.playClick();
                    onSelectLevel(lvl.id);
                  }}
                  className="btn-cartoon w-full min-h-[44px] rounded-xl font-display font-bold text-base flex items-center justify-center gap-2 whitespace-nowrap shrink-0 bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-[#064E3B] text-white cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>{rec.completed ? 'Jogar de novo' : 'Jogar'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ===========================
   TELA 4 — INSTRUÇÕES
   =========================== */
interface InstructionsScreenProps {
  onBack: () => void;
}

export const InstructionsScreen: React.FC<InstructionsScreenProps> = ({ onBack }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-[#041830]/82">
      <div className="ocean-panel w-full max-w-4xl max-h-[92vh] rounded-3xl flex flex-col overflow-hidden">
        <div className="wood-panel border-x-0 border-t-0 rounded-t-[20px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              audioSystem.playClick();
              onBack();
            }}
            className="btn-cartoon min-h-[44px] px-3.5 rounded-xl bg-[#4A260C] text-amber-100 font-display font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Voltar</span>
          </button>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-amber-100 title-stroke">
            Como Jogar
          </h2>
          <div className="w-20" />
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-sky-50">
          {/* Controls */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0C2F57] border border-sky-400/40 p-4 space-y-2.5">
              <h3 className="font-display font-bold text-lg text-amber-300">Controles no Computador</h3>
              <ul className="space-y-1.5 text-sm text-sky-100">
                <li><strong className="text-white">Setas ou A / D:</strong> Mover Davi</li>
                <li><strong className="text-white">Espaço, W ou Seta Cima:</strong> Pular (e pulo duplo após upgrade)</li>
                <li><strong className="text-white">Tecla X:</strong> Lançar ataque de picolé</li>
                <li><strong className="text-white">Tecla E:</strong> Falar com o vendedor / abrir prisão da Sereia</li>
                <li><strong className="text-white">Teclas 1 a 5:</strong> Usar picolé mágico da mochila</li>
                <li><strong className="text-white">Tecla I / ESC:</strong> Mochila / Pausar</li>
              </ul>
            </div>

            <div className="rounded-2xl bg-[#0C2F57] border border-sky-400/40 p-4 space-y-2.5">
              <h3 className="font-display font-bold text-lg text-emerald-300">Reciclagem e Moedas</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <BottleSvg className="w-5 h-5" /> {TRASH_POINTS.bottle.label}
                  </span>
                  <strong className="text-amber-300 tabular-nums">+{TRASH_POINTS.bottle.points} pts</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <CapSvg className="w-5 h-5" /> {TRASH_POINTS.cap.label}
                  </span>
                  <strong className="text-amber-300 tabular-nums">+{TRASH_POINTS.cap.points} pts</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <StrawSvg className="w-5 h-5" /> {TRASH_POINTS.straw.label}
                  </span>
                  <strong className="text-amber-300 tabular-nums">+{TRASH_POINTS.straw.points} pts</strong>
                </div>
              </div>
              <p className="text-xs text-emerald-200 pt-1.5 border-t border-sky-400/25 tabular-nums">
                A cada <strong>{POINTS_PER_CONVERSION} pontos</strong> reciclados, você ganha automaticamente{' '}
                <strong>{COINS_PER_CONVERSION} moedas</strong> na carteira para gastar na Loja de Picolés!
              </p>
            </div>
          </section>

          {/* 5 Magical Popsicles */}
          <section className="rounded-2xl bg-[#0C2F57] border border-sky-400/40 p-4 space-y-3">
            <h3 className="font-display font-bold text-lg text-amber-300">Os 5 Picolés Mágicos</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {POPSICLE_CATALOG.map((pop) => (
                <div
                  key={pop.id}
                  className="rounded-xl bg-[#08203E] border border-white/15 p-3 flex items-start gap-2.5"
                >
                  <PopsicleSvg color={pop.color} className="w-9 h-9 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-white leading-tight">
                      [{pop.hotkey}] {pop.name}
                    </p>
                    <p className="text-xs font-semibold text-amber-300">
                      {pop.powerName} · {pop.price} moedas
                    </p>
                    <p className="text-xs text-sky-200/90 mt-0.5 leading-snug">{pop.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <p className="text-center text-xs sm:text-sm text-sky-200">
            No celular ou tablet, use os botões táteis na parte inferior da tela para andar, pular, atacar e interagir.
          </p>
        </div>
      </div>
    </div>
  );
};
