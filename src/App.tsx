import React, { useEffect, useState } from 'react';
import {
  Award,
  Code2,
  Compass,
  Globe,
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

  const [showSplash, setShowSplash] = useState(true);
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
    if (!showSplash) return;
    const timer = window.setTimeout(() => setShowSplash(false), 2800);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  useEffect(() => {
    audioEngine.updateSettings(settings.audio);
    persistence.saveSettings(settings);
  }, [settings]);

  const toggleLanguage = () => {
    const nextCode = lang === 'ar' ? 'en' : 'ar';
    setSettings((prev) => ({ ...prev, language: { code: nextCode } }));
  };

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

  if (showSplash) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={() => setShowSplash(false)}
        className="fixed inset-0 z-50 bg-[#04070d] flex flex-col items-center justify-center overflow-hidden cursor-pointer select-none"
      >
        <img
          src="/assets/aistudio/file_00000000e6fc821097602fd10636fa4a_abbcdb4b.png"
          alt="SANTOS PFA"
          className="w-full h-full object-contain max-w-4xl px-6 animate-[pulse_2.6s_ease-in-out_infinite]"
        />
        <div className="absolute bottom-8 inset-x-6 flex flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/branding/egyptian_football_crest.png"
              alt="Egyptian Football"
              className="w-10 h-10 object-contain"
            />
            <div className="text-center">
              <p className="text-xs font-bold tracking-widest text-sky-400 uppercase">
                {copy.studioCredit}
              </p>
              <p className="text-sm font-display font-bold text-white">{copy.brand}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowSplash(false);
            }}
            className="px-4 py-1.5 rounded-lg bg-slate-900/85 border border-white/15 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {copy.skipIntro}
          </button>
        </div>
      </div>
    );
  }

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
      <header className="sticky top-0 z-30 bg-[#080b10]/95 border-b border-white/10 px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-6">
          <button
            onClick={() => setScreen('Menu')}
            className="flex items-center gap-3 text-start shrink-0"
          >
            <img
              src="/assets/branding/egyptian_football_crest.png"
              alt="Egyptian Football"
              className="w-10 h-10 object-contain shrink-0"
            />
            <div>
              <span className="block font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap leading-none">
                {copy.brand}
              </span>
              <span className="block text-[10px] font-semibold text-sky-400 mt-0.5">
                {copy.studioCredit}
              </span>
            </div>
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

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={toggleLanguage}
              title="العربية / English"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 hover:text-white hover:border-emerald-500/50 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </button>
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
          <div className="relative min-h-[calc(100vh-72px)]">
            {/* Viewport-locked User Egyptian Football Menu Background */}
            <div className="sticky top-[68px] h-[calc(100vh-68px)] -mb-[calc(100vh-68px)] overflow-hidden pointer-events-none select-none">
              <img
                src="/assets/aistudio/file_000000004c1881f48d44fdf37c5339f1_4e986e4b.png"
                alt="Egyptian Football Arena Backdrop"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/35 to-[#06090f]/75" />
            </div>

            {/* Central Menu Arena (keeps top-right logo, bottom-right ball, and left flag/pyramids framed) */}
            <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 md:pl-20 md:pr-44 lg:pl-24 lg:pr-52 py-5 space-y-4">
              {/* Primary Action & Studio Deck */}
              <section className="bg-[#080c13]/78 backdrop-blur-md border border-amber-400/30 rounded-2xl p-4 sm:p-5 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="max-w-xl">
                    <p className="text-xs font-bold text-amber-400 mb-1">
                      {copy.subtitle}
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight">
                      {copy.brand}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                      {copy.heroDesc}
                    </p>
                  </div>

                  <button
                    onClick={() => openMode('QuickMatch')}
                    className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/20 hover:from-amber-300 hover:to-amber-400 transition-all shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{copy.modes.QuickMatch}</span>
                  </button>
                </div>

                {/* Studio & Tools Action Row */}
                <div className="flex flex-wrap items-center gap-2.5 mt-4 pt-4 border-t border-white/10">
                  <button
                    onClick={() => setScreen('Stadiums')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-amber-500/25 text-white text-xs font-semibold hover:border-amber-400"
                  >
                    <Compass className="w-3.5 h-3.5 text-amber-400" />
                    <span>{copy.stadiumsBtn}</span>
                  </button>
                  <button
                    onClick={() => setScreen('KitStudio')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-amber-500/25 text-white text-xs font-semibold hover:border-amber-400"
                  >
                    <Shirt className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{copy.kitStudioBtn}</span>
                  </button>
                  <button
                    onClick={() => setScreen('TeamEditor')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-amber-500/25 text-white text-xs font-semibold hover:border-amber-400"
                  >
                    <Shield className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{copy.teamEditorBtn}</span>
                  </button>
                  <button
                    onClick={() => setScreen('UnityHub')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-sky-400/30 text-white text-xs font-semibold hover:border-sky-300"
                  >
                    <Code2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>{copy.unityApkBtn}</span>
                  </button>
                </div>

                {results.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                    <span className="text-amber-300 font-semibold">{copy.recentResultsTitle}:</span>
                    <div className="flex flex-wrap items-center gap-3">
                      {results.slice(0, 2).map((r) => (
                        <span key={r.id} className="bg-slate-950/75 border border-white/10 px-2.5 py-1 rounded-md">
                          {r.homeName} <strong className="text-white font-mono-tabular">{r.homeGoals} - {r.awayGoals}</strong> {r.awayName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* All 12 Game Modes Grid Overlaid on Dark Center */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white drop-shadow">
                      {copy.gameModesTitle}
                    </h2>
                    <p className="text-xs text-slate-300">{copy.gameModesSub}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {(
                    [
                      { id: 'QuickMatch', icon: Play },
                      { id: 'WorldCup', icon: Trophy },
                      { id: 'Career', icon: Award },
                      { id: 'PlayerCareer', icon: Users },
                      { id: 'Manager', icon: Shield },
                      { id: 'League', icon: Compass },
                      { id: 'Cup', icon: Trophy },
                      { id: 'PenaltyShootout', icon: Target },
                      { id: 'Training', icon: Target },
                      { id: 'SkillChallenges', icon: Award },
                      { id: 'LocalMultiplayer', icon: Wifi },
                      { id: 'CustomTournament', icon: Shield },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => openMode(item.id)}
                        className="text-start bg-[#090d15]/82 backdrop-blur-md border border-amber-500/20 hover:border-amber-400 hover:bg-[#101725]/95 rounded-xl p-3.5 sm:p-4 transition-all group shadow-lg"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Icon className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                          <span className="text-[11px] text-slate-400 group-hover:text-amber-300 font-semibold">
                            {copy.openBtn}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-white mb-1">{copy.modes[item.id]}</h3>
                        <p className="text-[11px] sm:text-xs text-slate-300/85 leading-snug line-clamp-2">
                          {copy.modeDescs[item.id]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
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
            lang={lang}
            onSelectStadium={(stadiumId, timeOfDay, weather) =>
              setMatchConfig((prev) => ({ ...prev, stadiumId, timeOfDay, weather }))
            }
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'KitStudio' && (
          <KitSkinStudio3D
            teams={teams}
            lang={lang}
            onSaveTeamKitAndPlayer={handleSaveKitAndPlayer}
            onBack={() => setScreen('Menu')}
          />
        )}

        {screen === 'TeamEditor' && (
          <TeamPlayerEditor
            teams={teams}
            lang={lang}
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
            lang={lang}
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

        {screen === 'UnityHub' && <UnityProjectHub lang={lang} onBack={() => setScreen('Menu')} />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 px-6 py-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>{copy.footerTag}</span>
          <div className="flex items-center gap-4">
            <button onClick={() => setScreen('Stadiums')} className="hover:text-slate-300">
              {copy.stadiumsBtn}
            </button>
            <button onClick={() => setScreen('TeamEditor')} className="hover:text-slate-300">
              {copy.footerDatabase}
            </button>
            <button onClick={() => setSettingsOpen(true)} className="hover:text-slate-300">
              {copy.navSettings}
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
