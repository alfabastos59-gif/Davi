export type ScreenId =
  | 'splash'
  | 'menu'
  | 'levels'
  | 'instructions'
  | 'playing'
  | 'shop'
  | 'inventory'
  | 'pause'
  | 'gameover'
  | 'victory'
  | 'finalVictory';

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export type TrashKind = 'bottle' | 'cap' | 'straw';

export type PopsicleId = 'green' | 'blue' | 'orange' | 'purple' | 'red';

export type CrabKind = 'red' | 'blue' | 'giant' | 'legendary' | 'boss';

export type SceneMusicTheme = 'beach' | 'stage1' | 'reef' | 'cave' | 'boss' | 'circus' | 'action' | 'victory' | 'none';

export const ASSETS = {
  coverArt: '/assets/aistudio/Davi_e_os_Caranguejos_na_Praia_15367033.png',
  daviSheet: '/assets/aistudio/Davi_fa2d2a18.png',
  davi2Sheet: '/assets/aistudio/Davi2_2224cd57.jpg',
  daviDiverSheet: '/assets/aistudio/Ficha_de_Personagem__Jovem_Mergulhador2_f27fccd4.jpg',
  daviSwimSheet: '/assets/aistudio/davi_swim_gif_sheet.png',
  mermaidSheet: '/assets/aistudio/Sereia2_532f8c63.jpg',
  vendorSheet: '/assets/aistudio/Ficha_de_Personagem_do_Vendedor_de_Picol_s2_0e77eb16.jpg',
  octopusSheet: '/assets/aistudio/Ficha_de_Anima__es_do_Tobias__Polvo_das_Trevas2_3750648f.jpg',
  octopusPortrait: '/assets/aistudio/Vil_o_Octopus_Tobias_no_Covil_Submarino_d37aae5c.png',
  superYoyoArt: '/assets/aistudio/Super_Ioi___Poder_Especial_do_Davi_fab1ba82.png',
  redCrabSheet: '/assets/aistudio/Caranguijo_700b1d0f.png',
  subCrabSheet: '/assets/aistudio/Ficha_de_Personagem__Caranguejo_Submarino_9b7f2448.png',
  happyFishSheet: '/assets/aistudio/Ficha_de_Personagens_Submarinos_Coloridos_f5e3ce92.png',
  evilFishSheet: '/assets/aistudio/Painel_de_Personagens_Subaqu_ticos_6146d107.png',
  submarineMineSheet: '/assets/aistudio/Minas_Submarinas_em_A__o_a3d6a9e1.png',
  monkeysSheet: '/assets/aistudio/Macacos_Vermelho_e_Verde_em_A__o_ac04040a.png',
  jetskiSheet: '/assets/aistudio/Jetski_Vermelho_em_A__o_14a74aab.png',
  buoysSheet: '/assets/aistudio/Boias_de_Navega__o_em_A__o_0864d4a6.png',
  boatsSheet: '/assets/aistudio/Galeria_Colorida_de_Barcos_Cartoon_4cd8e9d8.png',
  scooterArt: '/assets/aistudio/Scooter_Subaqu_tico_em_A__o_7e7a9ee6.png',
  hangGliderArt: '/assets/aistudio/Gemini_Generated_Image_6d320167ba582455_274ee53e.jpeg',
  celebrationGif: '/assets/aistudio/Garoto_Aranha_em_Celebra__o_Triunfante_a52ead59.gif',
  backgrounds: {
    beach: '/src/assets/images/bg_beach_illustrated_1796693131519.jpg',
    reef: '/src/assets/images/bg_reef_illustrated_1796693133676.jpg',
    cave: '/src/assets/images/bg_cave_illustrated_1796693138072.jpg',
    castle: '/src/assets/images/bg_castle_illustrated_1796693141039.jpg',
    rescue: '/src/assets/images/bg_rescue_illustrated_1796693139740.jpg',
  },
  audio: {
    beachMusic: '/assets/aistudio/maresia-race_f0e1a35d.mp3',
    stage1Music: '/assets/aistudio/Black_Sabbath-Behind_The_Wall_of_Sleep_40f9ba17.mp3',
    jetskiMusic: '/assets/aistudio/COB-Bed_Of_Razors_3629ec20.mp3',
    pickup: '/assets/aistudio/item-pickup_987dd60c.mp3',
    hit: '/assets/aistudio/power-hit_6139509d.mp3',
    turbo: '/assets/aistudio/drift-turbo_a558d586.mp3',
    fanfare: '/assets/aistudio/countdown-go_761506c1.mp3',
  },
} as const;

