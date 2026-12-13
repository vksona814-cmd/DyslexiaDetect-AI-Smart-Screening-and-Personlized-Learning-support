import { motion } from 'motion/react';
import { ArrowLeft, Award, Check, ShoppingBag } from 'lucide-react';
import { ALL_BADGES, ASSET_PATHS, REWARD_SHOP_ITEMS } from '../../data/sampleData';
import { ChildProfile } from '../../types/app';
import { GameCoinToken, GameMedalBadge } from '../../components/GameIcons';
import { MascotAvatar } from '../../components/MascotAvatar';
import { MascotImage } from '../../components/MascotImage';
import { playStarCollect } from '../../utils/soundEffects';

interface RewardsShopPageProps {
  child: ChildProfile;
  onBack: () => void;
  onBuyOrEquip: (itemId: string, cost: number) => void;
}

export function RewardsShopPage({ child, onBack, onBuyOrEquip }: RewardsShopPageProps) {
  const equippedItem = REWARD_SHOP_ITEMS.find((i) => i.id === child.equippedAccessory);

  const handleAction = (itemId: string, cost: number) => {
    playStarCollect();
    onBuyOrEquip(itemId, cost);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#FDE68A] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Adventure Map</span>
        </button>

        <div className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFF7ED] to-[#FFEDD5] border-2 border-white border-b-4 border-b-[#EA580C] self-start sm:self-auto shadow-xs">
          <GameCoinToken className="w-6 h-6" />
          <span className="font-display font-bold text-xl text-[#1E293B] tabular-nums">
            {child.coins} Coins Available
          </span>
        </div>
      </div>

      {/* Treasure Chest & Mascot Dressing Room */}
      <section className="game-card rounded-[2.5rem] bg-gradient-to-r from-[#FEF3C7] via-[#FFF9ED] to-[#EDE9FE] border-3 border-white p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 flex flex-col sm:flex-row items-center gap-6">
          <MascotAvatar
            mascot={child.mascot}
            size="lg"
            accessoryEmoji={equippedItem?.emoji ?? null}
          />
          <div className="space-y-1.5 text-center sm:text-left">
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#1E293B]">
              Treasure Trove &amp; Sticker Album
            </h1>
            <p className="text-[#475569] text-base">
              Spend your quest gold coins to dress up your animal buddy and show off your earned
              medallions!
            </p>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-3xl overflow-hidden border-4 border-white shadow-md aspect-[4/3] bg-[#FEF3C7]">
            <MascotImage
              src={ASSET_PATHS.treasureChest}
              alt="Smiling treasure chest overflowing with gold star coins and gems"
              fallbackTitle="Explorer Treasure Chest"
            />
          </div>
        </div>
      </section>

      {/* Shop Items */}
      <section className="space-y-5">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="w-6 h-6 text-[#4F46E5]" />
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            Explorer Gear &amp; Stickers
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {REWARD_SHOP_ITEMS.map((item) => {
            const isOwned = child.ownedShopItems.includes(item.id);
            const isEquipped = child.equippedAccessory === item.id;
            const canAfford = child.coins >= item.cost;

            return (
              <motion.div
                key={item.id}
                whileHover={{ y: -4 }}
                className={`game-card rounded-[2rem] border-3 border-white border-b-[6px] border-b-[#CBD5E1] p-6 flex flex-col justify-between gap-5 ${item.pastelBg}`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center text-4xl shadow-sm shrink-0">
                    {item.emoji}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-xl text-[#1E293B]">{item.name}</h3>
                    <p className="text-sm text-[#334155] mt-1">{item.description}</p>
                  </div>
                </div>

                {isOwned ? (
                  <button
                    type="button"
                    onClick={() => handleAction(item.id, item.cost)}
                    className={`btn-tactile w-full py-3.5 rounded-2xl font-display font-bold text-sm flex items-center justify-center gap-2 border-b-4 cursor-pointer ${
                      isEquipped
                        ? 'bg-gradient-to-b from-[#10B981] to-[#059669] text-white border-[#065F46]'
                        : 'bg-white text-[#1E293B] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>{isEquipped ? 'Equipped on Buddy' : 'Equip Item'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleAction(item.id, item.cost)}
                    className="btn-tactile w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#6366F1] to-[#4F46E5] disabled:opacity-45 text-white font-display font-bold text-sm border-b-4 border-[#312E81] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <GameCoinToken className="w-5 h-5" />
                    <span>Unlock for {item.cost} Coins</span>
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Full Medallion Badge Collection */}
      <section className="space-y-5">
        <div className="flex items-center gap-2.5">
          <Award className="w-6 h-6 text-[#D97706]" />
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E293B]">
            Achievement Medallions
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {ALL_BADGES.map((badge) => {
            const unlocked = child.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`game-card rounded-3xl p-5 border-2 flex items-center gap-4 ${
                  unlocked
                    ? `${badge.pastelBg} border-white`
                    : 'bg-white/75 border-[#E2E8F0] opacity-70'
                }`}
              >
                <GameMedalBadge iconName={badge.iconName} unlocked={unlocked} />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg text-[#1E293B]">{badge.title}</h3>
                  </div>
                  <p className="text-xs font-bold text-[#6D28D9]">
                    {unlocked ? 'Earned!' : 'Locked'}
                  </p>
                  <p className="text-sm text-[#475569] mt-0.5">{badge.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
