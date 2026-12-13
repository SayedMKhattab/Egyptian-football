import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  LogOut,
  Film,
  Volume2,
  VolumeX,
  ChevronDown,
  Zap,
} from 'lucide-react';
import type {
  CameraMode,
  GameSettings,
  MatchConfig,
  MatchEvent,
  MatchStats,
  ReplayFrame,
  StadiumData,
  TacticalStyle,
  TeamData,
} from '../types/football';
import { t } from '../data/localization';
import { audioEngine } from '../systems/audioEngine';
import { buildStadiumScene, HALF_L, HALF_W, type BuiltStadium } from './stadiumBuilder';
import {
  buildArticulatedPlayer,
  updatePlayerRigAnimation,
  type ArticulatedPlayerRig,
} from './playerMeshBuilder';
import {
  BALL_RADIUS,
  createBallVisual,
  stepBallPhysics,
  syncBallVisual,
  type BallState,
  type BallStyle,
} from './footballPhysics';
import { getDifficultyProfile, updateGoalkeeperAI, type SimPlayer } from './goalkeeperAI';
import {
  createTeamSimPlayers,
  resetPlayersForKickoff,
  updateOutfieldAndTeams,
  type PlayerIntent,
} from './teamAI';

interface MatchCanvas3DProps {
  config: MatchConfig;
  homeTeam: TeamData;
  awayTeam: TeamData;
  stadium: StadiumData;
  settings: GameSettings;
  ballStyle?: BallStyle;
  onOpenSettings: () => void;
  onMatchFinished: (stats: MatchStats, events: MatchEvent[]) => void;
  onExitMatch: () => void;
}

type MatchPhase =
  | 'FirstHalf'
  | 'HalfTime'
  | 'SecondHalf'
  | 'ExtraTime1'
  | 'ExtraTime2'
  | 'PenaltyShootout'
  | 'FullTime';

const CAMERA_MODES: CameraMode[] = [
  'Broadcast',
  'DynamicTV',
  'Wide',
  'Tactical',
  'PlayerFollow',
  'Penalty',
];

function createEmptyStats(): MatchStats {
  return {
    homeGoals: 0,
    awayGoals: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homePossessionTicks: 1,
    awayPossessionTicks: 1,
    homePasses: 0,
    awayPasses: 0,
    homeTackles: 0,
    awayTackles: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homeXG: 0,
    awayXG: 0,
  };
}

