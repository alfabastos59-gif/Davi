import { useEffect, useRef } from 'react';
import { ASSETS, LEVELS, StageSummary } from '../types/game';

interface StageCelebrationOverlayProps {
  summary: StageSummary;
  runKey: number;
  onDone: () => void;
}

interface Streamer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  amp: number;
  freq: number;
  phase: number;
  phaseSpeed: number;
  angle: number;
  spin: number;
  width: number;
  color: string;
  kind: 'ribbon' | 'confetti' | 'star';
}

const STREAMER_COLORS = [
  '#FACC15',
  '#EF4444',
  '#38BDF8',
  '#22C55E',
  '#F472B6',
  '#FB923C',
  '#A855F7',
  '#FEF08A',
];

const CELEBRATION_MS = 3200;

export function StageCelebrationOverlay({
  summary,
  runKey,
  onDone,
}: StageCelebrationOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);

  const finishOnce = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  // Auto-advance timer + keyboard shortcut (Space / Enter)
  useEffect(() => {
    doneRef.current = false;
    const timer = window.setTimeout(finishOnce, CELEBRATION_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finishOnce();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  // 60fps serpentinas (curling ribbons) + confetti cannon & rain canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const w = canvas.width;
    const h = canvas.height;
    const items: Streamer[] = [];

    const makeItem = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      kind: Streamer['kind'],
    ): Streamer => ({
      x,
      y,
      vx,
      vy,
      length: kind === 'ribbon' ? 42 + Math.random() * 44 : 10 + Math.random() * 8,
      amp: 5 + Math.random() * 7,
      freq: 0.14 + Math.random() * 0.1,
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 5 + Math.random() * 6,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 6,
      width: kind === 'ribbon' ? 5 + Math.random() * 3.5 : 6 + Math.random() * 5,
      color: STREAMER_COLORS[Math.floor(Math.random() * STREAMER_COLORS.length)],
      kind,
    });

    // Side cannons bursting upward toward center!
    for (let i = 0; i < 36; i++) {
      const fromLeft = i % 2 === 0;
      const sx = fromLeft ? -10 : w + 10;
      const sy = h * (0.55 + Math.random() * 0.35);
      const vx = (fromLeft ? 1 : -1) * (240 + Math.random() * 460);
      const vy = -(380 + Math.random() * 440);
      const kind: Streamer['kind'] = i % 3 === 0 ? 'confetti' : 'ribbon';
      items.push(makeItem(sx, sy, vx, vy, kind));
    }

    // Continuous raining serpentinas & confetti from top
    for (let i = 0; i < 64; i++) {
      const sx = Math.random() * w;
      const sy = -Math.random() * h * 0.9;
      const vx = (Math.random() - 0.5) * 110;
      const vy = 120 + Math.random() * 190;
      const r = Math.random();
      const kind: Streamer['kind'] = r < 0.5 ? 'ribbon' : r < 0.85 ? 'confetti' : 'star';
      items.push(makeItem(sx, sy, vx, vy, kind));
    }

    let rafId = 0;
    let last = performance.now();

    const drawStar = (size: number) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * size;
        const py = Math.sin(a) * size;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const cw = canvas.width;
      const ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      for (const s of items) {
        s.phase += s.phaseSpeed * dt;
        s.angle += s.spin * dt;
        s.vy += (s.kind === 'ribbon' ? 280 : 340) * dt;
        s.vx *= 1 - dt * 0.7;
        s.x += (s.vx + Math.sin(s.phase) * 58) * dt;
        s.y += s.vy * dt;

        // Respawn gently at the top once below screen
        if (s.y > ch + 90) {
          s.y = -40 - Math.random() * 80;
          s.x = Math.random() * cw;
          s.vx = (Math.random() - 0.5) * 90;
          s.vy = 110 + Math.random() * 170;
        }

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);

        if (s.kind === 'ribbon') {
          // Curled wavy serpentina ribbon with highlight stroke
          ctx.beginPath();
          const steps = 10;
          for (let k = 0; k <= steps; k++) {
            const t = (k / steps) * s.length;
            const wy = Math.sin(t * s.freq + s.phase) * s.amp;
            if (k === 0) ctx.moveTo(t - s.length / 2, wy);
            else ctx.lineTo(t - s.length / 2, wy);
          }
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.width * (0.65 + 0.35 * Math.abs(Math.cos(s.phase)));
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = Math.max(1.2, s.width * 0.22);
          ctx.stroke();
        } else if (s.kind === 'confetti') {
          ctx.fillStyle = s.color;
          const flipY = Math.cos(s.phase * 1.4);
          ctx.fillRect(-s.length / 2, (-s.width * flipY) / 2, s.length, s.width * Math.max(0.25, Math.abs(flipY)));
        } else {
          ctx.fillStyle = s.color;
          drawStar(7 + Math.sin(s.phase) * 2);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [runKey]);

  const nextMeta = summary.nextLevelId
    ? LEVELS.find((l) => l.id === summary.nextLevelId)
    : null;
  const isFinal = !nextMeta;

  return (
    <div
      onClick={finishOnce}
      className="absolute inset-0 z-50 flex items-center justify-center bg-[#061830]/75 backdrop-blur-[2px] cursor-pointer p-4"
    >
      {/* Fullscreen 60fps serpentinas & confetti layer */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />

      {/* Celebratory center card */}
      <div className="celebration-pop relative z-10 flex flex-col items-center w-full max-w-md rounded-3xl ocean-panel border-4 border-yellow-300 overflow-hidden shadow-2xl">
        <div className="wood-panel w-full py-3 px-5 text-center border-x-0 border-t-0">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-yellow-200 title-stroke tracking-wide">
            {isFinal ? 'PARABÉNS, CAMPEÃO!' : 'FASE CONCLUÍDA!'}
          </h2>
          <p className="font-display text-sm sm:text-base text-amber-100 mt-0.5">
            {summary.levelTitle}
          </p>
        </div>

        <div className="flex flex-col items-center p-5 w-full gap-3">
          {/* Animated celebration GIF */}
          <div className="relative rounded-2xl overflow-hidden border-4 border-yellow-300 shadow-[0_0_28px_rgba(250,204,21,0.5)] bg-sky-500">
            <img
              key={runKey}
              src={`${ASSETS.celebrationGif}?r=${runKey}`}
              alt="Davi festejando a vitória"
              className="w-60 h-52 sm:w-72 sm:h-64 object-cover block"
            />
          </div>

          {/* Score & Next stage label */}
          <div className="flex items-center gap-4 text-center">
            <span className="font-display text-xl sm:text-2xl font-bold text-yellow-300 hud-num-stroke">
              +{summary.stageScore} pts
            </span>
            {summary.stageCoinsFound + summary.coinsEarnedFromPoints > 0 && (
              <span className="font-display text-xl sm:text-2xl font-bold text-emerald-300 hud-num-stroke">
                +{summary.stageCoinsFound + summary.coinsEarnedFromPoints} moedas
              </span>
            )}
          </div>

          <p className="font-display text-sm sm:text-base text-sky-100 text-center">
            {nextMeta ? `Indo para: ${nextMeta.title}` : 'Abrindo troféu final!'}
          </p>

          {/* Auto-advance progress bar */}
          <div className="w-full h-3 rounded-full bg-slate-900/70 border border-sky-400/40 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-yellow-400 via-amber-300 to-emerald-400 celebration-bar" />
          </div>
        </div>
      </div>
    </div>
  );
}
