import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Coins,
  Flame,
  Lock,
  ShoppingBag,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { LanguageCode, TeamData } from '../types/football';
import { xpNeededForLevel, type UserEconomy } from '../systems/localPersistence';
import { audioEngine } from '../systems/audioEngine';

interface StoreHubProps {
  economy: UserEconomy;
  teams: TeamData[];
  selectedClubId: string;
  lang: LanguageCode;
  onUpdateEconomy: (next: UserEconomy) => void;
  onUpdateTeams: (next: TeamData[]) => void;
  onBack: () => void;
}

interface StoreItem {
  id: string;
  price: number;
  minLevel: number;
  consumable?: boolean;
  category: 'boots' | 'ball' | 'boost';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  ballStyle?: UserEconomy['equippedBallStyle'];
  bootStyle?: UserEconomy['equippedBootStyle'];
}

const STORE_ITEMS: StoreItem[] = [
  {
    id: 'xp-boost-2x',
    price: 400,
    minLevel: 1,
    consumable: true,
    category: 'boost',
    titleAr: 'مضاعف الخبرة ×2 للمباراة القادمة',
    titleEn: '2x XP Match Booster',
    descAr: 'يضاعف نقاط المستوى (XP) المكتسبة في مباراتك القادمة للوصول للمستوى التالي أسرع.',
    descEn: 'Doubles XP earned in your next match so you level up and earn coin bonuses faster.',
  },
  {
    id: 'ball-emerald',
    price: 500,
    minLevel: 1,
    category: 'ball',
    ballStyle: 'emerald',
    titleAr: 'كرة النخبة الزمردية',
    titleEn: 'Emerald Pro Match Ball',
    descAr: 'كرة بطولات احترافية بتصميم زمردي واضح على العشب.',
    descEn: 'Tournament-grade emerald match ball styling.',
  },
  {
    id: 'ball-gold',
    price: 650,
    minLevel: 1,
    category: 'ball',
    ballStyle: 'gold',
    titleAr: 'الكرة الذهبية الفرعونية',
    titleEn: 'Pharaoh Golden Match Ball',
    descAr: 'كرة نهائيات ذهبية فاخرة لخوض البطولات الكبرى.',
    descEn: 'Championship gold match ball edition.',
  },
  {
    id: 'boots-gold-speed',
    price: 900,
    minLevel: 1,
    category: 'boots',
    bootStyle: 'gold',
    titleAr: 'حذاء السرعة الذهبي (+3 سرعة ومراوغة)',
    titleEn: 'Golden Speed Boots (+3 Pace & Dribbling)',
    descAr: 'يرفع سرعة ومراوغة مهاجمي وأجنحة ناديك بمقدار +3 بشكل دائم.',
    descEn: 'Permanently boosts Pace and Dribbling by +3 for your selected club attackers.',
  },
  {
    id: 'boots-neon-precision',
    price: 1100,
    minLevel: 2,
    category: 'boots',
    bootStyle: 'neon',
    titleAr: 'حذاء الدقة النيوني (+3 تسديد وتمرير)',
    titleEn: 'Neon Precision Boots (+3 Shoot & Pass)',
    descAr: 'يرفع التسديد والتمرير لجميع لاعبي الوسط والهجوم في ناديك +3 بشكل دائم.',
    descEn: 'Permanently boosts Shooting and Passing by +3 for midfielders and forwards.',
  },
  {
    id: 'club-training-camp',
    price: 1500,
    minLevel: 2,
    consumable: true,
    category: 'boost',
    titleAr: 'معسكر تدريب الفريق (+2 كل القدرات)',
    titleEn: 'Club Training Camp (+2 All Attributes)',
    descAr: 'تدريب شامل يرفع التقييم العام (+2) لجميع لاعبي النادي المختار.',
    descEn: 'Full squad camp raising every player attribute by +2 in your selected club.',
  },
];

