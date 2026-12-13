import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Coins,
  Search,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type { LanguageCode, PlayerData, PlayerPosition, TeamData } from '../types/football';
import type { UserEconomy } from '../systems/localPersistence';
import { audioEngine } from '../systems/audioEngine';

interface TransferMarketHubProps {
  economy: UserEconomy;
  teams: TeamData[];
  selectedClubId: string;
  lang: LanguageCode;
  onUpdateEconomy: (next: UserEconomy) => void;
  onUpdateTeams: (next: TeamData[]) => void;
  onBack: () => void;
}

type PosGroup = 'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD';

function getPositionGroup(pos: PlayerPosition): Exclude<PosGroup, 'ALL'> {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB'].includes(pos)) return 'DEF';
  if (['CDM', 'CM', 'CAM'].includes(pos)) return 'MID';
  return 'FWD';
}

function getPlayerOverall(p: PlayerData): number {
  const a = p.attributes;
  if (p.position === 'GK') {
    return Math.round((a.goalkeeping * 3 + a.physical + a.passing) / 5);
  }
  return Math.round((a.pace + a.shooting + a.passing + a.dribbling + a.defending + a.physical) / 6);
}

function getPlayerMarketPrice(p: PlayerData): number {
  const ovr = getPlayerOverall(p);
  const base = Math.max(250, (ovr - 62) * 140);
  return Math.round(base / 50) * 50;
}

