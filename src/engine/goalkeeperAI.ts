import * as THREE from 'three';
import type { DifficultyLevel, PlayerData } from '../types/football';
import type { BallState } from './footballPhysics';
import type { PlayerActionPose } from './playerMeshBuilder';
import { GOAL_HEIGHT, GOAL_WIDTH, HALF_L } from './stadiumBuilder';

export interface SimPlayer {
  id: string;
  team: 'home' | 'away';
  index: number;
  data: PlayerData;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotY: number;
  stamina: number;
  pose: PlayerActionPose;
  phase: number;
  kickTimer: number;
  tackleTimer: number;
  diveTimer: number;
  diveDir: -1 | 0 | 1;
  yellowCards: number;
  redCard: boolean;
  reactionCooldown: number;
  aiAnchor: THREE.Vector3;
}

export interface DifficultyProfile {
  reactionDelay: number;
  passErrorRad: number;
  shotErrorRad: number;
  gkAnticipation: number;
  gkReachBonus: number;
  pressIntensity: number;
  decisionRate: number;
}

export function getDifficultyProfile(level: DifficultyLevel): DifficultyProfile {
  switch (level) {
    case 'Beginner':
      return {
        reactionDelay: 0.42,
        passErrorRad: 0.24,
        shotErrorRad: 0.28,
        gkAnticipation: 0.35,
        gkReachBonus: -0.25,
        pressIntensity: 0.35,
        decisionRate: 0.55,
      };
    case 'Amateur':
      return {
        reactionDelay: 0.3,
        passErrorRad: 0.17,
        shotErrorRad: 0.2,
        gkAnticipation: 0.5,
        gkReachBonus: -0.1,
        pressIntensity: 0.5,
        decisionRate: 0.68,
      };
    case 'SemiPro':
      return {
        reactionDelay: 0.22,
        passErrorRad: 0.12,
        shotErrorRad: 0.14,
        gkAnticipation: 0.65,
        gkReachBonus: 0.0,
        pressIntensity: 0.65,
        decisionRate: 0.78,
      };
    case 'Professional':
      return {
        reactionDelay: 0.15,
        passErrorRad: 0.08,
        shotErrorRad: 0.1,
        gkAnticipation: 0.78,
        gkReachBonus: 0.1,
        pressIntensity: 0.78,
        decisionRate: 0.88,
      };
    case 'WorldClass':
      return {
        reactionDelay: 0.09,
        passErrorRad: 0.045,
        shotErrorRad: 0.06,
        gkAnticipation: 0.9,
        gkReachBonus: 0.22,
        pressIntensity: 0.9,
        decisionRate: 0.95,
      };
    case 'Legendary':
      return {
        reactionDelay: 0.05,
        passErrorRad: 0.02,
        shotErrorRad: 0.035,
        gkAnticipation: 0.98,
        gkReachBonus: 0.32,
        pressIntensity: 1.0,
        decisionRate: 1.0,
      };
  }
}

export interface GkUpdateResult {
  saved: boolean;
  caught: boolean;
  parried: boolean;
}

