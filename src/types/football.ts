export type DifficultyLevel =
  | 'Beginner'
  | 'Amateur'
  | 'SemiPro'
  | 'Professional'
  | 'WorldClass'
  | 'Legendary';

export type FormationId =
  | '4-3-3'
  | '4-4-2'
  | '4-2-3-1'
  | '3-5-2'
  | '3-4-3'
  | '4-1-4-1'
  | '5-3-2';

export type TacticalStyle =
  | 'Possession'
  | 'Counterattack'
  | 'HighPress'
  | 'LowBlock'
  | 'WideAttack'
  | 'Direct'
  | 'Defensive';

export type WeatherType = 'Clear' | 'Overcast' | 'Rain' | 'Fog';
export type TimeOfDay = 'Day' | 'Dusk' | 'Night';

export type CameraMode =
  | 'Broadcast'
  | 'DynamicTV'
  | 'Wide'
  | 'Tactical'
  | 'PlayerFollow'
  | 'Corner'
  | 'FreeKick'
  | 'Penalty'
  | 'Replay';

export type GameModeId =
  | 'QuickMatch'
  | 'WorldCup'
  | 'Career'
  | 'PlayerCareer'
  | 'Manager'
  | 'League'
  | 'Cup'
  | 'PenaltyShootout'
  | 'Training'
  | 'SkillChallenges'
  | 'LocalMultiplayer'
  | 'CustomTournament';

export type PlayerPosition =
  | 'GK'
  | 'RB'
  | 'CB'
  | 'LB'
  | 'CDM'
  | 'CM'
  | 'CAM'
  | 'RW'
  | 'LW'
  | 'ST';

export type HairStyle = 'Short' | 'Fade' | 'Afro' | 'Curly' | 'Long' | 'Bald';
export type KitSlot = 'home' | 'away' | 'third' | 'gk' | 'training';

export interface KitColors {
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  boots: string;
  pattern: 'solid' | 'stripes' | 'sash' | 'hoops' | 'halves';
  skinId?: string;
}

export interface PlayerAttributes {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  goalkeeping: number;
}

export interface PlayerData {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  nationality: string;
  preferredFoot: 'Right' | 'Left';
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  bootColor: string;
  attributes: PlayerAttributes;
  personality: 'Playmaker' | 'Finisher' | 'Engine' | 'Anchor' | 'Sweeper';
  celebration: 'Slide' | 'ArmsWide' | 'Backflip' | 'Salute';
}

export interface TeamData {
  id: string;
  name: string;
  shortName: string;
  country: string;
  leagueId: string;
  category: 'Club' | 'National' | 'Custom';
  overall: number;
  formation: FormationId;
  tactics: TacticalStyle;
  homeStadiumId: string;
  kits: {
    home: KitColors;
    away: KitColors;
    third: KitColors;
    gk: KitColors;
    training: KitColors;
  };
  players: PlayerData[];
  isCustom?: boolean;
}

export interface LeagueData {
  id: string;
  name: string;
  country: string;
  tier: number;
  confederation: string;
  teamCount: number;
}

export interface StadiumData {
  id: string;
  name: string;
  country: string;
  city: string;
  capacity: number;
  category: 'International' | 'Club' | 'Generic' | 'Custom';
  grassPattern: 'Striped' | 'Checkered' | 'Classic';
  grassPrimary: string;
  grassSecondary: string;
  standColor: string;
  roofStyle: 'Cantilever' | 'Bowl' | 'Open' | 'Arch';
  floodlightTint: string;
  atmosphereLevel: number;
}

export interface MatchConfig {
  mode: GameModeId;
  homeTeamId: string;
  awayTeamId: string;
  homeKitSlot: KitSlot;
  awayKitSlot: KitSlot;
  stadiumId: string;
  difficulty: DifficultyLevel;
  halfDurationMinutes: number;
  extraTime: boolean;
  penalties: boolean;
  injuries: boolean;
  fouls: boolean;
  offside: boolean;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  crowdIntensity: number; // 0-100
  cameraMode: CameraMode;
  twoPlayerLocal?: boolean;
}

export interface MatchStats {
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossessionTicks: number;
  awayPossessionTicks: number;
  homePasses: number;
  awayPasses: number;
  homeTackles: number;
  awayTackles: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeYellowCards: number;
  awayYellowCards: number;
  homeRedCards: number;
  awayRedCards: number;
  homeXG: number;
  awayXG: number;
}