export const MatchCanvas3D: React.FC<MatchCanvas3DProps> = ({
  config,
  homeTeam,
  awayTeam,
  stadium,
  settings,
  ballStyle = 'classic',
  onOpenSettings,
  onMatchFinished,
  onExitMatch,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [cameraMode, setCameraMode] = useState<CameraMode>(
    config.mode === 'PenaltyShootout' ? 'Penalty' : config.cameraMode
  );
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;

  const [phase, setPhase] = useState<MatchPhase>(
    config.mode === 'PenaltyShootout' ? 'PenaltyShootout' : 'FirstHalf'
  );
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const [displayClock, setDisplayClock] = useState('00:00');
  const [stats, setStats] = useState<MatchStats>(createEmptyStats);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [commentaryLine, setCommentaryLine] = useState<string>(
    `${homeTeam.name} vs ${awayTeam.name} — Kick-off at ${stadium.name}`
  );
  const [shotPowerUi, setShotPowerUi] = useState(0);
  const [replayActive, setReplayActive] = useState(false);
  const replayActiveRef = useRef(false);
  replayActiveRef.current = replayActive;

  const [penaltyScore, setPenaltyScore] = useState<{
    home: Array<'scored' | 'missed'>;
    away: Array<'scored' | 'missed'>;
    turn: 'home' | 'away';
    kickNum: number;
  }>({ home: [], away: [], turn: 'home', kickNum: 1 });

  const [webglError, setWebglError] = useState<string | null>(null);
  const [mutedQuick, setMutedQuick] = useState(settings.audio.muted.master);

  // Touch virtual joystick & button input state
  const touchStateRef = useRef({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    pass: false,
    through: false,
    shoot: false,
    skill: false,
    tackle: false,
    switchPlayer: false,
    doublePress: false,
    shotCharge: 0,
  });

  const [homeHasPossession, setHomeHasPossession] = useState(true);
  const homeHasPossessionRef = useRef(true);

  const joystickOriginRef = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const [activeTactics, setActiveTactics] = useState<TacticalStyle>(homeTeam.tactics);
  const activeTacticsRef = useRef<TacticalStyle>(homeTeam.tactics);
  activeTacticsRef.current = activeTactics;
  const [tacticsMenuOpen, setTacticsMenuOpen] = useState(false);

  const [activePlayerInfo, setActivePlayerInfo] = useState<{
    number: number;
    name: string;
    position: string;
    autoPilot: boolean;
    idleRemainSec: number;
  }>({
    number: homeTeam.players[9]?.number ?? 9,
    name: homeTeam.players[9]?.name ?? 'Striker',
    position: homeTeam.players[9]?.position ?? 'ST',
    autoPilot: false,
    idleRemainSec: 3,
  });

  const [awayActiveInfo, setAwayActiveInfo] = useState<{
    number: number;
    name: string;
    position: string;
  }>({
    number: awayTeam.players[9]?.number ?? 9,
    name: awayTeam.players[9]?.name ?? 'Opponent',
    position: awayTeam.players[9]?.position ?? 'ST',
  });

  // Match engine action trigger ref
  const engineActionsRef = useRef<{
    restart: () => void;
    startSecondHalf: () => void;
    triggerReplay: () => void;
    switchPlayer: (targetIdx?: number) => void;
    cancelAutoPilot: () => void;
  }>({
    restart: () => {},
    startSecondHalf: () => {},
    triggerReplay: () => {},
    switchPlayer: () => {},
    cancelAutoPilot: () => {},
  });

  const lang = settings.language.code;
  const copy = t(lang);
  const isRtl = lang === 'ar';

  useEffect(() => {
    audioEngine.updateSettings(settings.audio);
    audioEngine.startStadiumAmbience();
    return () => {
      audioEngine.stopStadiumAmbience();
    };
  }, [settings.audio]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL guard
    const isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && settingsRef.current.graphics.quality !== 'Low',
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context could not be initialized on this device.');
      return;
    }

    const q = settingsRef.current.graphics.quality;
    const basePixelRatio =
      q === 'Ultra' ? 2 : q === 'High' ? 1.5 : q === 'Medium' ? 1.1 : 0.85;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, basePixelRatio) * settingsRef.current.graphics.resolutionScale
    );
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl && settingsRef.current.graphics.shadowQuality !== 'Off';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      pausedRef.current = true;
      setPaused(true);
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      400
    );
    camera.position.set(0, 26, -34);

    // Build stadium
    const builtStadium: BuiltStadium = buildStadiumScene(
      scene,
      stadium,
      config.timeOfDay,
      config.weather,
      settingsRef.current.graphics.crowdQuality,
      renderer.shadowMap.enabled,
      renderer.capabilities.getMaxAnisotropy()
    );

    // Build 22 articulated players
    const homeSim = createTeamSimPlayers(homeTeam, 'home');
    const awaySim = createTeamSimPlayers(awayTeam, 'away');
    const allPlayers: SimPlayer[] = [...homeSim, ...awaySim];

    const homeKit = homeTeam.kits[config.homeKitSlot] || homeTeam.kits.home;
    const awayKit = awayTeam.kits[config.awayKitSlot] || awayTeam.kits.away;

    const playerRigs = new Map<string, ArticulatedPlayerRig>();
    allPlayers.forEach((sp) => {
      const isGK = sp.index === 0;
      const kit = isGK
        ? sp.team === 'home'
          ? homeTeam.kits.gk
          : awayTeam.kits.gk
        : sp.team === 'home'
        ? homeKit
        : awayKit;
      const rig = buildArticulatedPlayer(sp.data, kit, isGK, renderer.shadowMap.enabled);
      rig.root.position.copy(sp.pos);
      rig.root.rotation.y = sp.rotY;
      scene.add(rig.root);
      playerRigs.set(sp.id, rig);
    });

    // Build ball
    const ball: BallState = {
      pos: new THREE.Vector3(0, BALL_RADIUS, 0),
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      lastTouchTeam: null,
      lastTouchPlayerIndex: -1,
      inNet: false,
    };
    const ballVisual = createBallVisual(scene, renderer.shadowMap.enabled, ballStyle);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Match runtime state
    let matchStats = createEmptyStats();
    let matchEvents: MatchEvent[] = [];
    let matchElapsedReal = 0;
    const halfSecondsReal = Math.max(30, config.halfDurationMinutes * 60);
    let controlledHomeIdx = 9;
    let controlledAwayIdx: number | null = config.twoPlayerLocal ? 9 : null;
    let goalCelebrationTimer = 0;
    let celebrationTeam: 'home' | 'away' | null = null;
    let crowdExcitedTimer = 0;

    // Replay ring buffer (180 frames)
    const replayBuffer: ReplayFrame[] = [];
    let replayCursor = 0;

    // Penalty shootout helper setup
    const setupPenaltyShot = (takerTeam: 'home' | 'away') => {
      ball.pos.set(0, BALL_RADIUS, HALF_L - 11);
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);
      ball.inNet = false;
      allPlayers.forEach((p) => {
        p.vel.set(0, 0, 0);
        if (p.team === 'away' && p.index === 0) {
          p.pos.set(0, 0, HALF_L - 0.3);
          p.rotY = Math.PI;
          p.pose = 'gkReady';
        } else if (p.team === takerTeam && p.index === 9) {
          p.pos.set(0, 0, HALF_L - 15);
          p.rotY = 0;
        } else {
          p.pos.set((p.index - 5) * 3, 0, 0);
          p.rotY = 0;
        }
      });
      controlledHomeIdx = 9;
    };

    if (config.mode === 'PenaltyShootout') {
      setupPenaltyShot('home');
    } else if (config.mode === 'Training') {
      ball.pos.set(0, BALL_RADIUS, HALF_L - 22);
      const st = allPlayers.find((p) => p.team === 'home' && p.index === 9);
      if (st) st.pos.set(0, 0, HALF_L - 24);
    }

    // Keyboard state
    const keys = new Set<string>();
    let shotCharging = false;
    let shotChargeVal = 0;
    let shootTriggered = false;
    let passTriggered = false;
    let throughTriggered = false;
    let skillTriggered = false;
    let tackleTriggered = false;
    let switchTriggered = false;

    let idleSeconds = 0;
    let isAutoPilot = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Escape') {
        setPaused((p) => !p);
        return;
      }
      // Live tactical signal hotkeys 1-4
      if (e.code === 'Digit1') { setActiveTactics('HighPress'); pushBanner(isRtl ? 'هجوم' : 'ATTACK'); return; }
      if (e.code === 'Digit2') { setActiveTactics('Counterattack'); pushBanner(isRtl ? 'المرتدة' : 'COUNTER'); return; }
      if (e.code === 'Digit3') { setActiveTactics('Possession'); pushBanner(isRtl ? 'استحواذ' : 'POSSESSION'); return; }
      if (e.code === 'Digit4') { setActiveTactics('LowBlock'); pushBanner(isRtl ? 'دفاع' : 'DEFENSE'); return; }

      idleSeconds = 0;
      isAutoPilot = false;
      keys.add(e.code);
      if (e.code === 'Space' && !shotCharging) {
        shotCharging = true;
        shotChargeVal = 0.2;
      }
      if (e.code === 'KeyE' || e.code === 'KeyK') passTriggered = true;
      if (e.code === 'KeyQ' || e.code === 'KeyL') throughTriggered = true;
      if (e.code === 'KeyF') skillTriggered = true;
      if (e.code === 'KeyR') tackleTriggered = true;
      if (e.code === 'KeyC' || e.code === 'Tab') switchTriggered = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      if (e.code === 'Space' && shotCharging) {
        shotCharging = false;
        shootTriggered = true;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Click directly on any home outfield player in 3D to switch control to them
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const onCanvasClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      let bestIdx = -1;
      let bestDist = 2.6;
      allPlayers.forEach((p) => {
        if (p.team !== 'home' || p.index === 0 || p.redCard) return;
        const d = raycaster.ray.distanceToPoint(p.pos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = p.index;
        }
      });
      if (bestIdx !== -1) {
        controlledHomeIdx = bestIdx;
        idleSeconds = 0;
        isAutoPilot = false;
      }
    };
    canvas.addEventListener('click', onCanvasClick);

    const pushBanner = (msg: string, comm?: string) => {
      setBannerText(msg);
      if (comm) setCommentaryLine(comm);
      window.setTimeout(() => {
        setBannerText((curr) => (curr === msg ? null : curr));
      }, 2200);
    };

    const switchClosestPlayer = (team: 'home' | 'away') => {
      let bestIdx = 9;
      let bestDist = 999;
      allPlayers.forEach((p) => {
        if (p.team !== team || p.index === 0 || p.redCard) return;
        const currIdx = team === 'home' ? controlledHomeIdx : controlledAwayIdx;
        if (p.index === currIdx) return;
        const d = p.pos.distanceTo(ball.pos);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = p.index;
        }
      });
      if (team === 'home') controlledHomeIdx = bestIdx;
      else controlledAwayIdx = bestIdx;
    };

    const resetBallAndPlayers = (kickoffTeam: 'home' | 'away') => {
      ball.pos.set(0, BALL_RADIUS, 0);
      ball.vel.set(0, 0, 0);
      ball.spin.set(0, 0, 0);
      ball.inNet = false;
      resetPlayersForKickoff(allPlayers, kickoffTeam, homeTeam, awayTeam);
    };

    engineActionsRef.current = {
      restart: () => {
        matchStats = createEmptyStats();
        matchEvents = [];
        matchElapsedReal = 0;
        goalCelebrationTimer = 0;
        idleSeconds = 0;
        isAutoPilot = false;
        setStats(matchStats);
        setEvents([]);
        setPhase(config.mode === 'PenaltyShootout' ? 'PenaltyShootout' : 'FirstHalf');
        setPaused(false);
        setReplayActive(false);
        resetBallAndPlayers('home');
        if (config.mode === 'PenaltyShootout') setupPenaltyShot('home');
        audioEngine.playWhistle('kickoff');
        pushBanner('KICK OFF', `${homeTeam.name} vs ${awayTeam.name} restarts.`);
      },
      startSecondHalf: () => {
        setPhase('SecondHalf');
        resetBallAndPlayers('away');
        audioEngine.playWhistle('kickoff');
        pushBanner('SECOND HALF', 'Second half underway!');
      },
      triggerReplay: () => {
        if (replayBuffer.length > 10) {
          replayCursor = 0;
          setPaused(false);
          setReplayActive(true);
        }
      },
      switchPlayer: (targetIdx?: number) => {
        idleSeconds = 0;
        isAutoPilot = false;
        if (typeof targetIdx === 'number') {
          controlledHomeIdx = targetIdx;
        } else {
          switchClosestPlayer('home');
        }
      },
      cancelAutoPilot: () => {
        idleSeconds = 0;
        if (isAutoPilot) {
          isAutoPilot = false;
          setActivePlayerInfo((prev) => ({ ...prev, autoPilot: false, idleRemainSec: 3 }));
        }
      },
    };

    audioEngine.playWhistle('kickoff');
    pushBanner('KICK OFF', `Underway at ${stadium.name}!`);

    // Resize handling
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Pre-allocated vectors for camera, screen-to-world input & crowd updates (zero GC in loop)
    const _camTargetPos = new THREE.Vector3();
    const _camLookTarget = new THREE.Vector3();
    const _camFwdXZ = new THREE.Vector3();
    const _camRightXZ = new THREE.Vector3();
    const _worldUp = new THREE.Vector3(0, 1, 0);
    const _dummyObj = new THREE.Object3D();
    let doublePressPlayerIdx: number | null = null;
    let currentAwayActiveIdx = controlledAwayIdx ?? 9;

    let lastTime = performance.now();
    let uiSyncAccum = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const dt = rawDt * settingsRef.current.gameplay.gameSpeed;

      // Instant Slow-Motion Replay Playback
      if (replayActiveRef.current && replayBuffer.length > 0) {
        const idx = Math.min(replayBuffer.length - 1, Math.floor(replayCursor));
        const frame = replayBuffer[idx];
        ball.pos.set(...frame.ballPos);
        ballVisual.sphere.position.copy(ball.pos);
        ballVisual.shadow.position.set(ball.pos.x, 0.02, ball.pos.z);
        allPlayers.forEach((p, i) => {
          const pf = frame.players[i];
          if (!pf) return;
          const rig = playerRigs.get(p.id);
          if (rig) {
            rig.root.position.set(...pf.pos);
            rig.root.rotation.y = pf.rotY;
            updatePlayerRigAnimation(rig, pf.action as SimPlayer['pose'], pf.speed, idx * 0.25, 0);
          }
        });
        _camTargetPos.set(ball.pos.x + 8, ball.pos.y + 4.5, ball.pos.z - 10);
        camera.position.lerp(_camTargetPos, 0.12);
        camera.lookAt(ball.pos);
        replayCursor += 0.42;
        if (replayCursor >= replayBuffer.length) {
          setReplayActive(false);
        }
        renderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
        return;
      }

      if (
        !pausedRef.current &&
        phaseRef.current !== 'HalfTime' &&
        phaseRef.current !== 'FullTime'
      ) {
        // Handle shot charging
        const touch = touchStateRef.current;
        if (shotCharging || touch.shoot) {
          shotChargeVal = Math.min(1, shotChargeVal + dt * 1.45);
          setShotPowerUi(Math.round(shotChargeVal * 100));
        } else if (shotPowerUi > 0 && !shootTriggered) {
          setShotPowerUi(0);
        }

        // Handle player switch (when defending or via C / Tab)
        if (switchTriggered || touch.switchPlayer || (passTriggered && !homeHasPossessionRef.current)) {
          switchTriggered = false;
          touch.switchPlayer = false;
          if (!homeHasPossessionRef.current) passTriggered = false;
          idleSeconds = 0;
          isAutoPilot = false;
          switchClosestPlayer('home');
        }

        // Build camera-aligned 360° human intent (Joystick + WASD/Arrows)
        let screenX = touch.moveX;
        let screenY = touch.moveZ;
        if (keys.has('KeyA') || (!config.twoPlayerLocal && keys.has('ArrowLeft'))) screenX -= 1;
        if (keys.has('KeyD') || (!config.twoPlayerLocal && keys.has('ArrowRight'))) screenX += 1;
        if (keys.has('KeyW') || (!config.twoPlayerLocal && keys.has('ArrowUp'))) screenY += 1;
        if (keys.has('KeyS') || (!config.twoPlayerLocal && keys.has('ArrowDown'))) screenY -= 1;

        const screenMag = Math.hypot(screenX, screenY);
        if (screenMag > 1) {
          screenX /= screenMag;
          screenY /= screenMag;
        }

        camera.getWorldDirection(_camFwdXZ);
        _camFwdXZ.y = 0;
        if (_camFwdXZ.lengthSq() < 0.0001) _camFwdXZ.set(1, 0, 0);
        _camFwdXZ.normalize();
        _camRightXZ.crossVectors(_camFwdXZ, _worldUp).normalize();

        const mx = _camRightXZ.x * screenX + _camFwdXZ.x * screenY;
        const mz = _camRightXZ.z * screenX + _camFwdXZ.z * screenY;

        const kbDoublePress = !homeHasPossessionRef.current && (keys.has('KeyQ') || keys.has('KeyL'));
        const isDoublePressing = touch.doublePress || kbDoublePress;

        const hasUserInput =
          joystickOriginRef.current !== null ||
          Math.abs(screenX) > 0.03 ||
          Math.abs(screenY) > 0.03 ||
          passTriggered ||
          throughTriggered ||
          shootTriggered ||
          shotCharging ||
          skillTriggered ||
          tackleTriggered ||
          isDoublePressing ||
          touch.pass ||
          touch.through ||
          touch.shoot ||
          touch.skill ||
          touch.tackle ||
          touch.sprint;

        if (hasUserInput) {
          idleSeconds = 0;
          isAutoPilot = false;
        } else {
          idleSeconds += rawDt;
          if (idleSeconds >= 3.0) {
            isAutoPilot = true;
          }
        }

        const humanIntent: PlayerIntent = {
          moveX: mx,
          moveZ: mz,
          sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint,
          pass: passTriggered || touch.pass,
          through: throughTriggered || touch.through,
          shoot: shootTriggered || touch.shoot,
          skill: skillTriggered || touch.skill,
          tackle: tackleTriggered || touch.tackle,
          doublePress: isDoublePressing,
          shotCharge: touch.shoot ? Math.max(0.65, shotChargeVal) : shotChargeVal,
        };

        passTriggered = false;
        throughTriggered = false;
        shootTriggered = false;
        skillTriggered = false;
        tackleTriggered = false;
        touch.pass = false;
        touch.through = false;
        touch.shoot = false;
        touch.skill = false;
        touch.tackle = false;

        // Optional local 2-player intent on Arrow keys
        let awayIntent: PlayerIntent | null = null;
        if (config.twoPlayerLocal) {
          let ax = 0;
          let az = 0;
          if (keys.has('ArrowLeft')) ax -= 1;
          if (keys.has('ArrowRight')) ax += 1;
          if (keys.has('ArrowUp')) az += 1;
          if (keys.has('ArrowDown')) az -= 1;
          awayIntent = {
            moveX: ax,
            moveZ: az,
            sprint: keys.has('Numpad0') || keys.has('Period'),
            pass: keys.has('KeyM'),
            through: keys.has('KeyN'),
            shoot: keys.has('Enter'),
            skill: false,
            tackle: keys.has('Slash'),
            shotCharge: 0.65,
          };
        }

        if (goalCelebrationTimer > 0) {
          goalCelebrationTimer -= dt;
          allPlayers.forEach((p) => {
            if (p.team === celebrationTeam && p.index !== 0) {
              p.pose = 'celebrate';
              p.phase += dt * 7;
            }
          });
          if (goalCelebrationTimer <= 0) {
            const kickoffTeam = celebrationTeam === 'home' ? 'away' : 'home';
            celebrationTeam = null;
            if (config.mode === 'PenaltyShootout') {
              const nextTurn = penaltyScore.turn === 'home' ? 'away' : 'home';
              setupPenaltyShot(nextTurn);
            } else {
              resetBallAndPlayers(kickoffTeam);
              audioEngine.playWhistle('kickoff');
            }
          }
        } else {
          // Apply live tactical signal override to home team
          const liveHomeTeam: TeamData = { ...homeTeam, tactics: activeTacticsRef.current };
          const diffProfile = getDifficultyProfile(config.difficulty);
          const aiActions = updateOutfieldAndTeams(
            allPlayers,
            ball,
            controlledHomeIdx,
            controlledAwayIdx,
            humanIntent,
            awayIntent,
            liveHomeTeam,
            awayTeam,
            diffProfile,
            config,
            settingsRef.current.gameplay.passAssistance,
            dt,
            isAutoPilot
          );

          doublePressPlayerIdx = aiActions.doublePressPlayerIdx;
          currentAwayActiveIdx = aiActions.awayActivePlayerIdx;
          if (isAutoPilot && aiActions.homeActivePlayerIdx >= 0) {
            controlledHomeIdx = aiActions.homeActivePlayerIdx;
          }
          if (aiActions.homeHasPossession !== homeHasPossessionRef.current) {
            homeHasPossessionRef.current = aiActions.homeHasPossession;
            setHomeHasPossession(aiActions.homeHasPossession);
          }

          if (aiActions.kickedBy) {
            audioEngine.playKick(aiActions.kickPower);
            if (aiActions.isShot) {
              if (aiActions.kickedBy.team === 'home') {
                matchStats.homeShots += 1;
                matchStats.homeXG = Number((matchStats.homeXG + 0.14).toFixed(2));
              } else {
                matchStats.awayShots += 1;
                matchStats.awayXG = Number((matchStats.awayXG + 0.14).toFixed(2));
              }
            }
            if (aiActions.isPass) {
              if (aiActions.kickedBy.team === 'home') matchStats.homePasses += 1;
              else matchStats.awayPasses += 1;
            }
          }

          if (aiActions.foulCommittedBy && config.fouls) {
            const offender = aiActions.foulCommittedBy;
            audioEngine.playWhistle('foul');
            if (offender.team === 'home') matchStats.homeFouls += 1;
            else matchStats.awayFouls += 1;

            const isYellow = Math.random() < 0.45;
            if (isYellow) {
              offender.yellowCards += 1;
              if (offender.yellowCards >= 2) {
                offender.redCard = true;
                if (offender.team === 'home') matchStats.homeRedCards += 1;
                else matchStats.awayRedCards += 1;
                pushBanner(copy.hud.redCard, `Red card! ${offender.data.name} is sent off!`);
              } else {
                if (offender.team === 'home') matchStats.homeYellowCards += 1;
                else matchStats.awayYellowCards += 1;
                pushBanner(copy.hud.yellowCard, `Yellow card shown to ${offender.data.name}.`);
              }
            } else {
              pushBanner(copy.hud.foul, `Free kick awarded after challenge by ${offender.data.name}.`);
            }
            ball.vel.set(0, 0, 0);
            ball.pos.set(offender.pos.x, BALL_RADIUS, offender.pos.z);
          }

          // Update both Goalkeepers
          const gkHome = allPlayers.find((p) => p.team === 'home' && p.index === 0)!;
          const gkAway = allPlayers.find((p) => p.team === 'away' && p.index === 0)!;
          const saveHome = updateGoalkeeperAI(gkHome, ball, diffProfile, allPlayers, dt);
          const saveAway = updateGoalkeeperAI(gkAway, ball, diffProfile, allPlayers, dt);

          if (saveHome.saved || saveAway.saved) {
            const saver = saveHome.saved ? gkHome : gkAway;
            audioEngine.playKick(0.6);
            if (saver.team === 'home') matchStats.awayShotsOnTarget += 1;
            else matchStats.homeShotsOnTarget += 1;
            crowdExcitedTimer = 1.4;
            setCommentaryLine(`Big save by ${saver.data.name}!`);
          }

          // Step Ball Physics
          const ballEvents = stepBallPhysics(ball, dt, config.weather);
          if (ballEvents.hitPost) {
            audioEngine.playPostHit();
            crowdExcitedTimer = 1.8;
            setCommentaryLine('Off the woodwork! Inches away!');
          }

          if (ballEvents.scoredTeam) {
            const scorerTeam = ballEvents.scoredTeam;
            if (scorerTeam === 'home') {
              matchStats.homeGoals += 1;
              matchStats.homeShotsOnTarget += 1;
            } else {
              matchStats.awayGoals += 1;
              matchStats.awayShotsOnTarget += 1;
            }
            const scorerPlayer =
              allPlayers.find(
                (p) => p.team === scorerTeam && p.index === ball.lastTouchPlayerIndex
              ) || allPlayers.find((p) => p.team === scorerTeam && p.index === 9)!;
            const minute = Math.min(90, Math.max(1, Math.round((matchElapsedReal / (halfSecondsReal * 2)) * 90)));
            matchEvents = [
              ...matchEvents,
              {
                minute,
                team: scorerTeam,
                type: 'Goal',
                playerName: scorerPlayer.data.name,
                detail: `${scorerTeam === 'home' ? homeTeam.shortName : awayTeam.shortName} goal`,
              },
            ];
            setEvents([...matchEvents]);
            setStats({ ...matchStats });
            audioEngine.playGoalRoar();
            audioEngine.playWhistle('kickoff');
            goalCelebrationTimer = 3.0;
            celebrationTeam = scorerTeam;
            crowdExcitedTimer = 3.2;
            pushBanner(
              `${copy.hud.goal} ${scorerPlayer.data.name}`,
              `GOAL! ${scorerPlayer.data.name} finds the net for ${
                scorerTeam === 'home' ? homeTeam.name : awayTeam.name
              }!`
            );
          } else if (ballEvents.outOfBounds) {
            ball.pos.copy(ballEvents.outPos);
            ball.vel.set(0, 0, 0);
            ball.spin.set(0, 0, 0);
            if (ballEvents.outOfBounds === 'corner') {
              if (ball.pos.z > 0) matchStats.homeCorners += 1;
              else matchStats.awayCorners += 1;
              setCommentaryLine('Corner kick awarded.');
            } else if (ballEvents.outOfBounds === 'goal-kick') {
              setCommentaryLine('Goal kick.');
            } else {
              setCommentaryLine('Throw-in on the touchline.');
            }
          }

          // Possession tracking
          if (ball.lastTouchTeam === 'home') matchStats.homePossessionTicks += 1;
          else if (ball.lastTouchTeam === 'away') matchStats.awayPossessionTicks += 1;

          // Match Clock progression
          if (config.mode !== 'Training' && config.mode !== 'PenaltyShootout') {
            matchElapsedReal += dt;
            if (phaseRef.current === 'FirstHalf' && matchElapsedReal >= halfSecondsReal) {
              setPhase('HalfTime');
              audioEngine.playWhistle('fulltime');
              pushBanner(copy.hud.halfTime, 'The referee blows for half-time.');
            } else if (phaseRef.current === 'SecondHalf' && matchElapsedReal >= halfSecondsReal * 2) {
              if (config.extraTime && matchStats.homeGoals === matchStats.awayGoals) {
                setPhase('ExtraTime1');
                resetBallAndPlayers('home');
                audioEngine.playWhistle('kickoff');
                pushBanner('EXTRA TIME', 'Level after 90 minutes — Extra time begins!');
              } else {
                setPhase('FullTime');
                audioEngine.playWhistle('fulltime');
                pushBanner(copy.hud.fullTime, 'Full-time whistle!');
                onMatchFinished(matchStats, matchEvents);
              }
            } else if (phaseRef.current === 'ExtraTime1' && matchElapsedReal >= halfSecondsReal * 2.33) {
              setPhase('ExtraTime2');
              resetBallAndPlayers('away');
              audioEngine.playWhistle('kickoff');
            } else if (phaseRef.current === 'ExtraTime2' && matchElapsedReal >= halfSecondsReal * 2.66) {
              setPhase('FullTime');
              audioEngine.playWhistle('fulltime');
              pushBanner(copy.hud.fullTime, 'End of extra time!');
              onMatchFinished(matchStats, matchEvents);
            }
          }
        }

        // Record replay frame into ring buffer
        replayBuffer.push({
          time: matchElapsedReal,
          ballPos: [ball.pos.x, ball.pos.y, ball.pos.z],
          ballQuat: [0, 0, 0, 1],
          players: allPlayers.map((p) => ({
            pos: [p.pos.x, p.pos.y, p.pos.z],
            rotY: p.rotY,
            speed: Math.hypot(p.vel.x, p.vel.z),
            action: p.pose,
          })),
        });
        if (replayBuffer.length > 180) replayBuffer.shift();
      }

      // Sync visual meshes & animations
      syncBallVisual(ballVisual, ball, dt);
      allPlayers.forEach((p) => {
        const rig = playerRigs.get(p.id);
        if (!rig) return;
        rig.root.visible = !p.redCard;
        rig.root.position.copy(p.pos);
        rig.root.rotation.y = p.rotY;
        const isSelected =
          (p.team === 'home' && p.index === controlledHomeIdx) ||
          (p.team === 'away' && p.index === controlledAwayIdx);
        rig.selectionRing.visible = isSelected;
        const spd = Math.hypot(p.vel.x, p.vel.z);
        updatePlayerRigAnimation(rig, p.pose, spd, p.phase, p.kickTimer);
      });

      // Animate crowd excitement & rain
      if (crowdExcitedTimer > 0 && builtStadium.crowdMesh) {
        crowdExcitedTimer -= dt;
        const tNow = now * 0.012;
        builtStadium.crowdBaseTransforms.forEach((c, idx) => {
          const jump = Math.abs(Math.sin(tNow + c.phase)) * 0.55;
          _dummyObj.position.set(c.x, c.y + jump, c.z);
          _dummyObj.rotation.set(0, c.rotY, 0);
          _dummyObj.scale.setScalar(c.scale);
          _dummyObj.updateMatrix();
          builtStadium.crowdMesh!.setMatrixAt(idx, _dummyObj.matrix);
        });
        builtStadium.crowdMesh.instanceMatrix.needsUpdate = true;
      }

      if (builtStadium.rainPoints) {
        const attr = builtStadium.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let ry = attr.getY(i) - 24 * dt;
          if (ry < 0) ry = 28;
          attr.setY(i, ry);
        }
        attr.needsUpdate = true;
      }

      // Smooth Damped Camera Rig
      const camMode = cameraModeRef.current;
      if (camMode === 'Broadcast') {
        _camTargetPos.set(
          THREE.MathUtils.clamp(ball.pos.x * 0.55 - 32, -52, -16),
          22,
          THREE.MathUtils.clamp(ball.pos.z * 0.72, -38, 38)
        );
        _camLookTarget.set(ball.pos.x * 0.6, 0.5, ball.pos.z * 0.85);
      } else if (camMode === 'DynamicTV') {
        _camTargetPos.set(
          THREE.MathUtils.clamp(ball.pos.x * 0.45 - 24, -44, -12),
          16.5,
          THREE.MathUtils.clamp(ball.pos.z * 0.8 - 6, -42, 42)
        );
        _camLookTarget.set(ball.pos.x * 0.7, 0.8, ball.pos.z * 0.9);
      } else if (camMode === 'Wide') {
        _camTargetPos.set(-46, 30, ball.pos.z * 0.45);
        _camLookTarget.set(0, 0, ball.pos.z * 0.6);
      } else if (camMode === 'Tactical') {
        _camTargetPos.set(-54, 44, 0);
        _camLookTarget.set(0, 0, 0);
      } else if (camMode === 'PlayerFollow') {
        const targetP = allPlayers.find((p) => p.team === 'home' && p.index === controlledHomeIdx);
        const px = targetP ? targetP.pos.x : ball.pos.x;
        const pz = targetP ? targetP.pos.z : ball.pos.z;
        _camTargetPos.set(px, 6.2, pz - 12);
        _camLookTarget.set(ball.pos.x, 1.0, ball.pos.z + 6);
      } else if (camMode === 'Penalty') {
        _camTargetPos.set(0, 3.8, HALF_L - 18.5);
        _camLookTarget.set(0, 1.4, HALF_L);
      } else {
        _camTargetPos.set(-28, 18, ball.pos.z * 0.65);
        _camLookTarget.set(ball.pos.x, 0.5, ball.pos.z);
      }

      const dampLambda = isSoftwareGl ? 20 : 5.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, dampLambda, rawDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, dampLambda, rawDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, dampLambda, rawDt);
      camera.lookAt(_camLookTarget);

      // Sync React HUD at ~5Hz so zero GC/re-render stutter
      uiSyncAccum += rawDt;
      if (uiSyncAccum >= 0.2) {
        uiSyncAccum = 0;
        const matchMins = Math.min(120, Math.floor((matchElapsedReal / (halfSecondsReal * 2)) * 90));
        const matchSecs = Math.floor(((matchElapsedReal / (halfSecondsReal * 2)) * 90 - matchMins) * 60);
        setDisplayClock(
          `${String(matchMins).padStart(2, '0')}:${String(Math.max(0, matchSecs)).padStart(2, '0')}`
        );
        setStats({ ...matchStats });
        const ctrlP = allPlayers.find((p) => p.team === 'home' && p.index === controlledHomeIdx);
        if (ctrlP) {
          setActivePlayerInfo({
            number: ctrlP.data.number,
            name: ctrlP.data.name,
            position: ctrlP.data.position,
            autoPilot: isAutoPilot,
            idleRemainSec: Math.max(0, Math.ceil(3.0 - idleSeconds)),
          });
        }
        const awayCtrlP = allPlayers.find((p) => p.team === 'away' && p.index === currentAwayActiveIdx);
        if (awayCtrlP) {
          setAwayActiveInfo({
            number: awayCtrlP.data.number,
            name: awayCtrlP.data.name,
            position: awayCtrlP.data.position,
          });
        }
      }

      // Draw real-time Bottom-Center Compact Translucent Pitch Radar (all 22 players + ball)
      const radarCanvas = radarCanvasRef.current;
      if (radarCanvas && !pausedRef.current && phaseRef.current !== 'HalfTime' && phaseRef.current !== 'FullTime' && phaseRef.current !== 'PenaltyShootout') {
        const ctx = radarCanvas.getContext('2d');
        if (ctx) {
          const W = radarCanvas.width;
          const H = radarCanvas.height;
          const padX = 14;
          const padY = 10;
          const pitchW = W - padX * 2;
          const pitchH = H - padY * 2;

          ctx.clearRect(0, 0, W, H);

          // Semi-transparent pitch turf stripes so gameplay remains visible behind radar edges
          const stripes = 8;
          const sw = pitchW / stripes;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(8, 36, 22, 0.46)' : 'rgba(12, 48, 30, 0.46)';
            ctx.fillRect(padX + i * sw, padY, sw + 0.5, pitchH);
          }

          // Pitch boundary & markings
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(padX, padY, pitchW, pitchH);

          // Halfway line & center circle
          const midX = padX + pitchW / 2;
          const midY = padY + pitchH / 2;
          ctx.beginPath();
          ctx.moveTo(midX, padY);
          ctx.lineTo(midX, padY + pitchH);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(midX, midY, (9.15 / (HALF_W * 2)) * pitchH, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath();
          ctx.arc(midX, midY, 2.5, 0, Math.PI * 2);
          ctx.fill();

          // Penalty areas & 6-yard boxes & goals (left = -HALF_L home, right = +HALF_L away)
          const penD = (16.5 / (HALF_L * 2)) * pitchW;
          const penH = (40.3 / (HALF_W * 2)) * pitchH;
          const sixD = (5.5 / (HALF_L * 2)) * pitchW;
          const sixH = (18.3 / (HALF_W * 2)) * pitchH;
          const goalH = (7.32 / (HALF_W * 2)) * pitchH;

          // Left penalty box + goal
          ctx.strokeRect(padX, midY - penH / 2, penD, penH);
          ctx.strokeRect(padX, midY - sixH / 2, sixD, sixH);
          ctx.strokeRect(padX - 6, midY - goalH / 2, 6, goalH);

          // Right penalty box + goal
          ctx.strokeRect(padX + pitchW - penD, midY - penH / 2, penD, penH);
          ctx.strokeRect(padX + pitchW - sixD, midY - sixH / 2, sixD, sixH);
          ctx.strokeRect(padX + pitchW, midY - goalH / 2, 6, goalH);

          // Helper: world (x, z) -> radar (rx, ry) matching Broadcast camera (-Z left, +Z right, +X top, -X bottom)
          const toRadarX = (z: number) =>
            padX + THREE.MathUtils.clamp((z + HALF_L) / (HALF_L * 2), -0.02, 1.02) * pitchW;
          const toRadarY = (x: number) =>
            padY + THREE.MathUtils.clamp((HALF_W - x) / (HALF_W * 2), -0.02, 1.02) * pitchH;

          const homeColor = homeKit.primary;
          const awayColor =
            awayKit.primary.toLowerCase() === homeKit.primary.toLowerCase()
              ? awayKit.secondary
              : awayKit.primary;

          // Draw non-controlled players first (away then home), then controlled players on top
          const drawPlayerDot = (p: SimPlayer, isHomeCtrl: boolean, isAwayCtrl: boolean) => {
            if (p.redCard) return;
            const rx = toRadarX(p.pos.z);
            const ry = toRadarY(p.pos.x);
            const isGk = p.index === 0;
            const fill = isGk
              ? p.team === 'home'
                ? homeTeam.kits.gk.primary
                : awayTeam.kits.gk.primary
              : p.team === 'home'
              ? homeColor
              : awayColor;

            if (isHomeCtrl) {
              // My controlled player golden halo + facing arrow
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.arc(rx, ry, 11.5, 0, Math.PI * 2);
              ctx.stroke();

              const dirX = Math.cos(p.rotY);
              const dirY = -Math.sin(p.rotY);
              ctx.fillStyle = '#fbbf24';
              ctx.beginPath();
              ctx.moveTo(rx + dirX * 15, ry + dirY * 15);
              ctx.lineTo(rx + dirX * 9 - dirY * 4.5, ry + dirY * 9 + dirX * 4.5);
              ctx.lineTo(rx + dirX * 9 + dirY * 4.5, ry + dirY * 9 - dirX * 4.5);
              ctx.closePath();
              ctx.fill();
            } else if (isAwayCtrl) {
              // Opponent active player ring
              ctx.strokeStyle = '#fb7185';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(rx, ry, 10.5, 0, Math.PI * 2);
              ctx.stroke();
            } else if (p.team === 'home' && doublePressPlayerIdx !== null && p.index === doublePressPlayerIdx) {
              // Second defender 2-man pressing halo
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(rx, ry, 10.5, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.fillStyle = fill;
            ctx.strokeStyle = p.team === 'home' ? '#ffffff' : '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            if (isGk) {
              ctx.rect(rx - 6, ry - 6, 12, 12);
            } else {
              ctx.arc(rx, ry, isHomeCtrl || isAwayCtrl ? 7.4 : 6.2, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.stroke();
          };

          allPlayers.forEach((p) => {
            const isHomeCtrl = p.team === 'home' && p.index === controlledHomeIdx;
            const isAwayCtrl = p.team === 'away' && p.index === currentAwayActiveIdx;
            if (!isHomeCtrl && !isAwayCtrl && p.team === 'away') drawPlayerDot(p, false, false);
          });
          allPlayers.forEach((p) => {
            const isHomeCtrl = p.team === 'home' && p.index === controlledHomeIdx;
            const isAwayCtrl = p.team === 'away' && p.index === currentAwayActiveIdx;
            if (!isHomeCtrl && !isAwayCtrl && p.team === 'home') drawPlayerDot(p, false, false);
          });
          allPlayers.forEach((p) => {
            const isAwayCtrl = p.team === 'away' && p.index === currentAwayActiveIdx;
            if (isAwayCtrl) drawPlayerDot(p, false, true);
          });
          allPlayers.forEach((p) => {
            const isHomeCtrl = p.team === 'home' && p.index === controlledHomeIdx;
            if (isHomeCtrl) drawPlayerDot(p, true, false);
          });

          // Draw football with bright contrast glow
          const bx = toRadarX(ball.pos.z);
          const by = toRadarY(ball.pos.x);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
          ctx.beginPath();
          ctx.arc(bx, by, 8.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#020617';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('click', onCanvasClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      playerRigs.forEach((rig) => rig.dispose());
      ballVisual.dispose();
      builtStadium.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [config, homeTeam, awayTeam, stadium]);

  const totalPoss = stats.homePossessionTicks + stats.awayPossessionTicks;
  const homePossPct = Math.round((stats.homePossessionTicks / totalPoss) * 100);
  const awayPossPct = 100 - homePossPct;

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    engineActionsRef.current.cancelAutoPilot();
    const rect = e.currentTarget.getBoundingClientRect();
    joystickOriginRef.current = {
      id: e.pointerId,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
    };
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = joystickOriginRef.current;
    if (!origin || e.pointerId !== origin.id) return;
    engineActionsRef.current.cancelAutoPilot();
    const maxR = 29 * settings.controls.joystickSize;
    const dx = e.clientX - origin.cx;
    const dy = e.clientY - origin.cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoystickKnob({ x: kx, y: ky });
    // Screen X = horizontal on screen, Screen Y = vertical up on screen (camera-aligned in tick)
    touchStateRef.current.moveX = (kx / maxR) * settings.controls.sensitivity;
    touchStateRef.current.moveZ = (-ky / maxR) * settings.controls.sensitivity;
  };

  const handleJoystickPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joystickOriginRef.current && e.pointerId !== joystickOriginRef.current.id) return;
    joystickOriginRef.current = null;
    setJoystickKnob({ x: 0, y: 0 });
    touchStateRef.current.moveX = 0;
    touchStateRef.current.moveZ = 0;
  };

  const handlePenaltyKickButton = () => {
    if (phase !== 'PenaltyShootout') return;
    const scored = Math.random() < 0.74;
    setPenaltyScore((prev) => {
      const nextHome = prev.turn === 'home' ? [...prev.home, scored ? 'scored' : 'missed'] : prev.home;
      const nextAway = prev.turn === 'away' ? [...prev.away, scored ? 'scored' : 'missed'] : prev.away;
      return {
        home: nextHome as Array<'scored' | 'missed'>,
        away: nextAway as Array<'scored' | 'missed'>,
        turn: prev.turn === 'home' ? 'away' : 'home',
        kickNum: prev.turn === 'away' ? prev.kickNum + 1 : prev.kickNum,
      };
    });
    audioEngine.playKick(0.9);
    if (scored) audioEngine.playGoalRoar();
    setBannerText(scored ? 'PENALTY SCORED!' : 'SAVED BY GOALKEEPER!');
    window.setTimeout(() => setBannerText(null), 1600);
  };

  const toggleMuteQuick = () => {
    const next = !mutedQuick;
    setMutedQuick(next);
    audioEngine.updateSettings({
      ...settings.audio,
      muted: { ...settings.audio.muted, master: next },
    });
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="relative w-full h-screen overflow-hidden bg-[#06090e] select-none">
      {/* Isolated WebGL Viewport Container */}
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6">
          <div className="max-w-md border border-slate-800 bg-slate-900 p-6 rounded-xl text-center">
            <h2 className="text-xl font-bold text-white mb-2">3D Renderer Unavailable</h2>
            <p className="text-sm text-slate-400 mb-4">{webglError}</p>
            <button
              onClick={onExitMatch}
              className="px-4 py-2 bg-emerald-500 text-slate-950 font-semibold rounded-lg"
            >
              {copy.preMatch.back}
            </button>
          </div>
        </div>
      )}

      {/* Top Broadcast Scoreboard, Tiny Tactic Button Next to Clock & Match Controls */}
      <div className="pointer-events-none absolute top-2.5 inset-x-3 z-20 flex items-start justify-between gap-2">
        <div className="pointer-events-auto relative flex items-center gap-1.5">
          <div className="flex items-center bg-[#0c111a]/88 border border-white/10 rounded-lg overflow-hidden shadow-lg">
            <div className="flex items-center px-2 py-1 border-e border-white/10 bg-slate-950/60">
              <img
                src="/assets/branding/egyptian_football_crest.png"
                alt="Logo"
                className="w-5 h-5 object-contain"
              />
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 border-e border-white/10">
              <span
                className="w-2 h-4 rounded-sm"
                style={{ backgroundColor: homeTeam.kits[config.homeKitSlot].primary }}
              />
              <span className="font-display text-sm sm:text-base font-bold tracking-wide text-white">
                {homeTeam.shortName}
              </span>
            </div>
            <div className="px-2.5 py-1 bg-emerald-500/15 font-mono-tabular text-base sm:text-lg font-bold text-white">
              {stats.homeGoals} - {stats.awayGoals}
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 border-s border-white/10">
              <span className="font-display text-sm sm:text-base font-bold tracking-wide text-white">
                {awayTeam.shortName}
              </span>
              <span
                className="w-2 h-4 rounded-sm"
                style={{ backgroundColor: awayTeam.kits[config.awayKitSlot].primary }}
              />
            </div>
            <div className="px-2.5 py-1.5 bg-slate-900/90 border-s border-white/10 font-mono-tabular text-xs font-semibold text-emerald-400">
              {phase === 'PenaltyShootout' ? 'PEN' : displayClock}
            </div>
          </div>

          {/* Very Compact Tactical System Button Next to Clock */}
          {!paused && phase !== 'HalfTime' && phase !== 'FullTime' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setTacticsMenuOpen((o) => !o)}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0c111a]/88 border border-emerald-400/35 text-[11px] font-bold text-emerald-300 hover:bg-slate-800 shadow-lg whitespace-nowrap"
              >
                <span>
                  {activeTactics === 'HighPress'
                    ? isRtl ? 'هجوم' : 'Attack'
                    : activeTactics === 'Counterattack'
                    ? isRtl ? 'المرتدة' : 'Counter'
                    : activeTactics === 'LowBlock' || activeTactics === 'Defensive'
                    ? isRtl ? 'دفاع' : 'Defense'
                    : isRtl ? 'استحواذ' : 'Possess'}
                </span>
                <ChevronDown className={`w-3 h-3 transition-transform ${tacticsMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {tacticsMenuOpen && (
                <div className="absolute top-full mt-1 start-0 z-30 min-w-[116px] bg-[#0c111a]/95 border border-white/15 rounded-lg p-1 shadow-2xl flex flex-col gap-0.5">
                  {(
                    [
                      ['HighPress', isRtl ? 'هجوم' : 'Attack'],
                      ['Counterattack', isRtl ? 'المرتدة' : 'Counter'],
                      ['Possession', isRtl ? 'استحواذ' : 'Possession'],
                      ['LowBlock', isRtl ? 'دفاع' : 'Defense'],
                    ] as const
                  ).map(([tactic, label]) => (
                    <button
                      key={tactic}
                      type="button"
                      onClick={() => {
                        setActiveTactics(tactic);
                        setTacticsMenuOpen(false);
                      }}
                      className={`text-start px-2.5 py-1.5 rounded text-xs font-bold whitespace-nowrap transition-colors ${
                        activeTactics === tactic
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top Quick Actions */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={() => {
              const nextIdx = (CAMERA_MODES.indexOf(cameraMode) + 1) % CAMERA_MODES.length;
              setCameraMode(CAMERA_MODES[nextIdx]);
            }}
            title={copy.hud.camera}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0c111a]/85 border border-white/10 text-[11px] font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{cameraMode}</span>
          </button>
          <button
            onClick={() => engineActionsRef.current.triggerReplay()}
            title={copy.hud.replay}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0c111a]/85 border border-white/10 text-[11px] font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{copy.hud.replay}</span>
          </button>
          <button
            onClick={toggleMuteQuick}
            aria-label="Toggle Sound"
            className="p-1.5 rounded-lg bg-[#0c111a]/85 border border-white/10 text-slate-200 hover:bg-slate-800"
          >
            {mutedQuick ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setPaused((p) => !p)}
            aria-label="Pause Match"
            className="p-1.5 rounded-lg bg-[#0c111a]/85 border border-white/10 text-slate-200 hover:bg-slate-800"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Commentary & Subtitles Bar */}
      {settings.accessibility.subtitles && (
        <div className="pointer-events-none absolute top-12 end-3 z-20 px-3 py-1 rounded-md bg-[#0c111a]/75 border border-white/10 text-[11px] text-slate-200 max-w-xs truncate">
          {commentaryLine}
        </div>
      )}

      {/* Event / Goal Banner */}
      {bannerText && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-30 px-7 py-2.5 rounded-lg bg-emerald-600/95 border border-emerald-300/40 shadow-2xl">
          <p className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-white uppercase">
            {bannerText}
          </p>
        </div>
      )}

      {/* Penalty Shootout HUD */}
      {phase === 'PenaltyShootout' && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-3 bg-[#0c111a]/92 border border-white/10 px-6 py-4 rounded-xl">
          <div className="flex items-center gap-6 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-300">{homeTeam.shortName}</span>
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={`w-3 h-3 rounded-full border border-white/25 ${
                    penaltyScore.home[i] === 'scored'
                      ? 'bg-emerald-400'
                      : penaltyScore.home[i] === 'missed'
                      ? 'bg-rose-500'
                      : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-300">{awayTeam.shortName}</span>
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={`w-3 h-3 rounded-full border border-white/25 ${
                    penaltyScore.away[i] === 'scored'
                      ? 'bg-emerald-400'
                      : penaltyScore.away[i] === 'missed'
                      ? 'bg-rose-500'
                      : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
          </div>
          <button
            onClick={handlePenaltyKickButton}
            className="px-5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400"
          >
            {copy.hud.strikePenalty} ({penaltyScore.turn.toUpperCase()})
          </button>
        </div>
      )}

      {/* Shot Power Meter */}
      {shotPowerUi > 0 && (
        <div className="pointer-events-none absolute bottom-32 left-1/2 -translate-x-1/2 z-20 w-40 bg-slate-950/85 border border-white/15 rounded-full p-0.5">
          <div
            className="h-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
            style={{ width: `${shotPowerUi}%` }}
          />
        </div>
      )}

      {/* Bottom-Center Compact Translucent Radar + My Player & Opponent Active Player Names Underneath */}
      {!paused && phase !== 'HalfTime' && phase !== 'FullTime' && phase !== 'PenaltyShootout' && (
        <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1">
          <div className="bg-[#060d0a]/42 backdrop-blur-[2px] border border-white/15 rounded-lg p-0.5 shadow-lg">
            <canvas
              ref={radarCanvasRef}
              width={440}
              height={260}
              className="block w-[132px] sm:w-[160px] h-[76px] sm:h-[92px] rounded-md"
            />
          </div>

          {/* Controlled Player Names (Mine & Opponent) Below Minimap */}
          <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] font-bold">
            <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#0c111a]/75 border border-white/15 text-white whitespace-nowrap max-w-[125px] truncate">
              <span
                className="w-2 h-2 rounded-full shrink-0 border border-white/60"
                style={{ backgroundColor: homeTeam.kits[config.homeKitSlot].primary }}
              />
              <span className="text-amber-300 font-mono-tabular">#{activePlayerInfo.number}</span>
              <span className="truncate">{activePlayerInfo.name}</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#0c111a]/75 border border-white/15 text-slate-200 whitespace-nowrap max-w-[125px] truncate">
              <span
                className="w-2 h-2 rounded-full shrink-0 border border-white/60"
                style={{ backgroundColor: awayTeam.kits[config.awayKitSlot].primary }}
              />
              <span className="text-rose-300 font-mono-tabular">#{awayActiveInfo.number}</span>
              <span className="truncate">{awayActiveInfo.name}</span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Desktop Keyboard Hint Strip (positioned to avoid radar overlap) */}
      {!settings.controls.showOnScreenTouch && !paused && phase !== 'HalfTime' && phase !== 'FullTime' && (
        <div className="pointer-events-none hidden lg:flex absolute bottom-2 end-3 z-20 items-center gap-2 px-3 py-1 rounded-lg bg-[#0c111a]/75 border border-white/10 text-[10px] text-slate-300 whitespace-nowrap">
          <span>{copy.hud.hints}</span>
        </div>
      )}

      {/* Compact, Translucent Context-Aware Touch Controls (Attack vs Defense) */}
      {settings.controls.showOnScreenTouch && !paused && phase !== 'HalfTime' && phase !== 'FullTime' && (
        <div className="absolute inset-0 pointer-events-none z-20 touch-none-select">
          {/* Compact 360° Analog Joystick with Attached 3s Idle Auto-Play Badge */}
          <div className="absolute bottom-3.5 left-4 flex flex-col items-center">
            <div
              className={`pointer-events-none mb-1 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border backdrop-blur-xs ${
                activePlayerInfo.autoPilot
                  ? 'bg-amber-500/80 border-amber-300 text-slate-950'
                  : 'bg-[#0c111a]/55 border-white/15 text-slate-300'
              }`}
            >
              <Zap className="w-2.5 h-2.5" />
              <span>
                {activePlayerInfo.autoPilot
                  ? isRtl ? 'تلقائي نشط' : 'AUTO ON'
                  : isRtl
                  ? `يدوي (${activePlayerInfo.idleRemainSec}ث)`
                  : `MANUAL (${activePlayerInfo.idleRemainSec}s)`}
              </span>
            </div>

            <div
              onPointerDown={handleJoystickPointerDown}
              onPointerMove={handleJoystickPointerMove}
              onPointerUp={handleJoystickPointerEnd}
              onPointerCancel={handleJoystickPointerEnd}
              style={{
                width: `${82 * settings.controls.joystickSize}px`,
                height: `${82 * settings.controls.joystickSize}px`,
                opacity: Math.min(0.75, settings.controls.buttonOpacity * 0.85),
                touchAction: 'none',
              }}
              className="pointer-events-auto rounded-full border border-white/30 bg-slate-950/28 backdrop-blur-[1px] flex items-center justify-center shadow-inner"
            >
              <div
                style={{ transform: `translate(${joystickKnob.x}px, ${joystickKnob.y}px)` }}
                className="w-8 h-8 rounded-full bg-emerald-400/55 border border-white/65 shadow pointer-events-none"
              />
            </div>
          </div>

          {/* Compact Translucent Right Context-Aware Action Buttons:
              - With Ball: PASS / THRU / SHOOT / SPRINT
              - Without Ball: SWITCH (Pass slot) / PRESS x2 (Thru slot) / TACKLE (Shoot slot) / SPRINT */}
          {(homeHasPossession
            ? ([
                { key: 'shoot', label: isRtl ? 'تسديد' : 'SHOOT', color: 'bg-rose-500/45', action: () => { touchStateRef.current.shoot = true; } },
                { key: 'pass', label: isRtl ? 'تمرير' : 'PASS', color: 'bg-emerald-500/45', action: () => { touchStateRef.current.pass = true; } },
                { key: 'through', label: isRtl ? 'بينية' : 'THRU', color: 'bg-sky-500/45', action: () => { touchStateRef.current.through = true; } },
                { key: 'sprint', label: isRtl ? 'جري' : 'RUN', color: 'bg-amber-500/45', holdType: 'sprint' as const },
              ] as const)
            : ([
                { key: 'shoot', label: isRtl ? 'قطع' : 'TACKLE', color: 'bg-orange-500/45', action: () => { touchStateRef.current.tackle = true; } },
                { key: 'pass', label: isRtl ? 'تبديل' : 'SWITCH', color: 'bg-emerald-500/45', action: () => { touchStateRef.current.switchPlayer = true; } },
                { key: 'through', label: isRtl ? 'ضغط ×2' : 'PRESS ×2', color: 'bg-sky-500/45', holdType: 'doublePress' as const },
                { key: 'sprint', label: isRtl ? 'جري' : 'RUN', color: 'bg-amber-500/45', holdType: 'sprint' as const },
              ] as const)
          ).map((btn) => {
            const rect = settings.controls.buttons[btn.key];
            const size = 41 * settings.controls.buttonSize * (rect?.scale || 1);
            return (
              <button
                key={`${homeHasPossession ? 'att' : 'def'}-${btn.key}`}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  engineActionsRef.current.cancelAutoPilot();
                  if ('holdType' in btn) {
                    if (btn.holdType === 'sprint') touchStateRef.current.sprint = true;
                    if (btn.holdType === 'doublePress') touchStateRef.current.doublePress = true;
                  } else if ('action' in btn && btn.action) {
                    btn.action();
                  }
                }}
                onPointerUp={() => {
                  if ('holdType' in btn) {
                    if (btn.holdType === 'sprint') touchStateRef.current.sprint = false;
                    if (btn.holdType === 'doublePress') touchStateRef.current.doublePress = false;
                  }
                }}
                onPointerCancel={() => {
                  if ('holdType' in btn) {
                    if (btn.holdType === 'sprint') touchStateRef.current.sprint = false;
                    if (btn.holdType === 'doublePress') touchStateRef.current.doublePress = false;
                  }
                }}
                onPointerLeave={() => {
                  if ('holdType' in btn) {
                    if (btn.holdType === 'sprint') touchStateRef.current.sprint = false;
                    if (btn.holdType === 'doublePress') touchStateRef.current.doublePress = false;
                  }
                }}
                style={{
                  left: `${rect.xPercent}%`,
                  top: `${rect.yPercent}%`,
                  width: `${size}px`,
                  height: `${size}px`,
                  opacity: Math.min(0.76, settings.controls.buttonOpacity * 0.85),
                  transform: 'translate(-50%, -50%)',
                  touchAction: 'none',
                }}
                className={`pointer-events-auto absolute rounded-full ${btn.color} backdrop-blur-[1px] border border-white/40 text-[10px] font-extrabold text-white flex items-center justify-center shadow-md active:scale-95`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Half-Time / Full-Time / Pause Overlay */}
      {(paused || phase === 'HalfTime' || phase === 'FullTime') && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4">
          <div className="w-full max-w-xl bg-[#0e1420] border border-white/12 rounded-xl p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/branding/egyptian_football_crest.png"
                  alt="Egyptian Football"
                  className="w-11 h-11 object-contain"
                />
                <div>
                  <p className="text-xs text-emerald-400 font-semibold">
                    {stadium.name} · {copy.studioCredit}
                  </p>
                  <h2 className="font-display text-3xl font-bold text-white">
                    {phase === 'HalfTime'
                      ? copy.hud.halfTime
                      : phase === 'FullTime'
                      ? copy.hud.fullTime
                      : copy.hud.paused}
                  </h2>
                </div>
              </div>
              <div className="font-mono-tabular text-3xl font-bold text-white">
                {homeTeam.shortName} {stats.homeGoals} - {stats.awayGoals} {awayTeam.shortName}
              </div>
            </div>

            {/* Live Match Statistics */}
            <div className="space-y-2.5 mb-6 text-sm">
              {[
                [copy.hud.possession, `${homePossPct}%`, `${awayPossPct}%`],
                [copy.hud.shots, `${stats.homeShots} (${stats.homeShotsOnTarget})`, `${stats.awayShots} (${stats.awayShotsOnTarget})`],
                [copy.hud.xg, stats.homeXG.toFixed(2), stats.awayXG.toFixed(2)],
                [copy.hud.passes, String(stats.homePasses), String(stats.awayPasses)],
                [copy.hud.corners, String(stats.homeCorners), String(stats.awayCorners)],
                [copy.hud.foulsCards, `${stats.homeFouls} / ${stats.homeYellowCards}`, `${stats.awayFouls} / ${stats.awayYellowCards}`],
              ].map(([label, hVal, aVal]) => (
                <div key={label} className="grid grid-cols-3 items-center py-1.5 border-b border-white/5 tabular-nums">
                  <span className="font-semibold text-white">{hVal}</span>
                  <span className="text-center text-xs text-slate-400">{label}</span>
                  <span className="font-semibold text-white text-end">{aVal}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {phase === 'HalfTime' && (
                <button
                  onClick={() => engineActionsRef.current.startSecondHalf()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400"
                >
                  <Play className="w-4 h-4" />
                  <span>{copy.hud.startSecondHalf}</span>
                </button>
              )}
              {paused && phase !== 'HalfTime' && phase !== 'FullTime' && (
                <button
                  onClick={() => setPaused(false)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400"
                >
                  <Play className="w-4 h-4" />
                  <span>{copy.hud.resume}</span>
                </button>
              )}
              <button
                onClick={() => engineActionsRef.current.restart()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 text-sm font-medium hover:bg-slate-700"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{copy.hud.restart}</span>
              </button>
              <button
                onClick={onOpenSettings}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 text-slate-200 text-sm font-medium hover:bg-slate-700"
              >
                <SettingsIcon className="w-4 h-4" />
                <span>{copy.hud.settings}</span>
              </button>
              <button
                onClick={() => {
                  onMatchFinished(stats, events);
                  onExitMatch();
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600/90 text-white text-sm font-medium hover:bg-rose-500"
              >
                <LogOut className="w-4 h-4" />
                <span>{copy.hud.quit}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