export const TRASH_POINTS: Record<TrashKind, { label: string; points: number; color: string }> = {
  bottle: { label: 'Garrafa plástica', points: 10, color: '#38BDF8' },
  cap: { label: 'Tampinha', points: 15, color: '#FACC15' },
  straw: { label: 'Canudo', points: 20, color: '#F472B6' },
};

export interface PopsicleDef {
  id: PopsicleId;
  hotkey: string;
  name: string;
  powerName: string;
  description: string;
  price: number;
  durationSec: number; // 0 for instant explosion
  color: string;
  borderColor: string;
  badgeText: string;
}

export const POPSICLE_CATALOG: PopsicleDef[] = [
  {
    id: 'green',
    hotkey: '1',
    name: 'Picolé Verde',
    powerName: 'Super Velocidade',
    description: 'Aumenta temporariamente a velocidade de corrida e pulo de Davi.',
    price: 10,
    durationSec: 8,
    color: '#22C55E',
    borderColor: '#15803D',
    badgeText: '8s',
  },
  {
    id: 'blue',
    hotkey: '2',
    name: 'Picolé Azul',
    powerName: 'Congelamento',
    description: 'Paralisa os caranguejos por perto em blocos de gelo mágicos.',
    price: 15,
    durationSec: 6,
    color: '#38BDF8',
    borderColor: '#0369A1',
    badgeText: '6s',
  },
  {
    id: 'orange',
    hotkey: '3',
    name: 'Picolé Laranja',
    powerName: 'Super Ataque',
    description: 'Disparos de picolé maiores e com dano dobrado nos inimigos.',
    price: 15,
    durationSec: 10,
    color: '#F97316',
    borderColor: '#C2410C',
    badgeText: '10s',
  },
  {
    id: 'purple',
    hotkey: '4',
    name: 'Picolé Roxo',
    powerName: 'Escudo Mágico',
    description: 'Cria uma barreira brilhante que protege Davi de ataques.',
    price: 20,
    durationSec: 9,
    color: '#A855F7',
    borderColor: '#6B21A8',
    badgeText: '9s',
  },
  {
    id: 'red',
    hotkey: '5',
    name: 'Picolé Vermelho',
    powerName: 'Explosão',
    description: 'Libera uma onda explosiva que atinge vários inimigos ao mesmo tempo.',
    price: 25,
    durationSec: 0,
    color: '#EF4444',
    borderColor: '#991B1B',
    badgeText: 'Área',
  },
];

export const DOUBLE_JUMP_PRICE = 30;
export const POINTS_PER_CONVERSION = 100;
export const COINS_PER_CONVERSION = 10;

export interface LevelMeta {
  id: LevelId;
  sceneKey: string;
  title: string;
  subtitle: string;
  objective: string;
  themeColor: string;
  accentColor: string;
  music: SceneMusicTheme;
  tip: string;
}

