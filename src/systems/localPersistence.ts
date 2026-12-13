import type {
  CareerSave,
  ChallengeItem,
  GameSettings,
  MatchConfig,
  TeamData,
} from '../types/football';
import { DEFAULT_CHALLENGES, DEFAULT_TEAMS } from '../data/worldDatabase';

const STORAGE_KEYS = {
  SETTINGS: 'wf3d_settings_v1',
  TEAMS: 'wf3d_teams_v1',
  CAREER: 'wf3d_career_v1',
  CHALLENGES: 'wf3d_challenges_v1',
  RESULTS: 'wf3d_results_v1',
  BACKUP: 'wf3d_backup_v1',
};

export interface SavedMatchResult {
  id: string;
  dateIso: string;
  mode: string;
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  stadiumName: string;
}

export function getDefaultSettings(): GameSettings {
  return {
    gameplay: {
      difficulty: 'Professional',
      gameSpeed: 1.0,
      passAssistance: 'Assisted',
      shotAssistance: 'Assisted',
      autoSwitch: 'Auto',
      controlSensitivity: 1.0,
      haptics: true,
    },
    graphics: {
      quality: 'High',
      resolutionScale: 1.0,
      shadowQuality: 'High',
      crowdQuality: 'High',
      effectsQuality: 'High',
      fpsLimit: 60,
      dynamicResolution: true,
    },
    audio: {
      master: 0.85,
      music: 0.65,
      commentary: 0.8,
      crowd: 0.75,
      sfx: 0.85,
      referee: 0.85,
      player: 0.75,
      muted: {
        master: false,
        music: false,
        commentary: false,
        crowd: false,
        sfx: false,
        referee: false,
        player: false,
      },
    },
    controls: {
      showOnScreenTouch: typeof window !== 'undefined' && 'ontouchstart' in window,
      joystickSize: 1.0,
      buttonSize: 1.0,
      buttonOpacity: 0.82,
      sensitivity: 1.0,
      layoutPreset: 'Default',
      buttons: {
        pass: { xPercent: 80, yPercent: 78, scale: 1 },
        through: { xPercent: 72, yPercent: 66, scale: 0.95 },
        shoot: { xPercent: 90, yPercent: 65, scale: 1.15 },
        sprint: { xPercent: 90, yPercent: 83, scale: 1.0 },
        skill: { xPercent: 80, yPercent: 54, scale: 0.9 },
        tackle: { xPercent: 80, yPercent: 78, scale: 1.0 },
        switch: { xPercent: 70, yPercent: 83, scale: 0.95 },
      },
    },
    language: {
      code:
        typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ar')
          ? 'ar'
          : 'ar',
    },
    network: {
      preferredMethod: 'WifiDirect',
      autoReconnect: true,
      lowBandwidthBluetoothMode: true,
      deviceAlias: 'Android-Player-01',
    },
    accessibility: {
      subtitles: true,
      textScale: 'Normal',
      colorBlindMode: 'None',
      cameraAssist: true,
      controlAssist: true,
    },
    ui: {
      theme: 'EmeraldNight',
      layout: 'Broadcast',
      uiScale: 1.0,
      menuSfx: true,
      sectionOrder: [
        'QuickMatch',
        'WorldCup',
        'Career',
        'League',
        'LocalMultiplayer',
        'Training',
        'SkillChallenges',
      ],
    },
  };
}

export function getDefaultMatchConfig(): MatchConfig {
  return {
    mode: 'QuickMatch',
    homeTeamId: 'north-london-fc',
    awayTeamId: 'madrid-royals',
    homeKitSlot: 'home',
    awayKitSlot: 'home',
    stadiumId: 'meridian-arena',
    difficulty: 'Professional',
    halfDurationMinutes: 3,
    extraTime: true,
    penalties: true,
    injuries: true,
    fouls: true,
    offside: true,
    weather: 'Clear',
    timeOfDay: 'Night',
    crowdIntensity: 85,
    cameraMode: 'Broadcast',
  };
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage quota ignored gracefully
  }
}

export const persistence = {
  loadSettings(): GameSettings {
    const def = getDefaultSettings();
    const saved = safeRead<Partial<GameSettings>>(STORAGE_KEYS.SETTINGS, {});
    return {
      gameplay: { ...def.gameplay, ...saved.gameplay },
      graphics: { ...def.graphics, ...saved.graphics },
      audio: {
        ...def.audio,
        ...saved.audio,
        muted: { ...def.audio.muted, ...saved.audio?.muted },
      },
      controls: {
        ...def.controls,
        ...saved.controls,
        buttons: { ...def.controls.buttons, ...saved.controls?.buttons },
      },
      language: { ...def.language, ...saved.language },
      network: { ...def.network, ...saved.network },
      accessibility: { ...def.accessibility, ...saved.accessibility },
      ui: { ...def.ui, ...saved.ui },
    };
  },

  saveSettings(settings: GameSettings) {
    safeWrite(STORAGE_KEYS.SETTINGS, settings);
  },

  loadTeams(): TeamData[] {
    const saved = safeRead<TeamData[] | null>(STORAGE_KEYS.TEAMS, null);
    if (!saved || saved.length === 0) return DEFAULT_TEAMS;
    const savedMap = new Map(saved.map((t) => [t.id, t]));
    const merged = DEFAULT_TEAMS.map((t) => savedMap.get(t.id) ?? t);
    const customs = saved.filter((t) => !DEFAULT_TEAMS.some((d) => d.id === t.id));
    return [...merged, ...customs];
  },

  saveTeams(teams: TeamData[]) {
    safeWrite(STORAGE_KEYS.TEAMS, teams);
  },

  loadCareer(): CareerSave | null {
    return safeRead<CareerSave | null>(STORAGE_KEYS.CAREER, null);
  },

  saveCareer(career: CareerSave | null) {
    safeWrite(STORAGE_KEYS.CAREER, career);
  },

  loadChallenges(): ChallengeItem[] {
    return safeRead<ChallengeItem[]>(STORAGE_KEYS.CHALLENGES, DEFAULT_CHALLENGES);
  },

  saveChallenges(challenges: ChallengeItem[]) {
    safeWrite(STORAGE_KEYS.CHALLENGES, challenges);
  },

  loadResults(): SavedMatchResult[] {
    return safeRead<SavedMatchResult[]>(STORAGE_KEYS.RESULTS, []);
  },

  appendResult(result: SavedMatchResult) {
    const existing = persistence.loadResults();
    const updated = [result, ...existing].slice(0, 40);
    safeWrite(STORAGE_KEYS.RESULTS, updated);
    return updated;
  },

  exportFullBackupJson(): string {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'WORLD FOOTBALL 3D',
      settings: persistence.loadSettings(),
      teams: persistence.loadTeams(),
      career: persistence.loadCareer(),
      challenges: persistence.loadChallenges(),
      results: persistence.loadResults(),
    };
    safeWrite(STORAGE_KEYS.BACKUP, payload);
    return JSON.stringify(payload, null, 2);
  },

  importFullBackupJson(rawJson: string): boolean {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.settings) persistence.saveSettings(parsed.settings);
      if (Array.isArray(parsed.teams)) persistence.saveTeams(parsed.teams);
      if ('career' in parsed) persistence.saveCareer(parsed.career);
      if (Array.isArray(parsed.challenges)) persistence.saveChallenges(parsed.challenges);
      if (Array.isArray(parsed.results)) safeWrite(STORAGE_KEYS.RESULTS, parsed.results);
      return true;
    } catch {
      return false;
    }
  },
};
