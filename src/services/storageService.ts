import { LevelId, SaveProfile } from '../types/game';

/**
 * Interface de repositório preparada para futura integração com Supabase.
 * Basta implementar SupabaseStorageRepository sem alterar cenas ou componentes.
 */
export interface StorageRepository {
  load(): SaveProfile;
  save(profile: SaveProfile): void;
  reset(): SaveProfile;
}

const STORAGE_KEY = 'davi_e_os_caranguejos_2d_v1';

export function createDefaultProfile(): SaveProfile {
  const emptyRecord = {
    completed: false,
    bestScore: 0,
    bestTrash: 0,
    totalTrashInLevel: 0,
    medal: 'none' as const,
  };

  return {
    version: 1,
    unlockedLevel: 1,
    totalPoints: 0,
    convertedPoints: 0,
    coins: 15, // Moedas iniciais de boas-vindas para experimentar a loja na Fase 1
    highScore: 0,
    trashTotals: {
      bottle: 0,
      cap: 0,
      straw: 0,
    },
    totalPopsiclesBought: 0,
    doubleJumpUnlocked: false,
    inventory: {
      green: 1,
      blue: 1,
      orange: 1,
      purple: 0,
      red: 0,
    },
    selectedPopsicle: 'orange',
    purchaseHistory: [],
    levelRecords: {
      1: { ...emptyRecord },
      2: { ...emptyRecord },
      3: { ...emptyRecord },
      4: { ...emptyRecord },
      5: { ...emptyRecord },
      6: { ...emptyRecord },
      7: { ...emptyRecord },
      8: { ...emptyRecord },
      9: { ...emptyRecord },
    },
    audio: {
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.42,
      sfxVolume: 0.78,
    },
  };
}

class LocalStorageRepository implements StorageRepository {
  public load(): SaveProfile {
    const fallback = createDefaultProfile();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SaveProfile>;

      const levelRecords = { ...fallback.levelRecords };
      ([1, 2, 3, 4, 5, 6, 7, 8, 9] as LevelId[]).forEach((id) => {
        if (parsed.levelRecords && parsed.levelRecords[id]) {
          levelRecords[id] = {
            ...fallback.levelRecords[id],
            ...parsed.levelRecords[id],
          };
        }
      });

      let unlocked: LevelId =
        typeof parsed.unlockedLevel === 'number' &&
        parsed.unlockedLevel >= 1 &&
        parsed.unlockedLevel <= 9
          ? (parsed.unlockedLevel as LevelId)
          : 1;
      // Saves antigos/progresso real: concluir uma fase desbloqueia a seguinte,
      // mesmo se unlockedLevel ficou para trás. Nunca rebaixa o progresso.
      ([1, 2, 3, 4, 5, 6, 7, 8, 9] as LevelId[]).forEach((id) => {
        if (levelRecords[id]?.completed) {
          const next = Math.min(9, id + 1) as LevelId;
          if (next > unlocked) unlocked = next;
        }
      });

      return {
        ...fallback,
        ...parsed,
        unlockedLevel: unlocked,
        trashTotals: {
          ...fallback.trashTotals,
          ...(parsed.trashTotals || {}),
        },
        inventory: {
          ...fallback.inventory,
          ...(parsed.inventory || {}),
        },
        audio: {
          ...fallback.audio,
          ...(parsed.audio || {}),
        },
        purchaseHistory: Array.isArray(parsed.purchaseHistory)
          ? parsed.purchaseHistory.slice(0, 40)
          : [],
        levelRecords,
      };
    } catch {
      return fallback;
    }
  }

  public save(profile: SaveProfile): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignora erro de cota em abas privadas/sandbox
    }
  }

  public reset(): SaveProfile {
    const fresh = createDefaultProfile();
    this.save(fresh);
    return fresh;
  }
}

export const storageRepository: StorageRepository = new LocalStorageRepository();
