import React from 'react';
import { ArrowLeft, Play, Settings2, Shield, Sparkles } from 'lucide-react';
import type {
  DifficultyLevel,
  FormationId,
  GameSettings,
  KitSlot,
  MatchConfig,
  StadiumData,
  TacticalStyle,
  TeamData,
  TimeOfDay,
  WeatherType,
} from '../types/football';
import { t } from '../data/localization';

interface PreMatchSetupProps {
  config: MatchConfig;
  teams: TeamData[];
  stadiums: StadiumData[];
  settings: GameSettings;
  onChangeConfig: (next: MatchConfig) => void;
  onUpdateTeamTactics: (teamId: string, formation: FormationId, tactics: TacticalStyle) => void;
  onStartMatch: () => void;
  onOpenSettings: () => void;
  onBack: () => void;
}

const DIFFICULTIES: Array<{ id: DifficultyLevel; ar: string; summaryEn: string; summaryAr: string }> = [
  { id: 'Beginner', ar: 'مبتدئ', summaryEn: 'Relaxed pressing, slower AI reaction, forgiving shooting variance', summaryAr: 'ضغط هادئ، رد فعل أبطأ، وتسديد أسهل' },
  { id: 'Amateur', ar: 'هاوٍ', summaryEn: 'Light defensive marking and standard goalkeeper anticipation', summaryAr: 'رقابة دفاعية خفيفة وتمركز حارس قياسي' },
  { id: 'SemiPro', ar: 'نصف محترف', summaryEn: 'Balanced passing accuracy and moderate midfield pressing', summaryAr: 'دقة تمرير متوازنة وضغط متوسط في الوسط' },
  { id: 'Professional', ar: 'محترف', summaryEn: 'Tactical compactness, accurate through balls, alert goalkeeper', summaryAr: 'تنظيم تكتيكي محكم وتمريرات بينية دقيقة وحارس يقظ' },
  { id: 'WorldClass', ar: 'عالمي', summaryEn: 'High pressing discipline, tight passing lanes, sharp GK reflexes', summaryAr: 'ضغط عالٍ منظم وإغلاق مساحات التمرير وردود فعل سريعة' },
  { id: 'Legendary', ar: 'أسطوري', summaryEn: 'Near-instant decision making, clinical finishing, elite GK reading', summaryAr: 'قرارات شبه فورية وإنهاء حاسم وقراءة نخبوية من الحارس' },
];

const HALF_DURATIONS = [2, 3, 4, 5, 6, 8, 10, 15];
const FORMATIONS: FormationId[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '3-4-3', '4-1-4-1', '5-3-2'];
const TACTICS: TacticalStyle[] = [
  'Possession',
  'Counterattack',
  'HighPress',
  'LowBlock',
  'WideAttack',
  'Direct',
  'Defensive',
];
const KIT_SLOTS: KitSlot[] = ['home', 'away', 'third', 'training'];