export const LEVELS: LevelMeta[] = [
  {
    id: 1,
    sceneKey: 'BeachScene',
    title: 'Fase 1 — Praia da Reciclagem',
    subtitle: 'Areia ensolarada, coqueiros e coleta de resíduos',
    objective: 'Recolha os resíduos, fale com o vendedor e pegue a roupa de mergulho no final da praia.',
    themeColor: '#0EA5E9',
    accentColor: '#FACC15',
    music: 'stage1',
    tip: 'Use ← → para andar, Espaço para pular e pegue a roupa de mergulho no fim da praia!',
  },
  {
    id: 2,
    sceneKey: 'ReefScene',
    title: 'Fase 2 — Recife dos Caranguejos',
    subtitle: 'Nade pelo fundo do mar e pilote o Scooter Aquático!',
    objective: 'Nade pelo recife, pegue o Scooter Aquático, enfrente os caranguejos e recicle os resíduos!',
    themeColor: '#06B6D4',
    accentColor: '#38BDF8',
    music: 'reef',
    tip: 'Segure ↑ ou Espaço para nadar e pegue o Scooter Aquático no meio do recife!',
  },
  {
    id: 3,
    sceneKey: 'CaveScene',
    title: 'Fase 3 — Caverna Misteriosa',
    subtitle: 'Plataformas móveis, cristais e passagem secreta',
    objective: 'Atravesse as armadilhas, vença os caranguejos gigantes e ache a entrada do castelo.',
    themeColor: '#4338CA',
    accentColor: '#818CF8',
    music: 'cave',
    tip: 'Fique atento à passagem secreta brilhante cheia de moedas e resíduos!',
  },
  {
    id: 4,
    sceneKey: 'CastleScene',
    title: 'Fase 4 — Covil do Polvo Octopus',
    subtitle: 'Enfrente o Polvo Octopus Tobias no covil submarino',
    objective: 'Derrote o Polvo Octopus usando o Super Ioiô (C) e entre no portal para salvar a Sereia!',
    themeColor: '#581C87',
    accentColor: '#F472B6',
    music: 'boss',
    tip: 'Use o Super Ioiô (C) contra o Polvo Octopus e entre no portal brilhante!',
  },
  {
    id: 5,
    sceneKey: 'FinalScene',
    title: 'Fase 5 — Fundo do Mar',
    subtitle: 'Mergulhe, enfrente os peixes bravos e salve a Sereia!',
    objective: 'Nade com o traje de mergulho, vença os peixes e liberte a Sereia!',
    themeColor: '#0369A1',
    accentColor: '#38BDF8',
    music: 'reef',
    tip: 'Segure ↑ ou Espaço para nadar para cima e use Picolé (X) ou Super Ioiô (C) nos peixes!',
  },
  {
    id: 6,
    sceneKey: 'CoconutScene',
    title: 'Fase 6 — Ilha dos Coqueiros',
    subtitle: 'Desvie dos cocos dos macacos e conquiste o Jetski!',
    objective: 'Atravesse os coqueiros escapando dos cocos jogados pelos macacos até alcançar o Jetski!',
    themeColor: '#16A34A',
    accentColor: '#EF4444',
    music: 'circus',
    tip: 'Cuidado com os cocos dos macacos! Use Picolé (X) ou Super Ioiô (C) e chegue ao Jetski!',
  },
  {
    id: 7,
    sceneKey: 'JetskiScene',
    title: 'Fase 7 — Corrida de Jetski',
    subtitle: 'Corrida 3D no canal iluminado com nitro, rampas e boias!',
    objective: 'Ultrapasse os rivais, salte as rampas, use o Nitro e recolha moedas e recicláveis até a chegada!',
    themeColor: '#DC2626',
    accentColor: '#38BDF8',
    music: 'action',
    tip: 'Use ← → para pilotar o Jetski, Shift para Nitro, Espaço para saltar e S/↓ para ré!',
  },
  {
    id: 8,
    sceneKey: 'RpgScene',
    title: 'Fase 8 — Ilha do Farol (RPG)',
    subtitle: 'Explore a ilha em visão RPG, suba de nível e vença o Rei Caranguejo!',
    objective: 'Fale com o Sorveteiro (!), recicle os resíduos da praia, abra baús e derrote o Rei Caranguejo!',
    themeColor: '#D97706',
    accentColor: '#FACC15',
    music: 'beach',
    tip: 'Use Setas/WASD para explorar em todas as direções, X para Picolé, C para Super Ioiô e E para missões e baús!',
  },
  {
    id: 9,
    sceneKey: 'HangGliderScene',
    title: 'Fase 9 — Voo de Asa Delta',
    subtitle: 'Voe sobre os penhascos e o mar com a Asa Delta turbo!',
    objective: 'Pegue as correntes de vento, desvie das minas e rochas, recicle 8 resíduos e pouse no arco final!',
    themeColor: '#EA580C',
    accentColor: '#38BDF8',
    music: 'action',
    tip: 'Use ↑ ↓ ← → para planar e manobrar, Shift para Turbo de Vento, X para Picolé e C para Super Ioiô!',
  },
];

export interface PurchaseRecord {
  id: string;
  itemName: string;
  price: number;
  timestamp: string;
}

export interface LevelRecord {
  completed: boolean;
  bestScore: number;
  bestTrash: number;
  totalTrashInLevel: number;
  medal: MedalTier;
}

