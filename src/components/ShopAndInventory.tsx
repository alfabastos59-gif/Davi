import React, { useState } from 'react';
import { Check, Feather, History, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  ASSETS,
  COINS_PER_CONVERSION,
  DOUBLE_JUMP_PRICE,
  POINTS_PER_CONVERSION,
  POPSICLE_CATALOG,
  PopsicleId,
  SaveProfile,
} from '../types/game';
import { audioSystem } from '../game/systems/audioSystem';
import { ArtPortrait, CoinSvg, PopsicleSvg } from './Icons';

/* ===========================
   TELA 6 — LOJA DE PICOLÉS
   =========================== */
interface IceCreamShopModalProps {
  profile: SaveProfile;
  onBuyPopsicle: (id: PopsicleId) => boolean;
  onBuyDoubleJump: () => boolean;
  onClose: () => void;
}

export const IceCreamShopModal: React.FC<IceCreamShopModalProps> = ({
  profile,
  onBuyPopsicle,
  onBuyDoubleJump,
  onClose,
}) => {
  const [tab, setTab] = useState<'shop' | 'history'>('shop');
  const [feedback, setFeedback] = useState<string | null>(null);

  const unconverted = profile.totalPoints - profile.convertedPoints;
  const pctToNextCoin = Math.max(0, Math.min(100, (unconverted / POINTS_PER_CONVERSION) * 100));

  const handleBuy = (id: PopsicleId, name: string) => {
    const ok = onBuyPopsicle(id);
    if (ok) {
      setFeedback(`${name} adicionado à mochila!`);
    } else {
      setFeedback('Moedas insuficientes! Recicle mais resíduos nas fases.');
    }
  };

  const handleBuyDoubleJump = () => {
    const ok = onBuyDoubleJump();
    if (ok) {
      setFeedback('Pulo Duplo desbloqueado para todas as fases!');
    } else {
      setFeedback('Moedas insuficientes para o Pulo Duplo.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#041830]/82">
      <div className="ocean-panel w-full max-w-4xl max-h-[92vh] rounded-3xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="wood-panel border-x-0 border-t-0 rounded-t-[20px] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ArtPortrait
              src={ASSETS.vendorSheet}
              alt="Vendedor de Picolés"
              className="w-12 h-12 rounded-xl border-2 border-amber-200 shrink-0"
              imgClassName="w-full h-full object-cover object-[64%_18%] scale-[1.85]"
              fallbackText="Loja"
            />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-amber-100 title-stroke truncate">
                Loja de Picolés Mágicos
              </h2>
              <p className="text-xs text-amber-100/90 truncate">
                “Picolé geladinho! Troque suas moedas de reciclagem por poderes!”
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="bg-[#4A260C] rounded-xl px-3 py-1.5 flex items-center gap-1.5 text-amber-300 font-display font-bold text-base tabular-nums">
              <CoinSvg className="w-5 h-5" />
              <span>{profile.coins}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onClose();
              }}
              aria-label="Fechar loja"
              className="btn-cartoon w-11 h-11 rounded-xl bg-[#4A260C] text-amber-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sub-bar: Wallet Conversion Progress & Tabs */}
        <div className="px-4 sm:px-6 py-3 bg-[#092748] border-b border-sky-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('shop')}
              className={`min-h-[40px] px-4 rounded-xl font-display font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'shop'
                  ? 'bg-amber-400 text-[#3F1D09]'
                  : 'bg-[#0E3663] text-sky-100 hover:bg-[#13467D]'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Comprar</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`min-h-[40px] px-4 rounded-xl font-display font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                tab === 'history'
                  ? 'bg-amber-400 text-[#3F1D09]'
                  : 'bg-[#0E3663] text-sky-100 hover:bg-[#13467D]'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Histórico ({profile.purchaseHistory.length})</span>
            </button>
          </div>

          <div className="flex flex-col sm:items-end gap-1 min-w-[210px]">
            <span className="text-xs text-emerald-200 font-semibold tabular-nums">
              Reciclagem: {unconverted}/{POINTS_PER_CONVERSION} pts para +{COINS_PER_CONVERSION} moedas
            </span>
            <div className="w-full sm:w-52 h-2 rounded-full bg-[#05162B] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300"
                style={{ width: `${pctToNextCoin}%` }}
              />
            </div>
          </div>
        </div>

        {feedback && (
          <div className="px-4 sm:px-6 py-2 bg-emerald-700/90 text-white text-xs sm:text-sm font-display font-semibold text-center">
            {feedback}
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {tab === 'shop' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {POPSICLE_CATALOG.map((pop) => {
                const owned = profile.inventory[pop.id] || 0;
                const canAfford = profile.coins >= pop.price;
                return (
                  <div
                    key={pop.id}
                    className="rounded-2xl bg-[#0C2F57] border-2 border-sky-400/40 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-12 h-12 rounded-xl bg-[#08203E] border border-white/15 flex items-center justify-center shrink-0">
                          <PopsicleSvg color={pop.color} className="w-9 h-9" />
                        </div>
                        <span className="text-xs font-display font-bold text-sky-200 tabular-nums">
                          Tecla {pop.hotkey} · Na mochila: {owned}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-display font-bold text-lg text-white leading-tight">
                          {pop.name}
                        </h3>
                        <p className="text-xs font-semibold text-amber-300">
                          {pop.powerName} · {pop.badgeText}
                        </p>
                      </div>
                      <p className="text-xs text-sky-100/90 leading-relaxed">{pop.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuy(pop.id, pop.name)}
                      className={`btn-cartoon w-full min-h-[44px] rounded-xl font-display font-bold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
                        canAfford
                          ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-[#78350F] text-[#3F1D09] cursor-pointer'
                          : 'bg-slate-700 border-2 border-slate-600 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <CoinSvg className="w-4 h-4" />
                      <span>Comprar · {pop.price}</span>
                    </button>
                  </div>
                );
              })}

              {/* Permanent Upgrade: Double Jump */}
              <div className="rounded-2xl bg-gradient-to-b from-[#163C6A] to-[#0B284D] border-2 border-amber-300/75 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-12 h-12 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
                      <Feather className="w-7 h-7 text-amber-300" />
                    </div>
                    <span className="text-xs font-display font-bold text-amber-200">
                      Upgrade Permanente
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-white leading-tight">
                      Pulo Duplo
                    </h3>
                    <p className="text-xs font-semibold text-emerald-300">
                      Habilidade especial do Davi
                    </p>
                  </div>
                  <p className="text-xs text-sky-100/90 leading-relaxed">
                    Permite dar um segundo pulo no ar para alcançar plataformas altas e passagens secretas!
                  </p>
                </div>

                {profile.doubleJumpUnlocked ? (
                  <div className="w-full min-h-[44px] rounded-xl bg-emerald-600/35 border-2 border-emerald-400 text-emerald-200 font-display font-bold text-sm flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" />
                    <span>Desbloqueado</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={profile.coins < DOUBLE_JUMP_PRICE}
                    onClick={handleBuyDoubleJump}
                    className={`btn-cartoon w-full min-h-[44px] rounded-xl font-display font-bold text-sm flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
                      profile.coins >= DOUBLE_JUMP_PRICE
                        ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-2 border-[#064E3B] text-white cursor-pointer'
                        : 'bg-slate-700 border-2 border-slate-600 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <CoinSvg className="w-4 h-4" />
                    <span>Desbloquear · {DOUBLE_JUMP_PRICE}</span>
                  </button>
                )}
              </div>
            </div>
          ) : profile.purchaseHistory.length === 0 ? (
            <div className="py-12 text-center text-sky-200 font-display text-lg">
              Você ainda não comprou picolés. Recicle resíduos e aproveite a loja!
            </div>
          ) : (
            <div className="space-y-2">
              {profile.purchaseHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#0C2F57] border border-sky-400/30 px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-display font-bold text-white truncate">{item.itemName}</p>
                    <p className="text-xs text-sky-200/80 tabular-nums">Horário: {item.timestamp}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-display font-bold text-amber-300 shrink-0 tabular-nums">
                    <CoinSvg className="w-4 h-4" />-{item.price}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ===========================
   TELA 7 — INVENTÁRIO / MOCHILA
   =========================== */
interface InventoryModalProps {
  profile: SaveProfile;
  inGameplay: boolean;
  onUseNow: (id: PopsicleId) => void;
  onEquip: (id: PopsicleId) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  profile,
  inGameplay,
  onUseNow,
  onEquip,
  onOpenShop,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#041830]/82">
      <div className="ocean-panel w-full max-w-3xl max-h-[90vh] rounded-3xl flex flex-col overflow-hidden">
        <div className="wood-panel border-x-0 border-t-0 rounded-t-[20px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <h2 className="font-display font-bold text-2xl text-amber-100 title-stroke">
            Mochila de Picolés
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onOpenShop();
              }}
              className="btn-cartoon min-h-[42px] px-3.5 rounded-xl bg-amber-400 border-2 border-[#4A260C] text-[#3F1D09] font-display font-bold text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Ir à Loja</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioSystem.playClick();
                onClose();
              }}
              aria-label="Fechar mochila"
              className="btn-cartoon w-11 h-11 rounded-xl bg-[#4A260C] text-amber-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {POPSICLE_CATALOG.map((pop) => {
              const qty = profile.inventory[pop.id] || 0;
              const equipped = profile.selectedPopsicle === pop.id;
              return (
                <div
                  key={pop.id}
                  className={`rounded-2xl border-2 p-3.5 flex items-center gap-3 ${
                    equipped ? 'bg-[#123D6E] border-amber-300' : 'bg-[#0C2F57] border-sky-400/35'
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl bg-[#08203E] border border-white/15 flex items-center justify-center shrink-0">
                    <PopsicleSvg color={pop.color} className="w-9 h-9" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-base text-white truncate">
                      {pop.name}
                    </p>
                    <p className="text-xs text-amber-300 font-semibold tabular-nums">
                      {pop.powerName} · Qtd: {qty}
                    </p>
                    <p className="text-[11px] text-sky-200/85 line-clamp-2 mt-0.5">
                      {pop.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={qty <= 0}
                    onClick={() => {
                      audioSystem.playClick();
                      if (inGameplay) {
                        onUseNow(pop.id);
                      } else {
                        onEquip(pop.id);
                      }
                    }}
                    className={`btn-cartoon min-h-[42px] px-3 rounded-xl font-display font-bold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      qty > 0
                        ? inGameplay
                          ? 'bg-emerald-500 border-2 border-emerald-900 text-white cursor-pointer'
                          : equipped
                            ? 'bg-amber-400 border-2 border-[#78350F] text-[#3F1D09] cursor-pointer'
                            : 'bg-sky-500 border-2 border-sky-900 text-white cursor-pointer'
                        : 'bg-slate-700 border-2 border-slate-600 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{inGameplay ? 'Usar' : equipped ? 'Equipado' : 'Equipar'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#08203E] border border-sky-400/30 px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm text-sky-100">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Feather className="w-4 h-4 text-amber-300" />
              Pulo Duplo Permanente
            </span>
            <span className={profile.doubleJumpUnlocked ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
              {profile.doubleJumpUnlocked ? 'Ativo' : 'Disponível na Loja'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