export const StoreHub: React.FC<StoreHubProps> = ({
  economy,
  teams,
  selectedClubId,
  lang,
  onUpdateEconomy,
  onUpdateTeams,
  onBack,
}) => {
  const isRtl = lang === 'ar';
  const [clubId, setClubId] = useState(selectedClubId || teams[0]?.id);
  const [notice, setNotice] = useState<string | null>(null);

  const club = teams.find((t) => t.id === clubId) || teams[0];
  const nextLevelXp = xpNeededForLevel(economy.level);
  const xpPct = Math.min(100, Math.round((economy.xp / nextLevelXp) * 100));

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 2600);
  };

  const handleBuyOrEquip = (item: StoreItem) => {
    const owned = !item.consumable && economy.unlockedItemIds.includes(item.id);
    if (owned) {
      const next: UserEconomy = {
        ...economy,
        equippedBallStyle: item.ballStyle ?? economy.equippedBallStyle,
        equippedBootStyle: item.bootStyle ?? economy.equippedBootStyle,
      };
      onUpdateEconomy(next);
      audioEngine.playMenuClick();
      showNotice(isRtl ? 'تم التجهيز بنجاح' : 'Equipped successfully');
      return;
    }

    if (economy.level < item.minLevel) {
      showNotice(
        isRtl
          ? `يتطلب الوصول إلى المستوى ${item.minLevel}`
          : `Requires Level ${item.minLevel}`
      );
      return;
    }

    if (economy.coins < item.price) {
      showNotice(isRtl ? 'رصيد العملات غير كافٍ — العب مباريات لكسب المزيد!' : 'Not enough coins — play matches to earn more!');
      return;
    }

    if (item.id === 'xp-boost-2x' && economy.xpBoostActive) {
      showNotice(isRtl ? 'مضاعف الخبرة مفعّل بالفعل لمباراتك القادمة' : '2x XP Booster is already active for your next match');
      return;
    }

    audioEngine.playMenuClick();

    // Apply club attribute upgrades when applicable
    if (item.id === 'boots-gold-speed' || item.id === 'boots-neon-precision' || item.id === 'club-training-camp') {
      const updatedTeams = teams.map((tm) => {
        if (tm.id !== club.id) return tm;
        return {
          ...tm,
          overall: Math.min(99, tm.overall + 1),
          players: tm.players.map((p) => {
            if (item.id === 'boots-gold-speed' && ['ST', 'LW', 'RW', 'CAM'].includes(p.position)) {
              return {
                ...p,
                bootColor: '#f59e0b',
                attributes: {
                  ...p.attributes,
                  pace: Math.min(99, p.attributes.pace + 3),
                  dribbling: Math.min(99, p.attributes.dribbling + 3),
                },
              };
            }
            if (item.id === 'boots-neon-precision' && p.position !== 'GK') {
              return {
                ...p,
                bootColor: '#22d3ee',
                attributes: {
                  ...p.attributes,
                  shooting: Math.min(99, p.attributes.shooting + 3),
                  passing: Math.min(99, p.attributes.passing + 3),
                },
              };
            }
            if (item.id === 'club-training-camp') {
              return {
                ...p,
                attributes: {
                  ...p.attributes,
                  pace: Math.min(99, p.attributes.pace + 2),
                  shooting: Math.min(99, p.attributes.shooting + 2),
                  passing: Math.min(99, p.attributes.passing + 2),
                  dribbling: Math.min(99, p.attributes.dribbling + 2),
                  defending: Math.min(99, p.attributes.defending + 2),
                  physical: Math.min(99, p.attributes.physical + 2),
                  goalkeeping: Math.min(99, p.attributes.goalkeeping + 2),
                },
              };
            }
            return p;
          }),
        };
      });
      onUpdateTeams(updatedTeams);
    }

    const nextEconomy: UserEconomy = {
      ...economy,
      coins: economy.coins - item.price,
      unlockedItemIds: item.consumable
        ? economy.unlockedItemIds
        : [...economy.unlockedItemIds, item.id],
      equippedBallStyle: item.ballStyle ?? economy.equippedBallStyle,
      equippedBootStyle: item.bootStyle ?? economy.equippedBootStyle,
      xpBoostActive: item.id === 'xp-boost-2x' ? true : economy.xpBoostActive,
    };
    onUpdateEconomy(nextEconomy);
    showNotice(isRtl ? `تم شراء: ${item.titleAr}` : `Purchased: ${item.titleEn}`);
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-slate-200 hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isRtl ? 'رجوع' : 'Back'}</span>
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-6 h-6 text-amber-400" />
              <span>{isRtl ? 'متجر النادي والمعدات' : 'Club Store & Upgrades'}</span>
            </h1>
            <p className="text-xs text-slate-400">
              {isRtl
                ? 'استخدم العملات التي تكسبها من المباريات لترقية ناديك وفتح الكرات والأحذية.'
                : 'Spend match coins to upgrade your club attributes, unlock match balls, and equip boosters.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-tabular font-bold text-amber-300 text-sm">
              {economy.coins.toLocaleString()}
            </span>
          </div>
          <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <Award className="w-3.5 h-3.5" />
              <span>{isRtl ? `المستوى ${economy.level}` : `Level ${economy.level}`}</span>
            </div>
            <div className="w-24 h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Target Club & Level Progression Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0e131d] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">{isRtl ? 'النادي المستفيد من الترقيات:' : 'Target Club for Upgrades:'}</p>
            <p className="text-sm font-bold text-white mt-0.5">{club?.name}</p>
          </div>
          <select
            value={clubId}
            onChange={(e) => setClubId(e.target.value)}
            className="bg-slate-950 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
          >
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-[#0e131d] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-4 text-xs">
          <div>
            <p className="text-slate-400">{isRtl ? 'إحصائيات مسيرتك' : 'Your Progress'}</p>
            <p className="text-white font-semibold mt-0.5">
              {isRtl
                ? `المباريات: ${economy.matchesPlayed} · الانتصارات: ${economy.matchesWon} · الأهداف: ${economy.goalsScored}`
                : `Matches: ${economy.matchesPlayed} · Wins: ${economy.matchesWon} · Goals: ${economy.goalsScored}`}
            </p>
          </div>
          <div className="text-end shrink-0">
            <span className="text-emerald-400 font-mono-tabular font-bold">
              {economy.xp} / {nextLevelXp} XP
            </span>
            <p className="text-[11px] text-slate-400">
              {isRtl ? '+300 عملة عند كل مستوى' : '+300 Coins per Level Up'}
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
          {notice}
        </div>
      )}

      {/* Store Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {STORE_ITEMS.map((item) => {
          const owned = !item.consumable && economy.unlockedItemIds.includes(item.id);
          const equipped =
            (item.ballStyle && economy.equippedBallStyle === item.ballStyle && owned) ||
            (item.bootStyle && economy.equippedBootStyle === item.bootStyle && owned) ||
            (item.id === 'xp-boost-2x' && economy.xpBoostActive);
          const locked = economy.level < item.minLevel;

          return (
            <div
              key={item.id}
              className="bg-[#0e131d] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-amber-400/40 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="p-2 rounded-lg bg-amber-500/10 border border-amber-400/25 text-amber-400">
                    {item.category === 'boost' ? (
                      <Zap className="w-4 h-4" />
                    ) : item.category === 'boots' ? (
                      <Flame className="w-4 h-4" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {isRtl ? `المستوى المطلوب: ${item.minLevel}` : `Min Lv. ${item.minLevel}`}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white mb-1">
                  {isRtl ? item.titleAr : item.titleEn}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {isRtl ? item.descAr : item.descEn}
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10">
                <div className="flex items-center gap-1.5 font-mono-tabular font-bold text-amber-300 text-sm">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>{item.price.toLocaleString()}</span>
                </div>
                <button
                  onClick={() => handleBuyOrEquip(item)}
                  disabled={locked && !owned}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                    equipped
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : owned
                      ? 'bg-slate-800 text-white hover:bg-slate-700'
                      : locked
                      ? 'bg-slate-900 text-slate-500 cursor-not-allowed'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {locked && !owned ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>{isRtl ? `مستوى ${item.minLevel}` : `Lv. ${item.minLevel}`}</span>
                    </>
                  ) : equipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>{isRtl ? 'مُجهّز' : 'Equipped'}</span>
                    </>
                  ) : owned ? (
                    <span>{isRtl ? 'تجهيز' : 'Equip'}</span>
                  ) : (
                    <span>{isRtl ? 'شراء الآن' : 'Buy Now'}</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
