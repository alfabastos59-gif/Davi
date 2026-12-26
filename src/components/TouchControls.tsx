import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Hand,
  Pause,
  Sparkles,
  Swords,
} from 'lucide-react';
import { gameStore, GameCommand } from '../game/systems/store';
import { LevelId, VirtualControlsState } from '../types/game';

/**
 * Botões de toque (celular/tablet).
 *
 * As cenas já leem `gameStore.virtualControls` (segurar) e os comandos
 * TRIGGER_* (toque), mas nenhum componente de UI acionava isso — por isso
 * os botões nunca apareciam no celular. Este componente fecha esse circuito.
 *
 * Visibilidade: aparece em aparelho de toque (pointer coarse / ontouchstart /
 * maxTouchPoints), em tela pequena, ou depois do primeiro toque na tela.
 * Assim funciona tanto no celular de verdade quanto em emulação mobile.
 */
function detectTouchUi(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints ?? 0) > 0 ||
    window.innerWidth <= 820
  );
}

type HoldKey = keyof VirtualControlsState;

interface TouchControlsProps {
  levelId: LevelId;
  onPause: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ levelId, onPause }) => {
  const [visible, setVisible] = useState<boolean>(() => detectTouchUi());
  const heldRef = useRef<Set<HoldKey>>(new Set());

  useEffect(() => {
    const refresh = () => setVisible((v) => v || detectTouchUi());
    const onFirstTouch = () => setVisible(true);
    window.addEventListener('resize', refresh);
    window.addEventListener('touchstart', onFirstTouch, { passive: true });
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', refresh);
    refresh();
    return () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('touchstart', onFirstTouch);
      mq?.removeEventListener?.('change', refresh);
    };
  }, []);

  // Solta tudo ao sair da fase / desmontar, para o Davi não ficar andando sozinho.
  useEffect(() => {
    const held = heldRef.current;
    return () => {
      held.forEach((k) => {
        gameStore.virtualControls[k] = false;
      });
      held.clear();
    };
  }, [levelId]);

  if (!visible) return null;

  const press = (key: HoldKey, command?: GameCommand['type']) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      heldRef.current.add(key);
      gameStore.virtualControls[key] = true;
      if (command) gameStore.sendCommand({ type: command } as GameCommand);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      heldRef.current.delete(key);
      gameStore.virtualControls[key] = false;
    },
    onPointerCancel: () => {
      heldRef.current.delete(key);
      gameStore.virtualControls[key] = false;
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const tap = (command: GameCommand['type']) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      gameStore.sendCommand({ type: command } as GameCommand);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const btn =
    'pointer-events-auto flex items-center justify-center rounded-full border-2 border-[#4A260C] bg-[#0C2F57]/55 text-amber-100 shadow-[0_4px_0_rgba(0,0,0,0.45)] backdrop-blur-[2px] touch-none select-none active:bg-amber-400/70 active:text-[#3F1D09]';
  // Tamanhos fluidos: em celular estreito (320–430px) a fileira inteira —
  // incluindo variantes com botão extra (jetski, chefão, asa delta) — precisa
  // caber sem cortar o PULAR; em tela maior volta ao tamanho cheio.
  const dirBtn = `${btn} h-[clamp(44px,13vw,64px)] w-[clamp(44px,13vw,64px)] shrink-0`;
  const actBtn = `${btn} h-[clamp(44px,13vw,64px)] w-[clamp(44px,13vw,64px)] shrink-0 flex-col gap-0.5 font-display font-bold text-[9px] leading-none sm:text-[10px]`;
  const bigBtn = `${btn} h-[clamp(52px,16vw,76px)] w-[clamp(52px,16vw,76px)] shrink-0 flex-col gap-0.5 font-display font-bold text-[10px] leading-none bg-emerald-500/60 sm:text-[11px]`;

  const isSwim = levelId === 2 || levelId === 5; // nadar: sobe/desce segurando
  const isFourWay = levelId === 8 || levelId === 9; // RPG / asa delta: 4 direções
  const isJetski = levelId === 7;

  return (
    <div
      data-testid="touch-controls"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between gap-1.5 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:gap-2 sm:p-3 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      {/* Direções (esquerda) */}
      <div className="flex items-end gap-1.5 sm:gap-2">
        <button type="button" aria-label="Mover para a esquerda" data-testid="touch-left" className={dirBtn} {...press('left')}>
          <ChevronLeft className="h-9 w-9" />
        </button>
        {(isSwim || isFourWay) && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              aria-label={isSwim ? 'Nadar para cima' : 'Mover para cima'}
              data-testid="touch-up"
              className={dirBtn}
              {...press(isSwim ? 'jump' : 'up')}
            >
              <ChevronUp className="h-9 w-9" />
            </button>
            <button
              type="button"
              aria-label={isSwim ? 'Nadar para baixo' : 'Mover para baixo'}
              data-testid="touch-down"
              className={dirBtn}
              {...press('down')}
            >
              <ChevronDown className="h-9 w-9" />
            </button>
          </div>
        )}
        <button type="button" aria-label="Mover para a direita" data-testid="touch-right" className={dirBtn} {...press('right')}>
          <ChevronRight className="h-9 w-9" />
        </button>
        {isJetski && (
          <button type="button" aria-label="Frear / ré" data-testid="touch-reverse" className={dirBtn} {...press('reverse')}>
            <ChevronDown className="h-9 w-9" />
          </button>
        )}
      </div>

      {/* Pausa (celular não tem ESC) — acima da fileira, no centro, para não
          roubar largura dos botões de ação em tela estreita */}
      <button
        type="button"
        aria-label="Pausar"
        data-testid="touch-pause"
        className={`${btn} absolute bottom-full left-1/2 mb-2 h-[clamp(36px,10vw,44px)] w-[clamp(36px,10vw,44px)] shrink-0 -translate-x-1/2`}
        onPointerDown={(e) => {
          e.preventDefault();
          onPause();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Pause className="h-5 w-5" />
      </button>

      {/* Ações (direita) */}
      <div className="flex items-end gap-1.5 sm:gap-2">
        {!isJetski && levelId !== 9 && (
          <button type="button" aria-label="Interagir" data-testid="touch-interact" className={actBtn} {...tap('TRIGGER_INTERACT')}>
            <Hand className="h-6 w-6" />
            <span>FALAR</span>
          </button>
        )}
        <button type="button" aria-label="Atacar" data-testid="touch-attack" className={actBtn} {...press('attack', 'TRIGGER_ATTACK')}>
          <Swords className="h-6 w-6" />
          <span>ATACAR</span>
        </button>
        {(isJetski || levelId === 9) && (
          <button
            type="button"
            aria-label={isJetski ? 'Nitro' : 'Turbo'}
            data-testid="touch-nitro"
            className={actBtn}
            {...press('nitro', 'TRIGGER_NITRO')}
          >
            <Flame className="h-6 w-6" />
            <span>{isJetski ? 'NITRO' : 'TURBO'}</span>
          </button>
        )}
        {levelId === 4 && (
          <button type="button" aria-label="Super Ioiô" data-testid="touch-yoyo" className={actBtn} {...tap('TRIGGER_YOYO')}>
            <Sparkles className="h-6 w-6" />
            <span>IOIÔ</span>
          </button>
        )}
        {!isSwim && levelId !== 8 && (
          <button
            type="button"
            aria-label={levelId === 9 ? 'Looping' : 'Pular'}
            data-testid="touch-jump"
            className={bigBtn}
            {...press('jump', 'TRIGGER_JUMP')}
          >
            <ChevronUp className="h-8 w-8" />
            <span>{levelId === 9 ? 'LOOP' : 'PULAR'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
