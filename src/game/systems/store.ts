import { storageRepository } from '../../services/storageService';
import {
  AudioSettings,
  COINS_PER_CONVERSION,
  DOUBLE_JUMP_PRICE,
  LevelHudState,
  LevelId,
  MedalTier,
  POINTS_PER_CONVERSION,
  POPSICLE_CATALOG,
  PopsicleId,
  SaveProfile,
  StageSummary,
  TRASH_POINTS,
  TrashKind,
  VirtualControlsState,
} from '../../types/game';
import { audioSystem } from './audioSystem';

type Listener = () => void;

export type GameCommand =
  | { type: 'START_LEVEL'; levelId: LevelId }
  | { type: 'GO_MENU_BG' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'ACTIVATE_POPSICLE'; popsicleId: PopsicleId }
  | { type: 'TRIGGER_INTERACT' }
  | { type: 'TRIGGER_ATTACK' }
  | { type: 'TRIGGER_YOYO' }
  | { type: 'TRIGGER_JUMP' }
  | { type: 'TRIGGER_NITRO' };

type CommandListener = (cmd: GameCommand) => void;

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function createInitialHud(): LevelHudState {
  return {
    levelId: 1,
    levelTitle: 'Fase 1 — Praia da Reciclagem',
    hp: 5,
    maxHp: 5,
    stageScore: 0,
    stageTrashCollected: 0,
    stageTrashTotal: 1,
    stageCoinsFound: 0,
    damageTaken: 0,
    enemiesDefeated: 0,
    progress: 0,
    nearInteractable: null,
    activePowers: [],
    boss: null,
    toast: null,
    rescueCompleted: false,
    secretFound: false,
  };
}

class GameStore {
  private profile: SaveProfile;
  private hud: LevelHudState = createInitialHud();
  private listeners = new Set<Listener>();
  private cmdListeners = new Set<CommandListener>();
  private collectedIdsInRun = new Set<string>();
  private coinsConvertedInRun = 0;
  private toastSeq = 1;