export const PreMatchSetup: React.FC<PreMatchSetupProps> = ({
  config,
  teams,
  stadiums,
  settings,
  onChangeConfig,
  onUpdateTeamTactics,
  onStartMatch,
  onOpenSettings,
  onBack,
}) => {
  const lang = settings.language.code;
  const isRtl = lang === 'ar';
  const copy = t(lang);
  const homeTeam = teams.find((tm) => tm.id === config.homeTeamId) || teams[0];
  const awayTeam = teams.find((tm) => tm.id === config.awayTeamId) || teams[1] || teams[0];
  const selectedDiff = DIFFICULTIES.find((d) => d.id === config.difficulty) || DIFFICULTIES[3];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 mb-8">
        <div>
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{copy.preMatch.back}</span>
          </button>
          <h1 className="font-display text-4xl font-bold text-white tracking-tight">
            {copy.preMatch.title}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {copy.modes[config.mode]} · {homeTeam.name} vs {awayTeam.name}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 border border-white/10 text-sm text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Settings2 className="w-4 h-4 text-emerald-400" />
            <span>{copy.navSettings}</span>
          </button>
          <button
            onClick={onStartMatch}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{copy.preMatch.startMatch}</span>
          </button>
        </div>
      </div>

      {/* Home vs Away Team & Kit Selection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {(
          [
            { side: 'home', label: copy.preMatch.homeSide, team: homeTeam, teamIdKey: 'homeTeamId', kitKey: 'homeKitSlot' },
            { side: 'away', label: copy.preMatch.awaySide, team: awayTeam, teamIdKey: 'awayTeamId', kitKey: 'awayKitSlot' },
          ] as const
        ).map((item) => {
          const kitSlot = config[item.kitKey];
          const kit = item.team.kits[kitSlot];
          return (
            <div key={item.side} className="bg-[#0e1420] border border-white/10 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-emerald-400">{item.label}</span>
                <span className="font-mono-tabular text-xs text-slate-400">
                  OVR {item.team.overall} · {item.team.country}
                </span>
              </div>

              <div className="flex items-center gap-4 mb-5">
                <div
                  className="w-12 h-12 rounded-lg border border-white/15 flex items-center justify-center shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${kit.primary} 55%, ${kit.secondary} 55%)`,
                  }}
                >
                  <Shield className="w-5 h-5 text-white drop-shadow" />
                </div>
                <select
                  value={item.team.id}
                  onChange={(e) =>
                    onChangeConfig({ ...config, [item.teamIdKey]: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2.5 text-sm font-medium text-white focus:outline-none focus:border-emerald-500"
                >
                  {teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name} ({tm.overall} OVR · {tm.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Kit Slot & Tactical Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">{copy.preMatch.kitSlot}</label>
                  <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-white/10">
                    {KIT_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, [item.kitKey]: slot })}
                        className={`flex-1 py-1 text-[11px] font-medium rounded capitalize ${
                          kitSlot === slot
                            ? 'bg-emerald-500 text-slate-950 font-semibold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">{copy.preMatch.formation}</label>
                  <select
                    value={item.team.formation}
                    onChange={(e) =>
                      onUpdateTeamTactics(item.team.id, e.target.value as FormationId, item.team.tactics)
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white"
                  >
                    {FORMATIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">{copy.preMatch.tacticalStyle}</label>
                  <select
                    value={item.team.tactics}
                    onChange={(e) =>
                      onUpdateTeamTactics(item.team.id, item.team.formation, e.target.value as TacticalStyle)
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white"
                  >
                    {TACTICS.map((tc) => (
                      <option key={tc} value={tc}>
                        {tc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Match Difficulty, Duration, Venue, Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Difficulty & Duration */}
        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">{copy.preMatch.difficulty}</h3>
            <div className="grid grid-cols-2 gap-2">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, difficulty: d.id })}
                  className={`px-3 py-2 rounded-lg text-xs font-medium text-start border transition-colors ${
                    config.difficulty === d.id
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {isRtl ? d.ar : d.id}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-2.5 leading-relaxed">
              {isRtl ? selectedDiff.summaryAr : selectedDiff.summaryEn}
            </p>
          </div>

          <div className="border-t border-white/10 pt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-white">{copy.preMatch.halfDuration}</h3>
              <span className="font-mono-tabular text-xs text-emerald-400">
                {config.halfDurationMinutes} {copy.preMatch.minPerHalf}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {HALF_DURATIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, halfDurationMinutes: mins })}
                  className={`px-2.5 py-1.5 rounded text-xs font-mono-tabular ${
                    config.halfDurationMinutes === mins
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-950 text-slate-300 border border-white/10'
                  }`}
                >
                  {mins}{isRtl ? 'د' : 'm'}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between text-xs text-slate-400">
              <span>{copy.preMatch.customDuration}</span>
              <input
                type="number"
                min={1}
                max={45}
                value={config.halfDurationMinutes}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    halfDurationMinutes: Math.max(1, Math.min(45, Number(e.target.value) || 3)),
                  })
                }
                className="w-16 bg-slate-950 border border-white/10 rounded px-2 py-1 text-white font-mono-tabular text-end"
              />
            </label>
          </div>
        </div>

        {/* Stadium, Time of Day, Weather */}
        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-white mb-2">{copy.preMatch.stadium}</h3>
            <select
              value={config.stadiumId}
              onChange={(e) => onChangeConfig({ ...config, stadiumId: e.target.value })}
              className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white"
            >
              {stadiums.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.country} · {s.capacity.toLocaleString()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-2">{copy.preMatch.timeOfDay}</h3>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['Day', isRtl ? 'نهار' : 'Day'],
                ['Dusk', isRtl ? 'غروب' : 'Dusk'],
                ['Night', isRtl ? 'ليل' : 'Night'],
              ] as Array<[TimeOfDay, string]>).map(([tod, label]) => (
                <button
                  key={tod}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, timeOfDay: tod })}
                  className={`py-2 rounded-lg text-xs font-medium border ${
                    config.timeOfDay === tod
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-white/10 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-2">{copy.preMatch.weather}</h3>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['Clear', isRtl ? 'صافي' : 'Clear'],
                ['Overcast', isRtl ? 'غائم' : 'Overcast'],
                ['Rain', isRtl ? 'ممطر' : 'Rain'],
                ['Fog', isRtl ? 'ضباب' : 'Fog'],
              ] as Array<[WeatherType, string]>).map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, weather: w })}
                  className={`py-2 rounded-lg text-xs font-medium border ${
                    config.weather === w
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-white/10 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rules & Match Atmosphere */}
        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white">{copy.preMatch.rules}</h3>
          {(
            [
              ['extraTime', copy.preMatch.extraTime],
              ['penalties', copy.preMatch.penalties],
              ['injuries', copy.preMatch.injuries],
              ['fouls', copy.preMatch.fouls],
              ['offside', copy.preMatch.offside],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between py-1.5 border-b border-white/5 cursor-pointer"
            >
              <span className="text-sm text-slate-300">{label}</span>
              <input
                type="checkbox"
                checked={Boolean(config[key])}
                onChange={(e) => onChangeConfig({ ...config, [key]: e.target.checked })}
                className="w-4 h-4 accent-emerald-500"
              />
            </label>
          ))}

          <div className="pt-2">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
              <span>{copy.preMatch.crowdIntensity}</span>
              <span className="font-mono-tabular text-emerald-400">{config.crowdIntensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={config.crowdIntensity}
              onChange={(e) => onChangeConfig({ ...config, crowdIntensity: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>

          <div className="pt-2 flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{copy.preMatch.weatherNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
