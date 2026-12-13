import React, { useState } from 'react';
import { ArrowLeft, Download, Plus, Save, Upload } from 'lucide-react';
import { LEAGUES } from '../data/worldDatabase';
import type { FormationId, LanguageCode, PlayerData, PlayerPosition, TacticalStyle, TeamData } from '../types/football';
import { persistence } from '../systems/localPersistence';

interface TeamPlayerEditorProps {
  teams: TeamData[];
  lang?: LanguageCode;
  onSaveTeams: (teams: TeamData[]) => void;
  onBack: () => void;
}

const POSITIONS: PlayerPosition[] = ['GK', 'RB', 'CB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];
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

export const TeamPlayerEditor: React.FC<TeamPlayerEditorProps> = ({
  teams,
  lang = 'en',
  onSaveTeams,
  onBack,
}) => {
  const isRtl = lang === 'ar';
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0].id);
  const [selectedPlayerIdx, setSelectedPlayerIdx] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<'squad' | 'leagues' | 'dataset'>('squad');

  const activeTeam = teams.find((t) => t.id === selectedTeamId) || teams[0];
  const activePlayer = activeTeam.players[selectedPlayerIdx] || activeTeam.players[0];

  const notify = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 2400);
  };

  const updateTeam = (updated: TeamData) => {
    const next = teams.map((t) => (t.id === updated.id ? updated : t));
    onSaveTeams(next);
  };

  const updatePlayer = (updatedPlayer: PlayerData) => {
    const nextPlayers = activeTeam.players.map((p, idx) =>
      idx === selectedPlayerIdx ? updatedPlayer : p
    );
    const avg = Math.round(
      nextPlayers.reduce(
        (acc, p) =>
          acc +
          (p.attributes.pace +
            p.attributes.shooting +
            p.attributes.passing +
            p.attributes.dribbling +
            p.attributes.defending +
            p.attributes.physical) /
            6,
        0
      ) / Math.max(1, nextPlayers.length)
    );
    updateTeam({ ...activeTeam, players: nextPlayers, overall: avg });
  };

  const handleCreateCustomTeam = () => {
    const id = `custom-fc-${Date.now().toString(36)}`;
    const template = teams[0];
    const newTeam: TeamData = {
      ...template,
      id,
      name: `Custom United ${teams.length + 1}`,
      shortName: `CU${teams.length + 1}`,
      country: 'Custom',
      leagueId: 'epl',
      category: 'Custom',
      isCustom: true,
      players: template.players.map((p, i) => ({
        ...p,
        id: `${id}-p${i + 1}`,
        name: `Custom Player #${p.number}`,
        attributes: { ...p.attributes },
      })),
    };
    onSaveTeams([...teams, newTeam]);
    setSelectedTeamId(id);
    setSelectedPlayerIdx(0);
    notify('Custom team created and saved locally.');
  };

  const handleAddCustomPlayer = () => {
    const newP: PlayerData = {
      id: `${activeTeam.id}-p${Date.now().toString(36)}`,
      name: 'New Prospect',
      number: Math.min(99, activeTeam.players.length + 12),
      position: 'CM',
      nationality: activeTeam.country,
      preferredFoot: 'Right',
      skinTone: '#c68b59',
      hairStyle: 'Short',
      hairColor: '#18181b',
      bootColor: '#10b981',
      attributes: {
        pace: 76,
        shooting: 74,
        passing: 78,
        dribbling: 77,
        defending: 70,
        physical: 75,
        goalkeeping: 24,
      },
      personality: 'Engine',
      celebration: 'Slide',
    };
    updateTeam({ ...activeTeam, players: [...activeTeam.players, newP] });
    setSelectedPlayerIdx(activeTeam.players.length);
    notify('Added custom player to squad.');
  };

  const handleExportBackup = () => {
    const json = persistence.exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'world-football-3d-database-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported offline database & save backup JSON.');
  };

  const handleImportDataset = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          onSaveTeams(parsed);
          notify(`Imported ${parsed.length} teams from JSON dataset.`);
        } else if (persistence.importFullBackupJson(text)) {
          onSaveTeams(persistence.loadTeams());
          notify('Restored full offline backup JSON.');
        } else {
          notify('Invalid JSON format.');
        }
      } catch {
        notify('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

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
            {isRtl ? 'محرر الفرق واللاعبين وقاعدة البيانات' : 'Team, Player & Database Studio'}
          </h1>
          <p className="text-sm text-slate-400">
            {isRtl
              ? 'أنشئ أندية مخصصة وعدّل قدرات اللاعبين واستورد/صدّر البيانات'
              : 'Create custom clubs, edit player attributes, and import/export modular JSON datasets'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {statusMessage && (
            <span className="text-xs text-emerald-400 font-medium me-2">{statusMessage}</span>
          )}
          <button
            onClick={handleCreateCustomTeam}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
          >
            <Plus className="w-4 h-4" />
            <span>{isRtl ? 'إنشاء فريق مخصص' : 'New Custom Team'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {(
          [
            ['squad', isRtl ? 'تعديل التشكيلة واللاعبين' : 'Squad & Player Editor'],
            ['leagues', isRtl ? 'الدوريات العالمية' : 'World Leagues Structure'],
            ['dataset', isRtl ? 'النسخ الاحتياطي والاستيراد' : 'Dataset Import & Backup'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
              tab === id
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#0e1420] text-slate-300 border-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'squad' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Team & Squad List */}
          <div className="lg:col-span-5 bg-[#0e1420] border border-white/10 rounded-xl p-5 space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Select Club or National Team</label>
              <select
                value={activeTeam.id}
                onChange={(e) => {
                  setSelectedTeamId(e.target.value);
                  setSelectedPlayerIdx(0);
                }}
                className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.overall} OVR)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Team Name</label>
                <input
                  value={activeTeam.name}
                  onChange={(e) => updateTeam({ ...activeTeam, name: e.target.value })}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">3-Letter Code</label>
                <input
                  maxLength={4}
                  value={activeTeam.shortName}
                  onChange={(e) => updateTeam({ ...activeTeam, shortName: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Formation</label>
                <select
                  value={activeTeam.formation}
                  onChange={(e) => updateTeam({ ...activeTeam, formation: e.target.value as FormationId })}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {FORMATIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tactical Style</label>
                <select
                  value={activeTeam.tactics}
                  onChange={(e) => updateTeam({ ...activeTeam, tactics: e.target.value as TacticalStyle })}
                  className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {TACTICS.map((tc) => (
                    <option key={tc} value={tc}>
                      {tc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300">Squad Roster ({activeTeam.players.length})</span>
                <button
                  onClick={handleAddCustomPlayer}
                  className="text-xs text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add Player
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                {activeTeam.players.map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlayerIdx(idx)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs ${
                      idx === selectedPlayerIdx
                        ? 'bg-emerald-500/15 border border-emerald-500 text-white'
                        : 'bg-slate-950/70 text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono-tabular text-slate-400 me-2">#{p.number}</span>
                      {p.name}
                    </span>
                    <span className="font-mono-tabular text-emerald-400 font-semibold">{p.position}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Player Attribute Editor */}
          {activePlayer && (
            <div className="lg:col-span-7 bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">{activePlayer.name}</h2>
                  <p className="text-xs text-slate-400">
                    {activeTeam.name} · #{activePlayer.number} · {activePlayer.position}
                  </p>
                </div>
                <button
                  onClick={() => notify('Player changes saved to local offline storage.')}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 text-xs text-white hover:bg-slate-700"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Auto-Saved</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Player Name</label>
                  <input
                    value={activePlayer.name}
                    onChange={(e) => updatePlayer({ ...activePlayer, name: e.target.value })}
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Kit #</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={activePlayer.number}
                    onChange={(e) =>
                      updatePlayer({
                        ...activePlayer,
                        number: Math.max(1, Math.min(99, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Position</label>
                  <select
                    value={activePlayer.position}
                    onChange={(e) =>
                      updatePlayer({ ...activePlayer, position: e.target.value as PlayerPosition })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Preferred Foot</label>
                  <div className="flex gap-2">
                    {(['Right', 'Left'] as const).map((foot) => (
                      <button
                        key={foot}
                        type="button"
                        onClick={() => updatePlayer({ ...activePlayer, preferredFoot: foot })}
                        className={`flex-1 py-2 rounded-lg text-xs font-medium border ${
                          activePlayer.preferredFoot === foot
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                            : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        {foot} Foot
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Nationality</label>
                  <input
                    value={activePlayer.nationality}
                    onChange={(e) => updatePlayer({ ...activePlayer, nationality: e.target.value })}
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                {(
                  [
                    ['pace', 'Pace & Acceleration'],
                    ['shooting', 'Shooting & Finishing'],
                    ['passing', 'Passing & Vision'],
                    ['dribbling', 'Dribbling & Ball Control'],
                    ['defending', 'Defending & Tackling'],
                    ['physical', 'Stamina & Physicality'],
                    ['goalkeeping', 'Goalkeeping Reflexes'],
                  ] as const
                ).map(([attr, label]) => (
                  <div key={attr}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-300">{label}</span>
                      <span className="font-mono-tabular font-bold text-emerald-400">
                        {activePlayer.attributes[attr]}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={99}
                      value={activePlayer.attributes[attr]}
                      onChange={(e) =>
                        updatePlayer({
                          ...activePlayer,
                          attributes: { ...activePlayer.attributes, [attr]: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-emerald-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'leagues' && (
        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6">
          <p className="text-xs text-slate-400 mb-4">
            Scalable League & Competition schema. Bundled playable teams cover major clubs and national squads; additional licensed datasets can be imported via JSON below.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LEAGUES.map((lg) => (
              <div key={lg.id} className="bg-slate-950 border border-white/10 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-white">{lg.name}</span>
                  <span className="font-mono-tabular text-xs text-emerald-400">Tier {lg.tier}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {lg.country} · {lg.confederation} · {lg.teamCount} Club Slots
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'dataset' && (
        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-6 max-w-2xl space-y-5">
          <div>
            <h3 className="text-base font-bold text-white mb-1">Modular Dataset Import & Offline Backup</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Export your complete offline save (custom teams, edited players, settings, career progress) or import a JSON team roster dataset compatible with the Unity WorldFootballDatabase schema.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleExportBackup}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
            >
              <Download className="w-4 h-4" />
              <span>Export Full JSON Backup</span>
            </button>

            <label className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 text-white font-medium text-xs hover:bg-slate-700 cursor-pointer">
              <Upload className="w-4 h-4 text-sky-400" />
              <span>Import Team Dataset / Backup JSON</span>
              <input type="file" accept=".json" onChange={handleImportDataset} className="hidden" />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