export interface MatchEvent {
  minute: number;
  team: 'home' | 'away';
  type: 'Goal' | 'Save' | 'YellowCard' | 'RedCard' | 'Foul' | 'Offside' | 'Substitution' | 'Corner';
  playerName: string;
  detail: string;
}

export type GraphicsQuality = 'Ultra' | 'High' | 'Medium' | 'Low';
export type LanguageCode = 'en' | 'ar';
export type MenuTheme = 'EmeraldNight' | 'StadiumGold' | 'SlateCarbon';
export type MenuLayout = 'Broadcast' | 'CompactGrid' | 'ClassicList';

export interface ButtonLayoutRect {
  xPercent: number;
  yPercent: number;
  scale: number;
}

export interface GameSettings {
  gameplay: {
    difficulty: DifficultyLevel;
    gameSpeed: number; // 0.8 to 1.25
    passAssistance: 'Assisted' | 'Semi' | 'Manual';
    shotAssistance: 'Assisted' | 'Semi' | 'Manual';
    autoSwitch: 'Auto' | 'AirBallsOnly' | 'Manual';
    controlSensitivity: number; // 0.5 to 2.0
    haptics: boolean;
  };
  graphics: {
    quality: GraphicsQuality;
    resolutionScale: number; // 0.6 to 1.0
    shadowQuality: 'High' | 'Medium' | 'Low' | 'Off';
    crowdQuality: 'High' | 'Medium' | 'Low';
    effectsQuality: 'High' | 'Medium' | 'Low';
    fpsLimit: 30 | 60 | 120;
    dynamicResolution: boolean;
  };
  audio: {
    master: number;
    music: number;
    commentary: number;
    crowd: number;
    sfx: number;
    referee: number;
    player: number;
    muted: {
      master: boolean;
      music: boolean;
      commentary: boolean;
      crowd: boolean;
      sfx: boolean;
      referee: boolean;
      player: boolean;
    };
  };
  controls: {
    showOnScreenTouch: boolean;
    joystickSize: number;
    buttonSize: number;
    buttonOpacity: number;
    sensitivity: number;
    layoutPreset: 'Default' | 'Compact' | 'WideThumb';
    buttons: Record<'pass' | 'through' | 'shoot' | 'sprint' | 'skill' | 'tackle' | 'switch', ButtonLayoutRect>;
  };
  language: {
    code: LanguageCode;
  };
  network: {
    preferredMethod: 'WifiDirect' | 'Hotspot' | 'Bluetooth';
    autoReconnect: boolean;
    lowBandwidthBluetoothMode: boolean;
    deviceAlias: string;
  };
  accessibility: {
    subtitles: boolean;
    textScale: 'Normal' | 'Large';
    colorBlindMode: 'None' | 'Protanopia' | 'Deuteranopia' | 'Tritanopia';
    cameraAssist: boolean;
    controlAssist: boolean;
  };
  ui: {
    theme: MenuTheme;
    layout: MenuLayout;
    uiScale: number;
    menuSfx: boolean;
    sectionOrder: string[];
  };
}

export interface ChallengeItem {
  id: string;
  title: string;
  titleAr: string;
  category: 'FreeKick' | 'LongShot' | 'Dribbling' | 'Goalkeeper' | 'Penalty' | 'Crossbar';
  description: string;
  descriptionAr: string;
  targetScore: number;
  bestScore: number;
  completed: boolean;
  daily?: boolean;
}

export interface CareerFixture {
  id: string;
  matchday: number;
  homeTeamId: string;
  awayTeamId: string;
  homeGoals?: number;
  awayGoals?: number;
  played: boolean;
}

export interface CareerStanding {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface CareerSave {
  mode: 'Career' | 'League' | 'WorldCup' | 'PlayerCareer' | 'Manager';
  season: number;
  teamId: string;
  playerName?: string;
  budgetMillions: number;
  trainingFocus: 'Attack' | 'Midfield' | 'Defense' | 'Fitness';
  fixtures: CareerFixture[];
  standings: CareerStanding[];
  currentMatchday: number;
  trophies: number;
}

export interface ReplayFrame {
  time: number;
  ballPos: [number, number, number];
  ballQuat: [number, number, number, number];
  players: Array<{
    pos: [number, number, number];
    rotY: number;
    speed: number;
    action: string;
  }>;
}
