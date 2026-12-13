import React, { useEffect, useState } from 'react';
import {
  Award,
  Code2,
  Compass,
  Play,
  Settings,
  Shirt,
  Shield,
  Target,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import { STADIUMS } from './data/worldDatabase';
import { t } from './data/localization';
import {
  getDefaultMatchConfig,
  persistence,
  type SavedMatchResult,
} from './systems/localPersistence';
import { audioEngine } from './systems/audioEngine';
import type {
  CareerSave,
  ChallengeItem,
  FormationId,
  GameModeId,
  GameSettings,
  KitColors,
  KitSlot,
  MatchConfig,
  MatchEvent,
  MatchStats,
  PlayerData,
  TacticalStyle,
  TeamData,
} from './types/football';
import { MatchCanvas3D } from './engine/MatchCanvas3D';
import { PreMatchSetup } from './components/PreMatchSetup';
import { StadiumBrowser3D } from './components/StadiumBrowser3D';
import { KitSkinStudio3D } from './components/KitSkinStudio3D';
import { TeamPlayerEditor } from './components/TeamPlayerEditor';
import { CompetitionsHub } from './components/CompetitionsHub';
import { LocalMultiplayerHub } from './components/LocalMultiplayerHub';
import { SettingsModal } from './components/SettingsModal';
import { UnityProjectHub } from './components/UnityProjectHub';

type ActiveScreen =
  | 'Menu'
  | 'PreMatch'
  | 'Match3D'
  | 'Stadiums'
  | 'KitStudio'
  | 'TeamEditor'
  | 'Competitions'
  | 'Multiplayer'
  | 'UnityHub';

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => persistence.loadSettings());
  const [teams, setTeams] = useState<TeamData[]>(() => persistence.loadTeams());
  const [career, setCareer] = useState<CareerSave | null>(() => persistence.loadCareer());
  const [challenges] = useState<ChallengeItem[]>(() => persistence.loadChallenges());
  const [results, setResults] = useState<SavedMatchResult[]>(() => persistence.loadResults());
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(() => getDefaultMatchConfig());

  const [screen, setScreen] = useState<ActiveScreen>('Menu');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [compInitialMode, setCompInitialMode] = useState<GameModeId>('Career');
  const [careerMatchCallback, setCareerMatchCallback] = useState<
    ((hg: number, ag: number) => void) | null
  >(null);

  const lang = settings.language.code;
  const copy = t(lang);
  const isRtl = lang === 'ar';

  useEffect(() => {
    audioEngine.updateSettings(settings.audio);
    persistence.saveSettings(settings);
  }, [settings]);

  const handleSaveTeams = (next: TeamData[]) => {
    setTeams(next);
    persistence.saveTeams(next);
  };

  const handleSaveCareer = (next: CareerSave | null) => {
    setCareer(next);
    persistence.saveCareer(next);
  };

  const handleUpdateTeamTactics = (
    teamId: string,
    formation: FormationId,
    tactics: TacticalStyle
  ) => {
    const next = teams.map((tm) => (tm.id === teamId ? { ...tm, formation, tactics } : tm));
    handleSaveTeams(next);
  };

  const handleSaveKitAndPlayer = (
    teamId: string,
    kitSlot: KitSlot,
    kit: KitColors,
    player: PlayerData
  ) => {
    const next = teams.map((tm) => {
      if (tm.id !== teamId) return tm;
      return {
        ...tm,
        kits: { ...tm.kits, [kitSlot]: kit },
        players: tm.players.map((p) => (p.id === player.id ? player : p)),
      };
    });
    handleSaveTeams(next);
  };

  const openMode = (mode: GameModeId) => {
    if (settings.ui.menuSfx) audioEngine.playMenuClick();
    if (mode === 'LocalMultiplayer') {
      setScreen('Multiplayer');
      return;
    }
    if (
      mode === 'Career' ||
      mode === 'WorldCup' ||
      mode === 'League' ||
      mode === 'Manager' ||
      mode === 'PlayerCareer' ||
      mode === 'Cup' ||
      mode === 'CustomTournament' ||
      mode === 'SkillChallenges'
    ) {
      setCompInitialMode(mode);
      setScreen('Competitions');
      return;
    }
    setMatchConfig((prev) => ({ ...prev, mode, twoPlayerLocal: false }));
    setCareerMatchCallback(null);
    setScreen('PreMatch');
  };

  const launchDirectMatch = (
    homeId: string,
    awayId: string,
    mode: GameModeId,
    onFinished?: (hg: number, ag: number) => void
  ) => {
    setMatchConfig((prev) => ({
      ...prev,
      mode,
      homeTeamId: homeId,
      awayTeamId: awayId,
      twoPlayerLocal: false,
    }));
    setCareerMatchCallback(() => onFinished || null);
    setScreen('Match3D');
  };

  const homeTeam = teams.find((t) => t.id === matchConfig.homeTeamId) || teams[0];
  const awayTeam = teams.find((t) => t.id === matchConfig.awayTeamId) || teams[1] || teams[0];
  const activeStadium = STADIUMS.find((s) => s.id === matchConfig.stadiumId) || STADIUMS[0];

  const handleMatchFinished = (stats: MatchStats, _events: MatchEvent[]) => {
    const updated = persistence.appendResult({
      id: `res-${Date.now()}`,
      dateIso: new Date().toISOString().slice(0, 10),
      mode: matchConfig.mode,
      homeName: homeTeam.shortName,
      awayName: awayTeam.shortName,
      homeGoals: stats.homeGoals,
      awayGoals: stats.awayGoals,
      stadiumName: activeStadium.name,
    });
    setResults(updated);
    if (careerMatchCallback) {
      careerMatchCallback(stats.homeGoals, stats.awayGoals);
      setCareerMatchCallback(null);
    }
  };

  const themeAccent =
    settings.ui.theme === 'StadiumGold'
      ? 'text-amber-400'
      : settings.ui.theme === 'SlateCarbon'
      ? 'text-sky-400'
      : 'text-emerald-400';

  if (screen === 'Match3D') {
    return (
      <>
        <MatchCanvas3D
          config={matchConfig}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          stadium={activeStadium}
          settings={settings}
          onOpenSettings={() => setSettingsOpen(true)}
          onMatchFinished={handleMatchFinished}
          onExitMatch={() => setScreen('Menu')}
        />
        {settingsOpen && (
          <SettingsModal
            settings={settings}
            onUpdateSettings={setSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{ fontSize: `${settings.ui.uiScale * 100}%` }}
      className="min-h-screen bg-[#080b10] text-slate-100 flex flex-col"
    >
      {/* 3-Zone Broadcast Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#080b10]/95 border-b border-white/10 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <button
            onClick={() => setScreen('Menu')}
            className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {copy.brand}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              onClick={() => openMode('QuickMatch')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navQuickMatch}
            </button>
            <button
              onClick={() => setScreen('Competitions')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navCompetitions}
            </button>
            <button
              onClick={() => setScreen('KitStudio')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navCustomize}
            </button>
            <button
              onClick={() => setScreen('Multiplayer')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navMultiplayer}
            </button>
            <button
              onClick={() => setScreen('UnityHub')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {copy.navUnitySource}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setSettingsOpen(true)}
              aria-label={copy.navSettings}
              className="p-2 rounded-lg bg-slate-900 border border-white/10 text-slate-300 hover:text-white"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={() => openMode('QuickMatch')}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.playNow}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Router */}
      <main className="flex-1">
        {screen === 'Menu' && (
          <div className="max-w-7xl mx-auto px-6 py-8 space-y-10">
            {/* Hero Stadium Feature Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-white/10 min-h-[340px] bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950">
                <img
                  src="/src/assets/images/stadium_floodlight_hero_1797164873726.jpg"
                  alt="Floodlit Football Stadium Pitch"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080b10] via-[#080b10]/55 to-transparent" />
                <div className="relative z-10 h-full flex flex-col justify-end p-8">
                  <p className={`text-xs font-semibold mb-2 ${themeAccent}`}>
                    {copy.subtitle}
                  </p>
                  <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-white leading-none tracking-tight max-w-xl">
                    {copy.brand}
                  </h1>
                  <p className="text-sm text-slate-300 mt-3 max-w-lg">
                    Playable 3D football engine with articulated players, Magnus ball curve, trajectory-reading goalkeepers, full match rules, and downloadable Unity 6 LTS Android APK source.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-6">
                    <button
                      onClick={() => openMode('QuickMatch')}
                      className="flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{copy.modes.QuickMatch}</span>
                    </button>
                    <button
                      onClick={() => setScreen('Stadiums')}
                      className="flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-900/90 border border-white/15 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      <Compass className="w-4 h-4 text-emerald-400" />
                      <span>3D Stadiums</span>
                    </button>
                    <button
                      onClick={() => setScreen('UnityHub')}
                      className="flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-900/90 border border-white/15 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      <Code2 className="w-4 h-4 text-sky-400" />
                      <span>Unity 6 & APK</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Tactical Studio & Quick Launch Modes */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="relative rounded-2xl overflow-hidden border border-white/10 flex-1 min-h-[180px] bg-slate-900">
                  <img
                    src="/src/assets/images/tactical_locker_studio_1797164873217.jpg"
                    alt="Tactical Briefing Studio"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080b10] via-[#080b10]/60 to-transparent" />
                  <div className="relative z-10 h-full flex flex-col justify-end p-6">
                    <h2 className="font-display text-2xl font-bold text-white">
                      Customization & Squad Studio
                    </h2>
                    <p className="text-xs text-slate-300 mt-1 mb-4">
                      3D rotating kit & skin browser, custom club builder, and JSON dataset importer.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setScreen('KitStudio')}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-slate-950 font-bold text-xs hover:bg-slate-200"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>3D Kit & Skin Studio</span>
                      </button>
                      <button
                        onClick={() => setScreen('TeamEditor')}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-white/15 text-white font-medium text-xs hover:bg-slate-800"
                      >
                        <Shield className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Team & Player Editor</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Recent Offline Results */}
                <div className="bg-[#0e1420] border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-slate-300">Recent Match Results (Offline)</h3>
                    <span className="text-xs text-slate-500 font-mono-tabular">{results.length} saved</span>
                  </div>
                  {results.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Complete a match in 3D to record local scores and statistics here.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {results.slice(0, 3).map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0"
                        >
                          <span className="text-slate-300">
                            {r.homeName} <strong className="text-white font-mono-tabular">{r.homeGoals} - {r.awayGoals}</strong> {r.awayName}
                          </span>
                          <span className="text-slate-500">{r.stadiumName}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* All 12 Game Modes Grid */}
            <section>
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display text-3xl font-bold text-white">Game Modes</h2>
                  <p className="text-xs text-slate-400">
                    All modes function offline with local persistence
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(
                  [
                    { id: 'QuickMatch', icon: Play, desc: 'Configure teams, difficulty, weather & play immediately' },
                    { id: 'WorldCup', icon: Trophy, desc: 'International tournament with national squads' },
                    { id: 'Career', icon: Award, desc: 'Multi-season club management & matchdays' },
                    { id: 'PlayerCareer', icon: Users, desc: 'Create a pro player and lead the attack' },
                    { id: 'Manager', icon: Shield, desc: 'Control formations, tactics, training & budget' },
                    { id: 'League', icon: Compass, desc: 'Full domestic league season table' },
                    { id: 'Cup', icon: Trophy, desc: 'Knockout cup ties with extra time & penalties' },
                    { id: 'PenaltyShootout', icon: Target, desc: 'Dedicated spot-kick duel vs Goalkeeper AI' },
                    { id: 'Training', icon: Target, desc: 'Practice shooting, curve & free kicks' },
                    { id: 'SkillChallenges', icon: Award, desc: 'Daily offline, crossbar & long-shot challenges' },
                    { id: 'LocalMultiplayer', icon: Wifi, desc: 'Wi-Fi Direct, Hotspot, Bluetooth & 2P local' },
                    { id: 'CustomTournament', icon: Shield, desc: 'Custom competition rules and squad pools' },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => openMode(item.id)}
                      className="text-start bg-[#0e1420] border border-white/10 hover:border-emerald-500/60 rounded-xl p-5 transition-colors group"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <Icon className={`w-5 h-5 ${themeAccent}`} />
                        <span className="text-[11px] text-slate-500 group-hover:text-emerald-400">
                          Open
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white mb-1">{copy.modes[item.id]}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {screen === 'PreMatch' && (
          <PreMatchSetup
            config={matchConfig}
            teams={teams}
            stadiums={STADIUMS}
            settings={settings}
            onChangeConfig={setMatchConfig}
            onUpdateTeamTactics={handleUpdateTeamTactics}
            onStartMatch={() => setScreen('Match3D')}
            onOpenSettings={() => setSettingsOpen(true)}
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'Stadiums' && (
          <StadiumBrowser3D
            stadiums={STADIUMS}
            selectedStadiumId={matchConfig.stadiumId}
            onSelectStadium={(stadiumId, timeOfDay, weather) =>
              setMatchConfig((prev) => ({ ...prev, stadiumId, timeOfDay, weather }))
            }
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'KitStudio' && (
          <KitSkinStudio3D
            teams={teams}
            onSaveTeamKitAndPlayer={handleSaveKitAndPlayer}
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'TeamEditor' && (
          <TeamPlayerEditor
            teams={teams}
            onSaveTeams={handleSaveTeams}
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'Competitions' && (
          <CompetitionsHub
            initialMode={compInitialMode}
            teams={teams}
            career={career}
            challenges={challenges}
            onSaveCareer={handleSaveCareer}
            onLaunchMatch={launchDirectMatch}
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'Multiplayer' && (
          <LocalMultiplayerHub
            settings={settings}
            onStartLocalTwoPlayerMatch={() => {
              setMatchConfig((prev) => ({
                ...prev,
                mode: 'LocalMultiplayer',
                twoPlayerLocal: true,
              }));
              setScreen('Match3D');
            }}
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'UnityHub' && <UnityProjectHub onBack={() => setScreen('Menu')} />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 px-6 py-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>WORLD FOOTBALL 3D · Offline Football Simulation & Unity 6 Android Source</span>
          <div className="flex items-center gap-4">
            <button onClick={() => setScreen('Stadiums')} className="hover:text-slate-300">
              Stadiums
            </button>
            <button onClick={() => setScreen('TeamEditor')} className="hover:text-slate-300">
              Database & Backup
            </button>
            <button onClick={() => setSettingsOpen(true)} className="hover:text-slate-300">
              Settings
            </button>
          </div>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
