import { CrabKind, LevelId, TrashKind } from '../../types/game';

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h?: number;
}

export interface MovingPlatformDef {
  x: number;
  y: number;
  w: number;
  moveX: number;
  moveY: number;
  speed: number;
}

export interface TrashSpawn {
  id: string;
  x: number;
  y: number;
  kind: TrashKind;
}

export interface CoinSpawn {
  id: string;
  x: number;
  y: number;
}

export interface CrabSpawn {
  x: number;
  y: number;
  kind: CrabKind;
  minX: number;
  maxX: number;
}

export interface SpikeSpawn {
  x: number;
  y: number;
}

export interface StageBlueprint {
  id: LevelId;
  worldWidth: number;
  worldHeight: number;
  theme: 'beach' | 'reef' | 'cave' | 'castle';
  platformKey: string;
  spawn: { x: number; y: number };
  vendorPos?: { x: number; y: number };
  scooterPos?: { x: number; y: number };
  checkpoints: Array<{ x: number; y: number }>;
  portalPos: { x: number; y: number };
  groundSegments: PlatformDef[];
  platforms: PlatformDef[];
  movingPlatforms: MovingPlatformDef[];
  trash: TrashSpawn[];
  coins: CoinSpawn[];
  crabs: CrabSpawn[];
  spikes: SpikeSpawn[];
  secretZone?: { x: number; y: number; w: number; h: number };
  hasBossQueen?: boolean;
  bossArenaX?: number;
  diveSuitPos?: { x: number; y: number };
  cagedMermaidPos?: { x: number; y: number };
  signs?: Array<{ x: number; y: number; text: string }>;
}

const GROUND_Y = 580;