export interface AudioSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export interface SaveProfile {
  version: number;
  unlockedLevel: LevelId;
  totalPoints: number;
  convertedPoints: number; // strictly tracks multiples of 100 already converted to coins
  coins: number;
  highScore: number;
  trashTotals: {
    bottle: number;
    cap: number;
    straw: number;
  };
  totalPopsiclesBought: number;
  doubleJumpUnlocked: boolean;
  inventory: Record<PopsicleId, number>;
  selectedPopsicle: PopsicleId;
  purchaseHistory: PurchaseRecord[];
  levelRecords: Record<LevelId, LevelRecord>;
  audio: AudioSettings;
}

export interface ActivePowerTimer {
  id: PopsicleId;
  remaining: number;
  duration: number;
}

export interface LevelHudState {
  levelId: LevelId;
  levelTitle: string;
  hp: number;
  maxHp: number;
  stageScore: number;
  stageTrashCollected: number;
  stageTrashTotal: number;
  stageCoinsFound: number;
  damageTaken: number;
  enemiesDefeated: number;
  progress: number; // 0..1
  nearInteractable: null | {
    kind: 'vendor' | 'portal' | 'cage';
    label: string;
  };
  activePowers: ActivePowerTimer[];
  boss: null | {
    name: string;
    hp: number;
    maxHp: number;
    shielded: boolean;
    phaseLabel: string;
  };
  toast: null | {
    id: number;
    text: string;
    tone: 'gold' | 'eco' | 'power' | 'warn';
  };
  rescueCompleted: boolean;
  secretFound: boolean;
  yoyoReady?: boolean;
  yoyoSupercharged?: boolean;
  raceInfo?: {
    rank: number;
    totalRacers: number;
    speedKmh: number;
    nitro: number;
    nitroActive: boolean;
    racers: Array<{ name: string; color: string; isPlayer: boolean }>;
  } | null;
  rpgInfo?: {
    level: number;
    xp: number;
    xpNext: number;
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    questTitle: string;
    questProgress: string;
    playerNormX: number;
    playerNormY: number;
    markers: Array<{ x: number; y: number; kind: 'enemy' | 'boss' | 'trash' | 'npc' | 'chest' }>;
  } | null;
  gliderInfo?: {
    speedKmh: number;
    turbo: number;
    turboActive: boolean;
  } | null;
}

export interface StageSummary {
  levelId: LevelId;
  levelTitle: string;
  stageScore: number;
  trashCollected: number;
  trashTotal: number;
  coinsEarnedFromPoints: number;
  stageCoinsFound: number;
  enemiesDefeated: number;
  damageTaken: number;
  medal: MedalTier;
  isNewBest: boolean;
  nextLevelId: LevelId | null;
}

export interface VirtualControlsState {
  left: boolean;
  right: boolean;
  up?: boolean;
  down?: boolean;
  jump: boolean;
  attack: boolean;
  interact: boolean;
  reverse?: boolean;
  nitro?: boolean;
}

export interface CrabSpec {
  kind: CrabKind;
  name: string;
  hp: number;
  speed: number;
  scale: number;
  scoreValue: number;
  coinDrop: number;
}

export const CRAB_SPECS: Record<CrabKind, CrabSpec> = {
  red: {
    kind: 'red',
    name: 'Caranguejo Vermelho',
    hp: 2,
    speed: 78,
    scale: 1,
    scoreValue: 25,
    coinDrop: 2,
  },
  blue: {
    kind: 'blue',
    name: 'Caranguejo Azul e Roxo',
    hp: 2,
    speed: 138,
    scale: 1.02,
    scoreValue: 35,
    coinDrop: 3,
  },
  giant: {
    kind: 'giant',
    name: 'Caranguejo Gigante',
    hp: 5,
    speed: 64,
    scale: 1.48,
    scoreValue: 70,
    coinDrop: 6,
  },
  legendary: {
    kind: 'legendary',
    name: 'Caranguejo Lendário',
    hp: 6,
    speed: 118,
    scale: 1.28,
    scoreValue: 120,
    coinDrop: 12,
  },
  boss: {
    kind: 'boss',
    name: 'Caranguejo Chefe',
    hp: 10,
    speed: 96,
    scale: 1.65,
    scoreValue: 160,
    coinDrop: 15,
  },
};
