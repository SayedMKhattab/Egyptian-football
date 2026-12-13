import React, { useState } from 'react';
import { ArrowLeft, Award, Calendar, Play, RefreshCw, Target, Trophy } from 'lucide-react';
import type {
  CareerSave,
  CareerStanding,
  ChallengeItem,
  GameModeId,
  LanguageCode,
  TeamData,
} from '../types/football';

interface CompetitionsHubProps {
  initialMode: GameModeId;
  teams: TeamData[];
  career: CareerSave | null;
  challenges: ChallengeItem[];
  lang?: LanguageCode;
  onSaveCareer: (career: CareerSave | null) => void;
  onLaunchMatch: (homeId: string, awayId: string, mode: GameModeId, onFinished?: (hg: number, ag: number) => void) => void;
  onBack: () => void;
}

function buildRoundRobinFixtures(teamIds: string[]) {
  const fixtures: CareerSave['fixtures'] = [];
  let md = 1;
  for (let i = 0; i < teamIds.length; i++) {
    for (let j = i + 1; j < teamIds.length; j++) {
      fixtures.push({
        id: `fx-${md}-${i}-${j}`,
        matchday: md,
        homeTeamId: teamIds[i],
        awayTeamId: teamIds[j],
        played: false,
      });
      md = (md % Math.max(1, teamIds.length - 1)) + 1;
    }
  }
  return fixtures.sort((a, b) => a.matchday - b.matchday);
}