export const STAGE_BLUEPRINTS: Record<1 | 2 | 3 | 4, StageBlueprint> = {
  // ── FASE 1 — PRAIA DA RECICLAGEM ───────────────────────────────────────────
  1: {
    id: 1,
    worldWidth: 3200,
    worldHeight: 680,
    theme: 'beach',
    platformKey: 'plat_beach',
    spawn: { x: 110, y: 500 },
    vendorPos: { x: 1180, y: 530 },
    checkpoints: [{ x: 1650, y: 540 }],
    diveSuitPos: { x: 2945, y: 520 },
    portalPos: { x: 3085, y: 520 },
    groundSegments: [
      { x: 0, y: GROUND_Y, w: 940, h: 120 },
      { x: 1060, y: GROUND_Y, w: 860, h: 120 },
      { x: 2050, y: GROUND_Y, w: 1150, h: 120 },
    ],
    platforms: [
      { x: 280, y: 495, w: 170 },
      { x: 520, y: 425, w: 180 },
      { x: 760, y: 485, w: 160 },
      { x: 960, y: 515, w: 110 },
      { x: 1380, y: 485, w: 190 },
      { x: 1630, y: 410, w: 180 },
      { x: 1900, y: 495, w: 140 },
      { x: 2220, y: 490, w: 190 },
      { x: 2470, y: 415, w: 190 },
      { x: 2720, y: 480, w: 170 },
    ],
    movingPlatforms: [],
    trash: [
      { id: '1_t1', x: 220, y: 540, kind: 'bottle' },
      { id: '1_t2', x: 340, y: 455, kind: 'cap' },
      { id: '1_t3', x: 400, y: 455, kind: 'bottle' },
      { id: '1_t4', x: 580, y: 385, kind: 'straw' },
      { id: '1_t5', x: 640, y: 385, kind: 'cap' },
      { id: '1_t6', x: 820, y: 445, kind: 'bottle' },
      { id: '1_t7', x: 1015, y: 475, kind: 'straw' },
      { id: '1_t8', x: 1310, y: 540, kind: 'bottle' },
      { id: '1_t9', x: 1450, y: 445, kind: 'cap' },
      { id: '1_t10', x: 1510, y: 445, kind: 'straw' },
      { id: '1_t11', x: 1700, y: 370, kind: 'straw' },
      { id: '1_t12', x: 1760, y: 370, kind: 'cap' },
      { id: '1_t13', x: 2130, y: 540, kind: 'bottle' },
      { id: '1_t14', x: 2290, y: 450, kind: 'cap' },
      { id: '1_t15', x: 2540, y: 375, kind: 'straw' },
      { id: '1_t16', x: 2600, y: 375, kind: 'bottle' },
      { id: '1_t17', x: 2780, y: 440, kind: 'cap' },
      { id: '1_t18', x: 2890, y: 540, kind: 'straw' },
    ],
    coins: [
      { id: '1_c1', x: 470, y: 540 },
      { id: '1_c2', x: 610, y: 540 },
      { id: '1_c3', x: 1480, y: 540 },
      { id: '1_c4', x: 1730, y: 540 },
      { id: '1_c5', x: 1965, y: 455 },
      { id: '1_c6', x: 2340, y: 540 },
      { id: '1_c7', x: 2570, y: 540 },
      { id: '1_c8', x: 2830, y: 440 },
    ],
    crabs: [
      // Apenas 2 caranguejos vermelhos amigáveis no trecho final para apresentar o perigo
      { x: 2380, y: 550, kind: 'red', minX: 2160, maxX: 2640 },
      { x: 2790, y: 550, kind: 'red', minX: 2660, maxX: 2860 },
    ],
    spikes: [],
    signs: [
      { x: 190, y: 540, text: 'Recicle a praia! 100 pts = 10 moedas' },
      { x: 2840, y: 540, text: 'Pegue a roupa de mergulho e entre no mar →' },
    ],
  },

  // ── FASE 2 — RECIFE DOS CARANGUEJOS ────────────────────────────────────────
  2: {
    id: 2,
    worldWidth: 3400,
    worldHeight: 680,
    theme: 'reef',
    platformKey: 'plat_reef',
    spawn: { x: 100, y: 420 },
    scooterPos: { x: 1580, y: 455 },
    checkpoints: [{ x: 1720, y: 540 }],
    portalPos: { x: 3240, y: 520 },
    groundSegments: [
      { x: 0, y: GROUND_Y, w: 840, h: 120 },
      { x: 960, y: GROUND_Y, w: 940, h: 120 },
      { x: 2040, y: GROUND_Y, w: 620, h: 120 },
      { x: 2780, y: GROUND_Y, w: 620, h: 120 },
    ],
    platforms: [
      { x: 260, y: 490, w: 180 },
      { x: 520, y: 410, w: 200 },
      { x: 860, y: 500, w: 110 },
      { x: 1100, y: 475, w: 200 },
      { x: 1360, y: 395, w: 190 },
      { x: 1880, y: 495, w: 160 },
      { x: 2140, y: 465, w: 190 },
      { x: 2400, y: 385, w: 190 },
      { x: 2660, y: 485, w: 130 },
      { x: 2880, y: 445, w: 200 },
    ],
    movingPlatforms: [],
    trash: [
      { id: '2_t1', x: 320, y: 450, kind: 'bottle' },
      { id: '2_t2', x: 580, y: 370, kind: 'cap' },
      { id: '2_t3', x: 640, y: 370, kind: 'straw' },
      { id: '2_t4', x: 910, y: 460, kind: 'bottle' },
      { id: '2_t5', x: 1170, y: 435, kind: 'cap' },
      { id: '2_t6', x: 1230, y: 435, kind: 'bottle' },
      { id: '2_t7', x: 1420, y: 355, kind: 'straw' },
      { id: '2_t8', x: 1480, y: 355, kind: 'straw' },
      { id: '2_t9', x: 1955, y: 455, kind: 'cap' },
      { id: '2_t10', x: 2210, y: 425, kind: 'bottle' },
      { id: '2_t11', x: 2460, y: 345, kind: 'straw' },
      { id: '2_t12', x: 2520, y: 345, kind: 'cap' },
      { id: '2_t13', x: 2720, y: 445, kind: 'bottle' },
      { id: '2_t14', x: 2950, y: 405, kind: 'straw' },
      { id: '2_t15', x: 3010, y: 405, kind: 'cap' },
      { id: '2_t16', x: 3120, y: 540, kind: 'bottle' },
    ],
    coins: [
      { id: '2_c1', x: 440, y: 540 },
      { id: '2_c2', x: 740, y: 540 },
      { id: '2_c3', x: 1280, y: 540 },
      { id: '2_c4', x: 1460, y: 540 },
      { id: '2_c5', x: 2290, y: 540 },
      { id: '2_c6', x: 2490, y: 540 },
      { id: '2_c7', x: 2980, y: 540 },
    ],
    crabs: [
      { x: 480, y: 550, kind: 'red', minX: 280, maxX: 780 },
      { x: 600, y: 382, kind: 'red', minX: 540, maxX: 700 },
      { x: 1180, y: 550, kind: 'blue', minX: 1000, maxX: 1480 },
      { x: 1800, y: 550, kind: 'red', minX: 1680, maxX: 1870 },
      { x: 2260, y: 550, kind: 'blue', minX: 2080, maxX: 2610 },
      { x: 2470, y: 357, kind: 'red', minX: 2420, maxX: 2570 },
      { x: 2980, y: 550, kind: 'blue', minX: 2820, maxX: 3160 },
    ],
    spikes: [
      { x: 1360, y: 567 },
      { x: 2380, y: 567 },
    ],
    signs: [
      { x: 180, y: 540, text: 'Aperte X para atacar com picolé!' },
      { x: 1500, y: 540, text: 'Teclas 1–5 ativam picolés mágicos!' },
    ],
  },

  // ── FASE 3 — CAVERNA MISTERIOSA ────────────────────────────────────────────
  3: {
    id: 3,
    worldWidth: 3600,
    worldHeight: 680,
    theme: 'cave',
    platformKey: 'plat_cave',
    spawn: { x: 100, y: 500 },
    checkpoints: [{ x: 1960, y: 540 }],
    portalPos: { x: 3440, y: 520 },
    groundSegments: [
      { x: 0, y: GROUND_Y, w: 680, h: 120 },
      { x: 1040, y: GROUND_Y, w: 620, h: 120 },
      { x: 1760, y: GROUND_Y, w: 620, h: 120 },
      { x: 2740, y: GROUND_Y, w: 860, h: 120 },
    ],
    platforms: [
      { x: 260, y: 490, w: 170 },
      { x: 480, y: 410, w: 170 },
      // Passagem secreta elevada cheia de tesouros!
      { x: 1120, y: 330, w: 460 },
      { x: 1220, y: 470, w: 200 },
      { x: 1470, y: 400, w: 150 },
      { x: 2060, y: 475, w: 180 },
      { x: 2860, y: 475, w: 190 },
      { x: 3120, y: 410, w: 190 },
    ],
    movingPlatforms: [
      { x: 750, y: 495, w: 145, moveX: 120, moveY: 0, speed: 1.5 },
      { x: 1660, y: 480, w: 120, moveX: 0, moveY: 75, speed: 1.7 },
      { x: 2440, y: 490, w: 150, moveX: 135, moveY: 0, speed: 1.65 },
      { x: 2610, y: 420, w: 125, moveX: 0, moveY: 65, speed: 1.5 },
    ],
    secretZone: { x: 1120, y: 240, w: 460, h: 100 },
    trash: [
      { id: '3_t1', x: 320, y: 450, kind: 'bottle' },
      { id: '3_t2', x: 540, y: 370, kind: 'cap' },
      { id: '3_t3', x: 830, y: 440, kind: 'straw' },
      // Tesouro da passagem secreta
      { id: '3_t4', x: 1200, y: 290, kind: 'straw' },
      { id: '3_t5', x: 1280, y: 290, kind: 'straw' },
      { id: '3_t6', x: 1360, y: 290, kind: 'cap' },
      { id: '3_t7', x: 1440, y: 290, kind: 'straw' },
      { id: '3_t8', x: 1300, y: 430, kind: 'bottle' },
      { id: '3_t9', x: 1530, y: 360, kind: 'cap' },
      { id: '3_t10', x: 2130, y: 435, kind: 'bottle' },
      { id: '3_t11', x: 2510, y: 430, kind: 'straw' },
      { id: '3_t12', x: 2930, y: 435, kind: 'cap' },
      { id: '3_t13', x: 3180, y: 370, kind: 'straw' },
      { id: '3_t14', x: 3240, y: 370, kind: 'bottle' },
      { id: '3_t15', x: 3320, y: 540, kind: 'cap' },
    ],
    coins: [
      { id: '3_c1', x: 1160, y: 290 },
      { id: '3_c2', x: 1240, y: 290 },
      { id: '3_c3', x: 1320, y: 290 },
      { id: '3_c4', x: 1400, y: 290 },
      { id: '3_c5', x: 1480, y: 290 },
      { id: '3_c6', x: 2210, y: 540 },
      { id: '3_c7', x: 2990, y: 540 },
      { id: '3_c8', x: 3210, y: 540 },
    ],
    crabs: [
      { x: 460, y: 550, kind: 'blue', minX: 220, maxX: 640 },
      { x: 1320, y: 544, kind: 'giant', minX: 1090, maxX: 1600 },
      { x: 1340, y: 296, kind: 'legendary', minX: 1160, maxX: 1540 },
      { x: 2180, y: 544, kind: 'giant', minX: 2010, maxX: 2340 },
      { x: 3000, y: 544, kind: 'giant', minX: 2790, maxX: 3320 },
      { x: 3190, y: 382, kind: 'blue', minX: 3140, maxX: 3290 },
    ],
    spikes: [
      { x: 360, y: 567 },
      { x: 1180, y: 567 },
      { x: 2080, y: 567 },
      { x: 2900, y: 567 },
    ],
    signs: [
      { x: 170, y: 540, text: 'Cuidado com as armadilhas e plataformas móveis!' },
      { x: 1440, y: 540, text: 'Dica: suba alto para achar a passagem secreta!' },
    ],
  },

  // ── FASE 4 — CASTELO DA RAINHA (CHEFÃO FINAL!) ─────────────────────────────
  4: {
    id: 4,
    worldWidth: 2950,
    worldHeight: 680,
    theme: 'castle',
    platformKey: 'plat_castle',
    spawn: { x: 100, y: 500 },
    checkpoints: [{ x: 1620, y: 540 }],
    portalPos: { x: 2810, y: 520 },
    groundSegments: [
      { x: 0, y: GROUND_Y, w: 2950, h: 120 },
    ],
    platforms: [
      { x: 320, y: 485, w: 180 },
      { x: 640, y: 425, w: 200 },
      { x: 1040, y: 475, w: 190 },
      // Plataformas estratégicas na arena da Rainha!
      { x: 1920, y: 465, w: 170 },
      { x: 2220, y: 390, w: 200 },
      { x: 2510, y: 465, w: 170 },
    ],
    movingPlatforms: [],
    trash: [
      { id: '4_t1', x: 380, y: 445, kind: 'bottle' },
      { id: '4_t2', x: 440, y: 445, kind: 'cap' },
      { id: '4_t3', x: 710, y: 385, kind: 'straw' },
      { id: '4_t4', x: 770, y: 385, kind: 'straw' },
      { id: '4_t5', x: 1110, y: 435, kind: 'cap' },
      { id: '4_t6', x: 1170, y: 435, kind: 'bottle' },
      { id: '4_t7', x: 1980, y: 425, kind: 'cap' },
      { id: '4_t8', x: 2290, y: 350, kind: 'straw' },
      { id: '4_t9', x: 2350, y: 350, kind: 'straw' },
      { id: '4_t10', x: 2570, y: 425, kind: 'bottle' },
    ],
    coins: [
      { id: '4_c1', x: 520, y: 540 },
      { id: '4_c2', x: 920, y: 540 },
      { id: '4_c3', x: 1320, y: 540 },
      { id: '4_c4', x: 2020, y: 425 },
      { id: '4_c5', x: 2320, y: 350 },
      { id: '4_c6', x: 2610, y: 425 },
    ],
    crabs: [
      { x: 500, y: 550, kind: 'blue', minX: 260, maxX: 820 },
      // Caranguejo Chefe — guarda real da Rainha!
      { x: 1120, y: 538, kind: 'boss', minX: 880, maxX: 1380 },
    ],
    spikes: [
      { x: 840, y: 567 },
    ],
    hasBossQueen: true,
    bossArenaX: 1820,
    signs: [
      { x: 190, y: 540, text: 'Vença o Caranguejo Chefe e enfrente o Polvo Octopus!' },
    ],
  },
};
