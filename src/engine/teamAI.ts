import * as THREE from 'three';
import { FORMATION_LAYOUTS } from '../data/worldDatabase';
import type { MatchConfig, TeamData } from '../types/football';
import type { BallState } from './footballPhysics';
import { HALF_L, HALF_W } from './stadiumBuilder';
import type { DifficultyProfile, SimPlayer } from './goalkeeperAI';

export function createTeamSimPlayers(
  team: TeamData,
  side: 'home' | 'away'
): SimPlayer[] {
  const layout = FORMATION_LAYOUTS[team.formation] || FORMATION_LAYOUTS['4-3-3'];
  const zFlip = side === 'home' ? 1 : -1;

  return team.players.slice(0, 11).map((pdata, idx) => {
    const slot = layout[idx] || { pos: pdata.position, x: 0, z: -0.5 };
    const startX = slot.x * (HALF_W * 0.85) * zFlip;
    // Place inside own half for kickoff
    const rawZ = slot.z * (HALF_L * 0.88);
    const startZ = Math.min(-1.5, rawZ) * zFlip;

    return {
      id: pdata.id,
      team: side,
      index: idx,
      data: pdata,
      pos: new THREE.Vector3(startX, 0, startZ),
      vel: new THREE.Vector3(),
      rotY: side === 'home' ? 0 : Math.PI,
      stamina: 100,
      pose: idx === 0 ? 'gkReady' : 'idle',
      phase: idx * 0.7,
      kickTimer: 0,
      tackleTimer: 0,
      diveTimer: 0,
      diveDir: 0,
      yellowCards: 0,
      redCard: false,
      reactionCooldown: 0,
      aiAnchor: new THREE.Vector3(startX, 0, startZ),
    };
  });
}

export function resetPlayersForKickoff(players: SimPlayer[], kickoffTeam: 'home' | 'away', teamHome: TeamData, teamAway: TeamData) {
  const homeLayout = FORMATION_LAYOUTS[teamHome.formation] || FORMATION_LAYOUTS['4-3-3'];
  const awayLayout = FORMATION_LAYOUTS[teamAway.formation] || FORMATION_LAYOUTS['4-3-3'];

  players.forEach((p) => {
    if (p.redCard) return;
    const isHome = p.team === 'home';
    const layout = isHome ? homeLayout : awayLayout;
    const slot = layout[p.index] || { pos: p.data.position, x: 0, z: -0.5 };
    const zFlip = isHome ? 1 : -1;

    if (p.index === 9 && p.team === kickoffTeam) {
      p.pos.set(0, 0, isHome ? -0.8 : 0.8);
    } else {
      const px = slot.x * (HALF_W * 0.78) * zFlip;
      const pz = Math.min(-2.5, slot.z * (HALF_L * 0.76)) * zFlip;
      p.pos.set(px, 0, pz);
    }
    p.vel.set(0, 0, 0);
    p.rotY = isHome ? 0 : Math.PI;
    p.pose = p.index === 0 ? 'gkReady' : 'idle';
    p.diveTimer = 0;
    p.tackleTimer = 0;
    p.kickTimer = 0;
  });
}

export interface PlayerIntent {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  pass: boolean;
  through: boolean;
  shoot: boolean;
  skill: boolean;
  tackle: boolean;
  shotCharge: number; // 0..1
}

export interface AIUpdateActions {
  kickedBy: SimPlayer | null;
  kickPower: number;
  isShot: boolean;
  isPass: boolean;
  foulCommittedBy: SimPlayer | null;
  foulVictim: SimPlayer | null;
}

const _tmpDir = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