export function updateGoalkeeperAI(
  gk: SimPlayer,
  ball: BallState,
  difficulty: DifficultyProfile,
  allPlayers: SimPlayer[],
  dt: number
): GkUpdateResult {
  const result: GkUpdateResult = { saved: false, caught: false, parried: false };
  if (gk.redCard) return result;

  const isHome = gk.team === 'home';
  const goalZ = isHome ? -HALF_L : HALF_L;
  const pitchDir = isHome ? 1 : -1;
  const gkSkill = (gk.data.attributes.goalkeeping || 78) / 100;

  // Recovering from a dive
  if (gk.diveTimer > 0) {
    gk.diveTimer = Math.max(0, gk.diveTimer - dt);
    gk.vel.multiplyScalar(Math.max(0, 1 - 3.2 * dt));
    gk.pos.addScaledVector(gk.vel, dt);
    gk.pose = gk.diveDir < 0 ? 'gkDiveLeft' : 'gkDiveRight';
    if (gk.diveTimer <= 0.1) gk.pose = 'gkReady';
  } else {
    // Predict shot trajectory toward our goal line
    const movingTowardGoal = isHome ? ball.vel.z < -4.0 : ball.vel.z > 4.0;
    let predictedX = ball.pos.x;
    let timeToLine = 99;

    if (movingTowardGoal && Math.abs(ball.vel.z) > 0.5) {
      timeToLine = (goalZ - ball.pos.z) / ball.vel.z;
      if (timeToLine > 0 && timeToLine < 1.65) {
        const rawPredX = ball.pos.x + ball.vel.x * timeToLine;
        // Blend prediction accuracy by difficulty + GK anticipation
        const accuracy = difficulty.gkAnticipation * (0.75 + gkSkill * 0.25);
        predictedX = THREE.MathUtils.lerp(ball.pos.x, rawPredX, accuracy);
      }
    }

    // Check if an uncontested through-ball enters penalty box -> rush out!
    const distBallToGoal = Math.hypot(ball.pos.x, ball.pos.z - goalZ);
    const closestOutfielderDist = allPlayers
      .filter((p) => p.index !== 0 && !p.redCard)
      .reduce((minD, p) => Math.min(minD, p.pos.distanceTo(ball.pos)), 999);

    const shouldRush =
      distBallToGoal < 16.5 &&
      closestOutfielderDist > gk.pos.distanceTo(ball.pos) + 1.5 &&
      ball.vel.length() < 12;

    if (shouldRush) {
      const dirX = ball.pos.x - gk.pos.x;
      const dirZ = ball.pos.z - gk.pos.z;
      const d = Math.hypot(dirX, dirZ) || 1;
      const rushSpeed = 7.4;
      gk.vel.set((dirX / d) * rushSpeed, 0, (dirZ / d) * rushSpeed);
      gk.pos.addScaledVector(gk.vel, dt);
      gk.rotY = Math.atan2(dirX, dirZ);
      gk.pose = 'run';
    } else if (movingTowardGoal && timeToLine > 0 && timeToLine < 0.72 && Math.abs(predictedX) < GOAL_WIDTH * 0.72) {
      // Trigger diving save!
      const dx = predictedX - gk.pos.x;
      if (Math.abs(dx) > 0.85 && gk.reactionCooldown <= 0) {
        gk.diveDir = dx < 0 ? -1 : 1;
        gk.diveTimer = 0.75;
        gk.reactionCooldown = difficulty.reactionDelay;
        const diveSpeed = 6.8 + gkSkill * 2.4 + difficulty.gkReachBonus * 2;
        gk.vel.set(Math.sign(dx) * diveSpeed, 0, 0);
        gk.pose = gk.diveDir < 0 ? 'gkDiveLeft' : 'gkDiveRight';
      } else {
        const targetX = THREE.MathUtils.clamp(predictedX, -GOAL_WIDTH * 0.48, GOAL_WIDTH * 0.48);
        const step = Math.sign(targetX - gk.pos.x) * Math.min(Math.abs(targetX - gk.pos.x), 7.2 * dt);
        gk.pos.x += step;
        gk.vel.set(step / Math.max(dt, 0.001), 0, 0);
        gk.pose = 'gkReady';
      }
    } else {
      // Bisector positioning on goal arc
      const targetX = THREE.MathUtils.clamp(ball.pos.x * 0.36, -GOAL_WIDTH * 0.44, GOAL_WIDTH * 0.44);
      const advance = THREE.MathUtils.clamp(1.2 + (22 - Math.min(22, distBallToGoal)) * 0.14, 1.0, 4.2);
      const targetZ = goalZ + pitchDir * advance;
      const dx = targetX - gk.pos.x;
      const dz = targetZ - gk.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.15) {
        const moveSpd = Math.min(5.6, dist * 4.5);
        gk.vel.set((dx / dist) * moveSpd, 0, (dz / dist) * moveSpd);
        gk.pos.addScaledVector(gk.vel, dt);
      } else {
        gk.vel.set(0, 0, 0);
      }
      gk.rotY = Math.atan2(ball.pos.x - gk.pos.x, ball.pos.z - gk.pos.z);
      gk.pose = gk.vel.length() > 1.2 ? 'run' : 'gkReady';
    }
  }

  gk.reactionCooldown = Math.max(0, gk.reactionCooldown - dt);

  // Check physical save / catch contact with ball
  const reachRadius =
    (gk.diveTimer > 0 ? 1.45 : 1.05) + difficulty.gkReachBonus + gkSkill * 0.22;
  const horizontalDist = Math.hypot(ball.pos.x - gk.pos.x, ball.pos.z - gk.pos.z);
  const verticalOk = ball.pos.y <= GOAL_HEIGHT + 0.35;

  if (horizontalDist < reachRadius && verticalOk && !ball.inNet) {
    const shotSpeed = ball.vel.length();
    // If goalkeeper just kicked/distributed, ignore immediate re-catch
    if (gk.kickTimer > 0) return result;

    result.saved = true;
    ball.lastTouchTeam = gk.team;
    ball.lastTouchPlayerIndex = gk.index;

    if (shotSpeed < 16.5 && Math.random() < 0.65 + gkSkill * 0.25) {
      // Catch & immediately distribute smartly to an open winger/fullback
      result.caught = true;
      const teammates = allPlayers.filter((p) => p.team === gk.team && p.index !== 0 && !p.redCard);
      const targetMate =
        teammates.sort((a, b) => Math.abs(b.pos.x) - Math.abs(a.pos.x))[0] || teammates[0];
      if (targetMate) {
        const dir = new THREE.Vector3().subVectors(targetMate.pos, ball.pos);
        dir.y = 0;
        const d = dir.length() || 1;
        dir.normalize();
        const passSpd = THREE.MathUtils.clamp(d * 0.68, 12, 24);
        ball.vel.set(dir.x * passSpd, 4.2, dir.z * passSpd);
        ball.spin.set(0, 0, 0);
        gk.kickTimer = 0.28;
      }
    } else {
      // Parry away from goal toward touchline!
      result.parried = true;
      const outSide = ball.pos.x >= gk.pos.x ? 1 : -1;
      ball.vel.set(outSide * (6 + Math.random() * 5), 3.4, pitchDir * (8 + Math.random() * 6));
      ball.spin.set(0, outSide * 4, 0);
    }
  }

  return result;
}