export const TransferMarketHub: React.FC<TransferMarketHubProps> = ({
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
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<PosGroup>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  const myClub = teams.find((t) => t.id === clubId) || teams[0];

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 2600);
  };

  const marketListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{ player: PlayerData; club: TeamData; price: number }> = [];
    teams.forEach((tm) => {
      if (tm.id === myClub.id) return;
      tm.players.forEach((p) => {
        if (posFilter !== 'ALL' && getPositionGroup(p.position) !== posFilter) return;
        if (q && !p.name.toLowerCase().includes(q) && !tm.name.toLowerCase().includes(q)) return;
        list.push({ player: p, club: tm, price: getPlayerMarketPrice(p) });
      });
    });
    return list.sort((a, b) => getPlayerOverall(b.player) - getPlayerOverall(a.player)).slice(0, 60);
  }, [teams, myClub.id, search, posFilter]);

  const handleSignPlayer = (player: PlayerData, sellerClub: TeamData, price: number) => {
    if (economy.coins < price) {
      showNotice(
        isRtl
          ? 'رصيد العملات لا يكفي للتعاقد مع هذا اللاعب!'
          : 'Not enough coins to sign this player!'
      );
      return;
    }
    if (sellerClub.players.length <= 11) {
      showNotice(
        isRtl
          ? `لا يمكن شراء لاعب من ${sellerClub.shortName} لأن قائمته تحتوي على 11 لاعباً فقط.`
          : `${sellerClub.shortName} has minimum 11 players and cannot sell right now.`
      );
      return;
    }

    audioEngine.playMenuClick();
    const updatedTeams = teams.map((tm) => {
      if (tm.id === sellerClub.id) {
        return {
          ...tm,
          players: tm.players.filter((p) => p.id !== player.id),
        };
      }
      if (tm.id === myClub.id) {
        return {
          ...tm,
          players: [...tm.players, player],
        };
      }
      return tm;
    });

    onUpdateTeams(updatedTeams);
    onUpdateEconomy({ ...economy, coins: economy.coins - price });
    showNotice(
      isRtl
        ? `تم التعاقد مع ${player.name} بنجاح إلى ${myClub.name}!`
        : `Signed ${player.name} to ${myClub.name}!`
    );
  };

  const handleSellPlayer = (player: PlayerData) => {
    if (myClub.players.length <= 11) {
      showNotice(
        isRtl
          ? 'يجب الاحتفاظ بـ 11 لاعباً على الأقل في تشكيلتك.'
          : 'You must keep at least 11 players in your squad.'
      );
      return;
    }

    const buyerClub = teams.find((t) => t.id !== myClub.id) || teams[1];
    const sellValue = Math.round((getPlayerMarketPrice(player) * 0.75) / 50) * 50;

    audioEngine.playMenuClick();
    const updatedTeams = teams.map((tm) => {
      if (tm.id === myClub.id) {
        return { ...tm, players: tm.players.filter((p) => p.id !== player.id) };
      }
      if (buyerClub && tm.id === buyerClub.id) {
        return { ...tm, players: [...tm.players, player] };
      }
      return tm;
    });

    onUpdateTeams(updatedTeams);
    onUpdateEconomy({ ...economy, coins: economy.coins + sellValue });
    showNotice(
      isRtl
        ? `تم بيع ${player.name} مقابل +${sellValue.toLocaleString()} عملة!`
        : `Sold ${player.name} for +${sellValue.toLocaleString()} coins!`
    );
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="max-w-6xl mx-auto p-6 space-y-5">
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
              <ArrowLeftRight className="w-6 h-6 text-emerald-400" />
              <span>{isRtl ? 'سوق الانتقالات' : 'Transfer Market'}</span>
            </h1>
            <p className="text-xs text-slate-400">
              {isRtl
                ? 'تعاقد مع نجوم جدد لتدعيم تشكيلتك أو بع لاعبين لزيادة عملاتك.'
                : 'Sign new stars for your club or sell squad players to earn coins.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={clubId}
            onChange={(e) => setClubId(e.target.value)}
            className="bg-slate-900 border border-white/15 rounded-lg px-3 py-2 text-xs text-white font-semibold"
          >
            {teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name} ({tm.players.length})
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-tabular font-bold text-amber-300 text-sm">
              {economy.coins.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs + Search/Position Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('buy')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'buy'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isRtl ? 'شراء لاعبين' : 'Buy Players'}</span>
          </button>
          <button
            onClick={() => setTab('sell')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === 'sell'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
            }`}
          >
            <UserMinus className="w-3.5 h-3.5" />
            <span>
              {isRtl
                ? `قائمة ${myClub.shortName} (${myClub.players.length})`
                : `${myClub.shortName} Squad (${myClub.players.length})`}
            </span>
          </button>
        </div>

        {tab === 'buy' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isRtl ? 'ابحث عن لاعب أو نادي...' : 'Search player or club...'}
                className="bg-slate-900 border border-white/15 rounded-lg ps-8 pe-3 py-1.5 text-xs text-white w-48"
              />
            </div>
            {(['ALL', 'FWD', 'MID', 'DEF', 'GK'] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setPosFilter(pos)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  posFilter === pos
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-slate-900 text-slate-400 border border-white/10'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        )}
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
          {notice}
        </div>
      )}

      {tab === 'buy' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {marketListings.map(({ player, club, price }) => (
            <div
              key={`${club.id}-${player.id}`}
              className="bg-[#0e131d] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-amber-300">
                      {player.position}
                    </span>
                    <span className="text-[11px] text-slate-400">{club.name}</span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1">{player.name}</h3>
                  <p className="text-[11px] text-slate-400">{player.nationality}</p>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-center">
                  <span className="block text-[10px] text-emerald-300">OVR</span>
                  <span className="font-mono-tabular text-base font-extrabold text-white">
                    {getPlayerOverall(player)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1 text-center text-[11px] bg-slate-950/60 rounded-lg py-1.5">
                <div>
                  <span className="block text-slate-500">PAC</span>
                  <strong className="text-slate-200">{player.attributes.pace}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">SHO</span>
                  <strong className="text-slate-200">{player.attributes.shooting}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">PAS</span>
                  <strong className="text-slate-200">{player.attributes.passing}</strong>
                </div>
                <div>
                  <span className="block text-slate-500">DRI</span>
                  <strong className="text-slate-200">{player.attributes.dribbling}</strong>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className="flex items-center gap-1 font-mono-tabular font-bold text-amber-300 text-xs">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  {price.toLocaleString()}
                </span>
                <button
                  onClick={() => handleSignPlayer(player, club, price)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
                >
                  {isRtl ? 'تعاقد الآن' : 'Sign Player'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {myClub.players.map((player) => {
            const sellVal = Math.round((getPlayerMarketPrice(player) * 0.75) / 50) * 50;
            return (
              <div
                key={player.id}
                className="bg-[#0e131d] border border-white/10 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-emerald-300">
                      {player.position}
                    </span>
                    <span className="text-xs font-mono-tabular text-slate-400">
                      OVR {getPlayerOverall(player)}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1">{player.name}</h3>
                </div>
                <button
                  onClick={() => handleSellPlayer(player)}
                  className="px-3 py-1.5 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-xs hover:bg-amber-400 hover:text-slate-950 transition-colors shrink-0"
                >
                  {isRtl ? `بيع (+${sellVal})` : `Sell (+${sellVal})`}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