export function updateOutfieldAndTeams(
  players: SimPlayer[],
  ball: BallState,
  controlledHomeIdx: number,
  controlledAwayIdx: number | null,
  humanIntent: PlayerIntent,
  awayHumanIntent: PlayerIntent | null,
  homeTeam: TeamData,
  awayTeam: TeamData,
  difficulty: DifficultyProfile,
  config: MatchConfig,
  passAssist: 'Assisted' | 'Semi' | 'Manual',
  dt: number,
  humanAutoPilot = false
): AIUpdateActions {
  const actions: AIUpdateActions = {
    kickedBy: null,
    kickPower: 0,
    isShot: false,
    isPass: false,
    foulCommittedBy: null,
    foulVictim: null,
  };

  // Identify closest player to ball per team (for pressing / chasing)
  let closestHomeIdx = -1;
  let closestHomeDist = 999;
  let closestAwayIdx = -1;
  let closestAwayDist = 999;

  players.forEach((p) => {
    if (p.index === 0 || p.redCard) return;
    const d = p.pos.distanceTo(ball.pos);
    if (p.team === 'home' && d < closestHomeDist) {
      closestHomeDist = d;
      closestHomeIdx = p.index;
    } else if (p.team === 'away' && d < closestAwayDist) {
      closestAwayDist = d;
      closestAwayIdx = p.index;
    }
  });

  const homeHasBall = ball.lastTouchTeam === 'home' && closestHomeDist < closestAwayDist + 1.5;
  const awayHasBall = ball.lastTouchTeam === 'away' && closestAwayDist < closestHomeDist + 1.5;

  players.forEach((p) => {
    if (p.index === 0 || p.redCard) return;

    p.kickTimer = Math.max(0, p.kickTimer - dt);
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    p.reactionCooldown = Math.max(0, p.reactionCooldown - dt);

    const isHome = p.team === 'home';
    const teamData = isHome ? homeTeam : awayTeam;
    const layout = FORMATION_LAYOUTS[teamData.formation] || FORMATION_LAYOUTS['4-3-3'];
    const slot = layout[p.index] || { pos: p.data.position, x: 0, z: 0 };
    const attackDir = isHome ? 1 : -1;

    const isHumanHome = !humanAutoPilot && isHome && p.index === controlledHomeIdx;
    const isHumanAway = !isHome && controlledAwayIdx !== null && p.index === controlledAwayIdx;

    const paceFactor = 0.84 + (p.data.attributes.pace / 100) * 0.34;
    const baseMaxSpeed = 6.9 * paceFactor;
    const sprintMaxSpeed = 9.45 * paceFactor;

    const distToBall = Math.hypot(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);

    if (p.tackleTimer > 0) {
      // Sliding tackle deceleration
      p.vel.multiplyScalar(Math.max(0, 1 - 2.6 * dt));
      p.pos.addScaledVector(p.vel, dt);
      p.pose = 'tackle';
      // Check ball steal or foul on opponent carrier
      if (distToBall < 1.25 && ball.pos.y < 1.0) {
        ball.vel.set(Math.sin(p.rotY) * 9, 0.8, Math.cos(p.rotY) * 9);
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayerIndex = p.index;
      } else if (config.fouls) {
        const opp = players.find(
          (o) =>
            o.team !== p.team &&
            !o.redCard &&
            o.pos.distanceTo(p.pos) < 1.05 &&
            o.pos.distanceTo(ball.pos) < 1.8
        );
        if (opp && distToBall > 1.35 && Math.random() < 0.08) {
          actions.foulCommittedBy = p;
          actions.foulVictim = opp;
        }
      }
      return;
    }

    if (isHumanHome || isHumanAway) {
      const intent = isHumanHome ? humanIntent : awayHumanIntent!;
      const mag = Math.hypot(intent.moveX, intent.moveZ);
      const sprinting = intent.sprint && p.stamina > 8;
      if (sprinting && mag > 0.1) p.stamina = Math.max(0, p.stamina - 14 * dt);
      else p.stamina = Math.min(100, p.stamina + 7 * dt);

      const topSpeed = sprinting ? sprintMaxSpeed : baseMaxSpeed;
      if (mag > 0.08) {
        const nx = intent.moveX / mag;
        const nz = intent.moveZ / mag;
        const targetVx = nx * topSpeed * Math.min(1, mag);
        const targetVz = nz * topSpeed * Math.min(1, mag);
        p.vel.x = THREE.MathUtils.lerp(p.vel.x, targetVx, Math.min(1, 10 * dt));
        p.vel.z = THREE.MathUtils.lerp(p.vel.z, targetVz, Math.min(1, 10 * dt));
        const targetRot = Math.atan2(nx, nz);
        let diff = targetRot - p.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.rotY += diff * Math.min(1, 12 * dt);
      } else {
        p.vel.multiplyScalar(Math.max(0, 1 - 11 * dt));
      }

      p.pos.addScaledVector(p.vel, dt);

      // Dribble control if close to ball
      if (distToBall < 1.05 && ball.pos.y < 1.1 && p.kickTimer <= 0) {
        const leadDist = 0.72;
        const targetBx = p.pos.x + Math.sin(p.rotY) * leadDist;
        const targetBz = p.pos.z + Math.cos(p.rotY) * leadDist;
        ball.pos.x = THREE.MathUtils.lerp(ball.pos.x, targetBx, Math.min(1, 14 * dt));
        ball.pos.z = THREE.MathUtils.lerp(ball.pos.z, targetBz, Math.min(1, 14 * dt));
        ball.vel.x = p.vel.x * 1.06;
        ball.vel.z = p.vel.z * 1.06;
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayerIndex = p.index;
      }

      // Skill move burst (step-over / speed flick)
      if (intent.skill && p.stamina > 12) {
        p.stamina -= 10;
        p.vel.x += Math.sin(p.rotY) * 4.5;
        p.vel.z += Math.cos(p.rotY) * 4.5;
      }

      // Slide Tackle
      if (intent.tackle && distToBall > 1.15) {
        p.tackleTimer = 0.42;
        p.vel.set(Math.sin(p.rotY) * 11.5, 0, Math.cos(p.rotY) * 11.5);
        p.pose = 'tackle';
        return;
      }

      // Passing / Through / Shooting when in reach of ball
      if (distToBall < 1.75 && ball.pos.y < 1.5 && p.kickTimer <= 0) {
        if (intent.shoot) {
          const goalZ = isHome ? HALF_L : -HALF_L;
          const aimOffset = intent.moveX * 3.1;
          _tmpDir.set(aimOffset - ball.pos.x, 0, goalZ - ball.pos.z).normalize();
          const pwr = 23 + intent.shotCharge * 14;
          const loft = 2.6 + intent.shotCharge * 4.2;
          ball.vel.set(_tmpDir.x * pwr, loft, _tmpDir.z * pwr);
          // Apply subtle curve spin based on preferred foot & lateral input
          ball.spin.set(0, (p.data.preferredFoot === 'Right' ? -1 : 1) * 5.5 + intent.moveX * 4, 0);
          ball.lastTouchTeam = p.team;
          ball.lastTouchPlayerIndex = p.index;
          p.kickTimer = 0.28;
          actions.kickedBy = p;
          actions.kickPower = 0.65 + intent.shotCharge * 0.35;
          actions.isShot = true;
        } else if (intent.pass || intent.through) {
          const lookX = Math.sin(p.rotY);
          const lookZ = Math.cos(p.rotY);
          const mates = players.filter((m) => m.team === p.team && m.index !== p.index && !m.redCard);
          let bestMate: SimPlayer | null = null;
          let bestScore = -999;

          mates.forEach((m) => {
            const dx = m.pos.x - p.pos.x;
            const dz = m.pos.z - p.pos.z;
            const d = Math.hypot(dx, dz) || 1;
            const dot = (dx / d) * lookX + (dz / d) * lookZ;
            const score = dot * 2.2 - d * 0.018;
            if (score > bestScore) {
              bestScore = score;
              bestMate = m;
            }
          });

          if (bestMate && passAssist !== 'Manual') {
            const m = bestMate as SimPlayer;
            const lead = intent.through ? 1.15 : 0.45;
            const tx = m.pos.x + m.vel.x * lead;
            const tz = m.pos.z + m.vel.z * lead;
            _tmpDir.set(tx - ball.pos.x, 0, tz - ball.pos.z);
            const dist = _tmpDir.length() || 1;
            _tmpDir.normalize();
            const spd = THREE.MathUtils.clamp(dist * (intent.through ? 0.92 : 0.82), 11, 25);
            ball.vel.set(_tmpDir.x * spd, intent.through ? 2.4 : 0.7, _tmpDir.z * spd);
          } else {
            const spd = intent.through ? 21 : 16;
            ball.vel.set(lookX * spd, intent.through ? 2.2 : 0.5, lookZ * spd);
          }
          ball.spin.set(0, 0, 0);
          ball.lastTouchTeam = p.team;
          ball.lastTouchPlayerIndex = p.index;
          p.kickTimer = 0.28;
          actions.kickedBy = p;
          actions.kickPower = 0.55;
          actions.isPass = true;
        }
      }
    } else {
      // Intelligent Tactical AI Player
      const hasBallTeam = isHome ? homeHasBall : awayHasBall;
      const isChaser = isHome ? p.index === closestHomeIdx : p.index === closestAwayIdx;

      // Compute dynamic tactical anchor based on formation + ball position + tactical style
      let tactShiftZ = 0;
      let tactSpreadX = 1.0;
      if (teamData.tactics === 'HighPress') tactShiftZ = 9 * attackDir;
      else if (teamData.tactics === 'LowBlock' || teamData.tactics === 'Defensive') tactShiftZ = -8 * attackDir;
      else if (teamData.tactics === 'Counterattack' && hasBallTeam) tactShiftZ = 11 * attackDir;
      else if (teamData.tactics === 'WideAttack') {
        tactSpreadX = 1.24;
        tactShiftZ = 4 * attackDir;
      } else if (teamData.tactics === 'Possession') {
        tactSpreadX = 0.88;
        tactShiftZ = 2 * attackDir;
      }

      const ballShiftZ = ball.pos.z * 0.42;
      const ballShiftX = ball.pos.x * 0.28;
      const anchorX = THREE.MathUtils.clamp(
        slot.x * (HALF_W * 0.85 * tactSpreadX) * attackDir + ballShiftX,
        -HALF_W + 2,
        HALF_W - 2
      );
      const anchorZ = THREE.MathUtils.clamp(
        slot.z * (HALF_L * 0.78) * attackDir + ballShiftZ + tactShiftZ,
        -HALF_L + 4,
        HALF_L - 4
      );
      p.aiAnchor.set(anchorX, 0, anchorZ);

      const pressChance = isHome ? 0.85 : difficulty.pressIntensity;
      if (isChaser && (!hasBallTeam || distToBall < 14) && Math.random() < pressChance + 0.25) {
        _targetPos.copy(ball.pos);
      } else {
        _targetPos.copy(p.aiAnchor);
      }

      const dx = _targetPos.x - p.pos.x;
      const dz = _targetPos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.6) {
        const nx = dx / dist;
        const nz = dz / dist;
        const aiSpeed = isChaser ? baseMaxSpeed * 1.08 : baseMaxSpeed * 0.86;
        p.vel.x = THREE.MathUtils.lerp(p.vel.x, nx * aiSpeed, Math.min(1, 7 * dt));
        p.vel.z = THREE.MathUtils.lerp(p.vel.z, nz * aiSpeed, Math.min(1, 7 * dt));
        p.rotY = Math.atan2(nx, nz);
      } else {
        p.vel.multiplyScalar(Math.max(0, 1 - 8 * dt));
        p.rotY = Math.atan2(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z);
      }
      p.pos.addScaledVector(p.vel, dt);

      // AI ball interaction (dribble, pass, or shoot)
      if (distToBall < 1.25 && ball.pos.y < 1.3 && p.kickTimer <= 0 && p.reactionCooldown <= 0) {
        const oppGoalZ = isHome ? HALF_L : -HALF_L;
        const distToGoal = Math.hypot(ball.pos.x, oppGoalZ - ball.pos.z);

        // Shoot if in realistic shooting range!
        if (distToGoal < 26 && Math.random() < 0.35 + (isHome ? 0.2 : difficulty.decisionRate * 0.45)) {
          const err = isHome ? 0.08 : difficulty.shotErrorRad;
          const aimX = (Math.random() - 0.5) * 5.8 + (Math.random() - 0.5) * err * 16;
          _tmpDir.set(aimX - ball.pos.x, 0, oppGoalZ - ball.pos.z).normalize();
          const pwr = 22 + Math.random() * 8;
          ball.vel.set(_tmpDir.x * pwr, 2.5 + Math.random() * 2.8, _tmpDir.z * pwr);
          ball.spin.set(0, (Math.random() - 0.5) * 7, 0);
          ball.lastTouchTeam = p.team;
          ball.lastTouchPlayerIndex = p.index;
          p.kickTimer = 0.35;
          p.reactionCooldown = difficulty.reactionDelay + 0.15;
          actions.kickedBy = p;
          actions.kickPower = 0.8;
          actions.isShot = true;
        } else {
          // Look for progressive forward teammate pass
          const mates = players.filter(
            (m) =>
              m.team === p.team &&
              m.index !== p.index &&
              !m.redCard &&
              (m.pos.z - p.pos.z) * attackDir > 2.5
          );
          if (mates.length > 0 && Math.random() < 0.48) {
            const mate = mates[Math.floor(Math.random() * mates.length)];
            const err = isHome ? 0.06 : difficulty.passErrorRad;
            _tmpDir.set(
              mate.pos.x - ball.pos.x + (Math.random() - 0.5) * err * 12,
              0,
              mate.pos.z - ball.pos.z + (Math.random() - 0.5) * err * 12
            );
            const d = _tmpDir.length() || 1;
            _tmpDir.normalize();
            const spd = THREE.MathUtils.clamp(d * 0.85, 11, 22);
            ball.vel.set(_tmpDir.x * spd, 0.8, _tmpDir.z * spd);
            ball.lastTouchTeam = p.team;
            ball.lastTouchPlayerIndex = p.index;
            p.kickTimer = 0.35;
            p.reactionCooldown = difficulty.reactionDelay + 0.12;
            actions.kickedBy = p;
            actions.kickPower = 0.55;
            actions.isPass = true;
          } else {
            // Dribble forward toward opponent goal
            _tmpDir.set(0 - p.pos.x, 0, oppGoalZ - p.pos.z).normalize();
            p.rotY = Math.atan2(_tmpDir.x, _tmpDir.z);
            ball.vel.set(_tmpDir.x * 8.2, 0.15, _tmpDir.z * 8.2);
            ball.lastTouchTeam = p.team;
            ball.lastTouchPlayerIndex = p.index;
            p.reactionCooldown = 0.12;
          }
        }
      }
    }

    // Keep players inside stadium runoff
    p.pos.x = THREE.MathUtils.clamp(p.pos.x, -HALF_W - 2.5, HALF_W + 2.5);
    p.pos.z = THREE.MathUtils.clamp(p.pos.z, -HALF_L - 2.5, HALF_L + 2.5);

    const spd = Math.hypot(p.vel.x, p.vel.z);
    p.phase += dt * (2.2 + spd * 1.45);
    p.pose = distToBall < 1.3 && spd > 1.2 ? 'dribble' : spd > 0.35 ? 'run' : 'idle';
  });

  return actions;
}