function computeStandings(teamIds: string[], fixtures: CareerSave['fixtures']): CareerStanding[] {
  const map = new Map<string, CareerStanding>();
  teamIds.forEach((id) =>
    map.set(id, { teamId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 })
  );
  fixtures.forEach((f) => {
    if (!f.played || f.homeGoals === undefined || f.awayGoals === undefined) return;
    const h = map.get(f.homeTeamId);
    const a = map.get(f.awayTeamId);
    if (!h || !a) return;
    h.played += 1;
    a.played += 1;
    h.gf += f.homeGoals;
    h.ga += f.awayGoals;
    a.gf += f.awayGoals;
    a.ga += f.homeGoals;
    if (f.homeGoals > f.awayGoals) {
      h.won += 1;
      h.points += 3;
      a.lost += 1;
    } else if (f.homeGoals < f.awayGoals) {
      a.won += 1;
      a.points += 3;
      h.lost += 1;
    } else {
      h.drawn += 1;
      a.drawn += 1;
      h.points += 1;
      a.points += 1;
    }
  });
  return Array.from(map.values()).sort(
    (a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf
  );
}

export const CompetitionsHub: React.FC<CompetitionsHubProps> = ({
  initialMode,
  teams,
  career,
  challenges,
  lang = 'en',
  onSaveCareer,
  onLaunchMatch,
  onBack,
}) => {
  const isRtl = lang === 'ar';
  const [tab, setTab] = useState<'career' | 'challenges'>(
    initialMode === 'SkillChallenges' ? 'challenges' : 'career'
  );
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0].id);
  const [compMode, setCompMode] = useState<'Career' | 'League' | 'WorldCup' | 'PlayerCareer' | 'Manager'>(
    initialMode === 'WorldCup' || initialMode === 'League' || initialMode === 'PlayerCareer' || initialMode === 'Manager'
      ? initialMode
      : 'Career'
  );
  const [playerCareerName, setPlayerCareerName] = useState('A. Striker');

  const startNewCompetition = () => {
    const pool =
      compMode === 'WorldCup'
        ? teams.filter((t) => t.category === 'National').slice(0, 8)
        : teams.slice(0, 8);
    const ids = pool.some((t) => t.id === selectedTeamId)
      ? pool.map((t) => t.id)
      : [selectedTeamId, ...pool.slice(0, 7).map((t) => t.id)];
    const fixtures = buildRoundRobinFixtures(ids);
    const standings = computeStandings(ids, fixtures);
    onSaveCareer({
      mode: compMode,
      season: 1,
      teamId: selectedTeamId,
      playerName: compMode === 'PlayerCareer' ? playerCareerName : undefined,
      budgetMillions: 85,
      trainingFocus: 'Attack',
      fixtures,
      standings,
      currentMatchday: 1,
      trophies: 0,
    });
  };

  const simulateNextMatchday = () => {
    if (!career) return;
    const nextUnplayed = career.fixtures.find((f) => !f.played);
    if (!nextUnplayed) return;
    const md = nextUnplayed.matchday;
    const updatedFixtures = career.fixtures.map((f) => {
      if (f.matchday !== md || f.played) return f;
      const hOvr = teams.find((t) => t.id === f.homeTeamId)?.overall || 80;
      const aOvr = teams.find((t) => t.id === f.awayTeamId)?.overall || 80;
      const diff = (hOvr - aOvr) * 0.04;
      const hg = Math.max(0, Math.round(Math.random() * 2.4 + Math.max(0, diff)));
      const ag = Math.max(0, Math.round(Math.random() * 2.1 + Math.max(0, -diff)));
      return { ...f, played: true, homeGoals: hg, awayGoals: ag };
    });
    const teamIds = career.standings.map((s) => s.teamId);
    const standings = computeStandings(teamIds, updatedFixtures);
    onSaveCareer({
      ...career,
      fixtures: updatedFixtures,
      standings,
      currentMatchday: md + 1,
    });
  };

  const nextUserFixture = career?.fixtures.find(
    (f) => !f.played && (f.homeTeamId === career.teamId || f.awayTeamId === career.teamId)
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 mb-6">
        <div>
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isRtl ? 'رجوع' : 'Back'}</span>
          </button>
          <h1 className="font-display text-4xl font-bold text-white">
            {isRtl ? 'البطولات والمسيرة والتحديات' : 'Competitions, Career & Challenges'}
          </h1>
          <p className="text-sm text-slate-400">
            {isRtl
              ? 'مسيرة النادي، كأس العالم، الدوري، وضع المدير الفني والتحديات بدون إنترنت'
              : 'Offline Career, World Cup, Domestic League, Manager Tactics & Daily Football Challenges'}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab('career')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
              tab === 'career'
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#0e1420] text-slate-300 border-white/10'
            }`}
          >
            {isRtl ? 'المسيرة والبطولات' : 'Career & Tournaments'}
          </button>
          <button
            onClick={() => setTab('challenges')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
              tab === 'challenges'
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#0e1420] text-slate-300 border-white/10'
            }`}
          >
            {isRtl ? 'تحديات المهارة اليومية' : 'Skill & Daily Challenges'}
          </button>
        </div>
      </div>

      {tab === 'career' && (
        <>
          {!career ? (
            <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6 max-w-2xl space-y-5">
              <h2 className="text-xl font-bold text-white">Start New Offline Competition</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    ['Career', 'Club Career'],
                    ['WorldCup', 'World Cup'],
                    ['League', 'League Season'],
                    ['Manager', 'Manager Mode'],
                    ['PlayerCareer', 'Player Career'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    onClick={() => setCompMode(m)}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold border ${
                      compMode === m
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Select Your Team</label>
                <select
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white"
                >
                  {teams
                    .filter((tm) => (compMode === 'WorldCup' ? tm.category === 'National' : true))
                    .map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name} ({tm.overall} OVR)
                      </option>
                    ))}
                </select>
              </div>

              {compMode === 'PlayerCareer' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Created Pro Player Name</label>
                  <input
                    value={playerCareerName}
                    onChange={(e) => setPlayerCareerName(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              )}

              <button
                onClick={startNewCompetition}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
              >
                <Trophy className="w-4 h-4" />
                <span>Create Competition & Fixtures</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Career Hub Controls */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-emerald-400">
                        {career.mode} · Season {career.season}
                      </span>
                      <h2 className="text-xl font-bold text-white mt-0.5">
                        {teams.find((t) => t.id === career.teamId)?.name}
                      </h2>
                      {career.playerName && (
                        <p className="text-xs text-slate-400">Pro Star: {career.playerName}</p>
                      )}
                    </div>
                    <button
                      onClick={() => onSaveCareer(null)}
                      className="flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>New</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-950 border border-white/10 rounded-lg p-3">
                      <span className="text-slate-400 block">Transfer Budget</span>
                      <span className="font-mono-tabular text-base font-bold text-white">
                        €{career.budgetMillions}M
                      </span>
                    </div>
                    <div className="bg-slate-950 border border-white/10 rounded-lg p-3">
                      <span className="text-slate-400 block">Training Focus</span>
                      <select
                        value={career.trainingFocus}
                        onChange={(e) =>
                          onSaveCareer({
                            ...career,
                            trainingFocus: e.target.value as CareerSave['trainingFocus'],
                          })
                        }
                        className="mt-0.5 bg-transparent text-emerald-400 font-semibold focus:outline-none"
                      >
                        <option value="Attack">Attack Drills</option>
                        <option value="Midfield">Possession Passing</option>
                        <option value="Defense">Defensive Shape</option>
                        <option value="Fitness">Match Fitness</option>
                      </select>
                    </div>
                  </div>

                  {nextUserFixture ? (
                    <div className="border-t border-white/10 pt-4 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                          Next Fixture · Matchday {nextUserFixture.matchday}
                        </span>
                      </div>
                      <div className="bg-slate-950 border border-white/10 rounded-lg p-3 text-sm font-semibold text-white text-center">
                        {teams.find((t) => t.id === nextUserFixture.homeTeamId)?.name} vs{' '}
                        {teams.find((t) => t.id === nextUserFixture.awayTeamId)?.name}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            onLaunchMatch(
                              nextUserFixture.homeTeamId,
                              nextUserFixture.awayTeamId,
                              career.mode,
                              (hg, ag) => {
                                const updatedFixtures = career.fixtures.map((f) =>
                                  f.id === nextUserFixture.id
                                    ? { ...f, played: true, homeGoals: hg, awayGoals: ag }
                                    : f
                                );
                                const teamIds = career.standings.map((s) => s.teamId);
                                onSaveCareer({
                                  ...career,
                                  fixtures: updatedFixtures,
                                  standings: computeStandings(teamIds, updatedFixtures),
                                });
                              }
                            )
                          }
                          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play Match in 3D</span>
                        </button>
                        <button
                          onClick={simulateNextMatchday}
                          className="px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-medium hover:bg-slate-700"
                        >
                          Sim Matchday
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-white/10 pt-4 text-center space-y-3">
                      <Award className="w-8 h-8 text-amber-400 mx-auto" />
                      <p className="text-sm font-bold text-white">Season Complete!</p>
                      <button
                        onClick={startNewCompetition}
                        className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                      >
                        Start Next Season
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Standings Table */}
              <div className="lg:col-span-7 bg-[#0e1420] border border-white/10 rounded-xl p-6 overflow-x-auto">
                <h3 className="text-sm font-bold text-white mb-4">Competition Standings</h3>
                <table className="w-full text-xs text-start tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-2 text-start">#</th>
                      <th className="py-2 text-start">Club / Team</th>
                      <th className="py-2 text-end">P</th>
                      <th className="py-2 text-end">W</th>
                      <th className="py-2 text-end">D</th>
                      <th className="py-2 text-end">L</th>
                      <th className="py-2 text-end">GD</th>
                      <th className="py-2 text-end">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {career.standings.map((row, idx) => {
                      const tm = teams.find((t) => t.id === row.teamId);
                      const isMine = row.teamId === career.teamId;
                      return (
                        <tr
                          key={row.teamId}
                          className={`border-b border-white/5 ${
                            isMine ? 'bg-emerald-500/10 text-emerald-300 font-semibold' : 'text-slate-200'
                          }`}
                        >
                          <td className="py-2.5">{idx + 1}</td>
                          <td className="py-2.5">{tm?.name || row.teamId}</td>
                          <td className="py-2.5 text-end">{row.played}</td>
                          <td className="py-2.5 text-end">{row.won}</td>
                          <td className="py-2.5 text-end">{row.drawn}</td>
                          <td className="py-2.5 text-end">{row.lost}</td>
                          <td className="py-2.5 text-end">{row.gf - row.ga}</td>
                          <td className="py-2.5 text-end font-bold">{row.points}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'challenges' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {challenges.map((ch) => (
            <div key={ch.id} className="bg-[#0e1420] border border-white/10 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-emerald-400 font-semibold">
                    {ch.daily ? 'Daily Offline Challenge' : ch.category}
                  </span>
                  <span className="font-mono-tabular text-slate-400">
                    Target: {ch.targetScore}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white mb-1.5">{ch.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">{ch.description}</p>
              </div>
              <button
                onClick={() =>
                  onLaunchMatch(
                    teams[0].id,
                    teams[1].id,
                    ch.category === 'Penalty' ? 'PenaltyShootout' : 'Training'
                  )
                }
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-white text-xs font-semibold transition-colors"
              >
                <Target className="w-4 h-4" />
                <span>Launch Challenge in 3D</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