  public virtualControls: VirtualControlsState = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    attack: false,
    interact: false,
    reverse: false,
    nitro: false,
  };

  public onOpenShopFromWorld: (() => void) | null = null;
  public onStageCompleted: ((summary: StageSummary) => void) | null = null;
  public onFinalRescueCompleted: (() => void) | null = null;
  public onGameOver: ((levelId: LevelId, stageScore: number, trashCollected: number) => void) | null = null;
  public onPauseShortcut: (() => void) | null = null;
  public onInventoryShortcut: (() => void) | null = null;
  public onAssetsProgress: ((pct: number) => void) | null = null;
  public onAssetsReady: (() => void) | null = null;

  constructor() {
    this.profile = storageRepository.load();
    audioSystem.applySettings(this.profile.audio);
  }

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public onCommand(fn: CommandListener): () => void {
    this.cmdListeners.add(fn);
    return () => this.cmdListeners.delete(fn);
  }

  public sendCommand(cmd: GameCommand) {
    this.cmdListeners.forEach((fn) => fn(cmd));
  }

  public getProfile(): SaveProfile {
    return this.profile;
  }

  public getHud(): LevelHudState {
    return this.hud;
  }

  public updateHud(patch: Partial<LevelHudState>) {
    this.hud = { ...this.hud, ...patch };
    this.notify();
  }

  public showToast(text: string, tone: 'gold' | 'eco' | 'power' | 'warn' = 'eco') {
    this.hud = {
      ...this.hud,
      toast: { id: this.toastSeq++, text, tone },
    };
    this.notify();
  }

  public beginLevelRun(levelId: LevelId, levelTitle: string, trashTotal: number) {
    this.collectedIdsInRun.clear();
    this.coinsConvertedInRun = 0;
    this.virtualControls = {
      left: false,
      right: false,
      up: false,
      down: false,
      jump: false,
      attack: false,
      interact: false,
      reverse: false,
      nitro: false,
    };
    this.hud = {
      ...createInitialHud(),
      levelId,
      levelTitle,
      stageTrashTotal: Math.max(1, trashTotal),
    };
    this.notify();
  }

  /**
   * Anti-duplication ScoreSystem + transparent WalletSystem conversion (100 pts = 10 moedas)
   */
  public addPoints(points: number): number {
    if (points <= 0) return 0;
    const nextTotalPoints = this.profile.totalPoints + points;
    const unconverted = nextTotalPoints - this.profile.convertedPoints;
    const blocks = Math.floor(unconverted / POINTS_PER_CONVERSION);
    let coinsEarned = 0;
    let nextConverted = this.profile.convertedPoints;

    if (blocks > 0) {
      coinsEarned = blocks * COINS_PER_CONVERSION;
      nextConverted += blocks * POINTS_PER_CONVERSION;
      this.coinsConvertedInRun += coinsEarned;
    }

    this.profile = {
      ...this.profile,
      totalPoints: nextTotalPoints,
      convertedPoints: nextConverted,
      coins: this.profile.coins + coinsEarned,
      highScore: Math.max(this.profile.highScore, nextTotalPoints),
    };

    this.hud = {
      ...this.hud,
      stageScore: this.hud.stageScore + points,
    };

    storageRepository.save(this.profile);
    audioSystem.playPoints();
    this.notify();
    return coinsEarned;
  }

  public collectTrash(uniqueId: string, kind: TrashKind): { points: number; coinsEarned: number } | null {
    if (this.collectedIdsInRun.has(uniqueId)) return null;
    this.collectedIdsInRun.add(uniqueId);

    const pts = TRASH_POINTS[kind].points;
    this.profile = {
      ...this.profile,
      trashTotals: {
        ...this.profile.trashTotals,
        [kind]: this.profile.trashTotals[kind] + 1,
      },
    };
    this.hud = {
      ...this.hud,
      stageTrashCollected: this.hud.stageTrashCollected + 1,
    };
    const coinsEarned = this.addPoints(pts);
    return { points: pts, coinsEarned };
  }

  public collectCoin(uniqueId: string, amount = 1): boolean {
    if (this.collectedIdsInRun.has(uniqueId)) return false;
    this.collectedIdsInRun.add(uniqueId);

    this.profile = {
      ...this.profile,
      coins: this.profile.coins + amount,
    };
    this.hud = {
      ...this.hud,
      stageCoinsFound: this.hud.stageCoinsFound + amount,
    };
    storageRepository.save(this.profile);
    this.notify();
    return true;
  }

  public rewardEnemyDefeat(scoreValue: number, coinDrop: number): number {
    this.profile = {
      ...this.profile,
      coins: this.profile.coins + coinDrop,
    };
    this.hud = {
      ...this.hud,
      enemiesDefeated: this.hud.enemiesDefeated + 1,
      stageCoinsFound: this.hud.stageCoinsFound + coinDrop,
    };
    return this.addPoints(scoreValue);
  }

  public buyPopsicle(id: PopsicleId): boolean {
    const def = POPSICLE_CATALOG.find((p) => p.id === id);
    if (!def || this.profile.coins < def.price) return false;

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    this.profile = {
      ...this.profile,
      coins: this.profile.coins - def.price,
      totalPopsiclesBought: this.profile.totalPopsiclesBought + 1,
      selectedPopsicle: id,
      inventory: {
        ...this.profile.inventory,
        [id]: (this.profile.inventory[id] || 0) + 1,
      },
      purchaseHistory: [
        {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          itemName: `${def.name} (${def.powerName})`,
          price: def.price,
          timestamp: timeStr,
        },
        ...this.profile.purchaseHistory,
      ].slice(0, 30),
    };
    storageRepository.save(this.profile);
    audioSystem.playPurchase();
    this.notify();
    return true;
  }

  public grantFreePopsicles(totalAmount: number): number {
    if (totalAmount <= 0) return 0;
    const nextInv = { ...this.profile.inventory };
    const perFlavor = Math.floor(totalAmount / POPSICLE_CATALOG.length);
    let remainder = totalAmount % POPSICLE_CATALOG.length;
    for (const def of POPSICLE_CATALOG) {
      const add = perFlavor + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      nextInv[def.id] = (nextInv[def.id] || 0) + add;
    }
    this.profile = {
      ...this.profile,
      inventory: nextInv,
    };
    storageRepository.save(this.profile);
    audioSystem.playPurchase();
    this.notify();
    return totalAmount;
  }

  public buyDoubleJump(): boolean {
    if (this.profile.doubleJumpUnlocked || this.profile.coins < DOUBLE_JUMP_PRICE) return false;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    this.profile = {
      ...this.profile,
      coins: this.profile.coins - DOUBLE_JUMP_PRICE,
      doubleJumpUnlocked: true,
      purchaseHistory: [
        {
          id: `${Date.now()}_dj`,
          itemName: 'Pulo Duplo (Upgrade Permanente)',
          price: DOUBLE_JUMP_PRICE,
          timestamp: timeStr,
        },
        ...this.profile.purchaseHistory,
      ].slice(0, 30),
    };
    storageRepository.save(this.profile);
    audioSystem.playPurchase();
    this.notify();
    return true;
  }

  public consumePopsicle(id: PopsicleId): boolean {
    const count = this.profile.inventory[id] || 0;
    if (count <= 0) return false;
    this.profile = {
      ...this.profile,
      selectedPopsicle: id,
      inventory: {
        ...this.profile.inventory,
        [id]: count - 1,
      },
    };
    storageRepository.save(this.profile);
    this.notify();
    return true;
  }

  public selectPopsicle(id: PopsicleId) {
    this.profile = { ...this.profile, selectedPopsicle: id };
    storageRepository.save(this.profile);
    this.notify();
  }

  public getTotalPopsiclesCount(): number {
    const inv = this.profile.inventory;
    return inv.green + inv.blue + inv.orange + inv.purple + inv.red;
  }

  public calculateMedal(trashCollected: number, trashTotal: number, damageTaken: number): MedalTier {
    const ratio = trashTotal > 0 ? trashCollected / trashTotal : 1;
    if (ratio >= 0.8 && damageTaken <= 1) return 'gold';
    if (ratio >= 0.55) return 'silver';
    return 'bronze';
  }

  public completeStage(levelId: LevelId, levelTitle: string): StageSummary {
    const { stageScore, stageTrashCollected, stageTrashTotal, stageCoinsFound, enemiesDefeated, damageTaken } =
      this.hud;

    const medal: MedalTier =
      levelId === 5 || levelId === 6 || levelId === 7
        ? 'gold'
        : this.calculateMedal(stageTrashCollected, stageTrashTotal, damageTaken);

    const prev = this.profile.levelRecords[levelId];
    const isNewBest = stageScore > prev.bestScore;
    const bestMedal = MEDAL_RANK[medal] > MEDAL_RANK[prev.medal] ? medal : prev.medal;
    const nextLevelId: LevelId | null = levelId < 9 ? ((levelId + 1) as LevelId) : null;
    const nextUnlocked =
      nextLevelId && nextLevelId > this.profile.unlockedLevel
        ? nextLevelId
        : this.profile.unlockedLevel;

    this.profile = {
      ...this.profile,
      unlockedLevel: nextUnlocked,
      levelRecords: {
        ...this.profile.levelRecords,
        [levelId]: {
          completed: true,
          bestScore: Math.max(prev.bestScore, stageScore),
          bestTrash: Math.max(prev.bestTrash, stageTrashCollected),
          totalTrashInLevel: stageTrashTotal,
          medal: bestMedal,
        },
      },
    };
    storageRepository.save(this.profile);
    this.notify();

    const summary: StageSummary = {
      levelId,
      levelTitle,
      stageScore,
      trashCollected: stageTrashCollected,
      trashTotal: stageTrashTotal,
      coinsEarnedFromPoints: this.coinsConvertedInRun,
      stageCoinsFound,
      enemiesDefeated,
      damageTaken,
      medal,
      isNewBest,
      nextLevelId,
    };

    return summary;
  }

  public updateAudio(patch: Partial<AudioSettings>) {
    this.profile = {
      ...this.profile,
      audio: { ...this.profile.audio, ...patch },
    };
    audioSystem.applySettings(this.profile.audio);
    storageRepository.save(this.profile);
    this.notify();
  }

  public resetProgress() {
    this.profile = storageRepository.reset();
    audioSystem.applySettings(this.profile.audio);
    this.notify();
  }
}

export const gameStore = new GameStore();
