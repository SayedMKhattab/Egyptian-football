import * as THREE from 'three';
import { GOAL_DEPTH, GOAL_HEIGHT, GOAL_WIDTH, HALF_L, HALF_W } from './stadiumBuilder';
import type { WeatherType } from '../types/football';

export const BALL_RADIUS = 0.13;

export interface BallState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  lastTouchTeam: 'home' | 'away' | null;
  lastTouchPlayerIndex: number;
  inNet: boolean;
}

export interface BallVisual {
  group: THREE.Group;
  sphere: THREE.Mesh;
  shadow: THREE.Mesh;
  dispose: () => void;
}

export type BallStyle = 'classic' | 'gold' | 'emerald' | 'crimson';

function createFootballTexture(ballStyle: BallStyle = 'classic'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = ballStyle === 'gold' ? '#fef3c7' : '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  // Classic stitched pentagon pattern + modern panel accents
  ctx.fillStyle =
    ballStyle === 'gold'
      ? '#b45309'
      : ballStyle === 'emerald'
      ? '#065f46'
      : ballStyle === 'crimson'
      ? '#991b1b'
      : '#0f172a';
  const centers = [
    [64, 64], [192, 64], [320, 64], [448, 64],
    [128, 128], [256, 128], [384, 128],
    [64, 192], [192, 192], [320, 192], [448, 192],
  ];
  centers.forEach(([cx, cy]) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * 24;
      const py = cy + Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  });

  ctx.strokeStyle =
    ballStyle === 'gold'
      ? 'rgba(245, 158, 11, 0.85)'
      : ballStyle === 'emerald'
      ? 'rgba(16, 185, 129, 0.8)'
      : 'rgba(16, 185, 129, 0.55)';
  ctx.lineWidth = 3;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBallVisual(
  scene: THREE.Scene,
  castShadow: boolean,
  ballStyle: BallStyle = 'classic'
): BallVisual {
  const group = new THREE.Group();
  const tex = createFootballTexture(ballStyle);
  const geo = new THREE.SphereGeometry(BALL_RADIUS, 24, 18);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: ballStyle === 'gold' ? 0.24 : 0.35,
    metalness: ballStyle === 'gold' ? 0.28 : 0.06,
  });
  const sphere = new THREE.Mesh(geo, mat);
  sphere.castShadow = castShadow;

  // Ground shadow circle
  const sc = document.createElement('canvas');
  sc.width = 64;
  sc.height = 64;
  const sctx = sc.getContext('2d')!;
  const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
  const shadowTex = new THREE.CanvasTexture(sc);
  const shadowGeo = new THREE.PlaneGeometry(0.48, 0.48);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.02;

  group.add(sphere, shadow);
  scene.add(group);

  return {
    group,
    sphere,
    shadow,
    dispose: () => {
      scene.remove(group);
      tex.dispose();
      geo.dispose();
      mat.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}

export interface BallStepEvents {
  scoredTeam: 'home' | 'away' | null;
  outOfBounds: 'throw-in' | 'corner' | 'goal-kick' | null;
  outPos: THREE.Vector3;
  hitPost: boolean;
}

const _magnus = new THREE.Vector3();
const _spinAxis = new THREE.Vector3();

export function stepBallPhysics(
  ball: BallState,
  dt: number,
  weather: WeatherType
): BallStepEvents {
  const events: BallStepEvents = {
    scoredTeam: null,
    outOfBounds: null,
    outPos: new THREE.Vector3(),
    hitPost: false,
  };

  // Gravity
  const gravity = -13.8;
  ball.vel.y += gravity * dt;

  // Aerodynamic drag + Magnus curve
  const speed = ball.vel.length();
  if (speed > 0.05) {
    const drag = 0.022 * speed * dt;
    ball.vel.multiplyScalar(Math.max(0, 1 - drag));

    // Magnus effect: spin x velocity
    _magnus.crossVectors(ball.spin, ball.vel).multiplyScalar(0.036 * dt);
    ball.vel.add(_magnus);
  }

  // Integrate position
  ball.pos.addScaledVector(ball.vel, dt);

  // Turf collision & rolling resistance
  if (ball.pos.y <= BALL_RADIUS) {
    ball.pos.y = BALL_RADIUS;
    if (ball.vel.y < -1.1) {
      ball.vel.y = -ball.vel.y * (weather === 'Rain' ? 0.52 : 0.6);
    } else {
      ball.vel.y = 0;
    }
    const grassFriction = weather === 'Rain' ? 0.85 : 1.38;
    ball.vel.x *= Math.max(0, 1 - grassFriction * dt);
    ball.vel.z *= Math.max(0, 1 - grassFriction * dt);
    ball.spin.multiplyScalar(Math.max(0, 1 - 1.8 * dt));
  }

  // Goalpost & crossbar physical collision checks
  const halfGoalW = GOAL_WIDTH / 2;
  [-HALF_L, HALF_L].forEach((zGoal) => {
    // Left & right goalposts
    [-halfGoalW, halfGoalW].forEach((xPost) => {
      if (ball.pos.y <= GOAL_HEIGHT + BALL_RADIUS) {
        const dx = ball.pos.x - xPost;
        const dz = ball.pos.z - zGoal;
        const dist = Math.hypot(dx, dz);
        const minDist = BALL_RADIUS + 0.09;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          ball.pos.x = xPost + nx * minDist;
          ball.pos.z = zGoal + nz * minDist;
          const vn = ball.vel.x * nx + ball.vel.z * nz;
          if (vn < 0) {
            ball.vel.x -= 1.75 * vn * nx;
            ball.vel.z -= 1.75 * vn * nz;
            events.hitPost = true;
          }
        }
      }
    });

    // Crossbar
    if (Math.abs(ball.pos.x) <= halfGoalW + 0.1) {
      const dy = ball.pos.y - GOAL_HEIGHT;
      const dz = ball.pos.z - zGoal;
      const dist = Math.hypot(dy, dz);
      const minDist = BALL_RADIUS + 0.09;
      if (dist < minDist && dist > 0.001) {
        const ny = dy / dist;
        const nz = dz / dist;
        ball.pos.y = GOAL_HEIGHT + ny * minDist;
        ball.pos.z = zGoal + nz * minDist;
        const vn = ball.vel.y * ny + ball.vel.z * nz;
        if (vn < 0) {
          ball.vel.y -= 1.75 * vn * ny;
          ball.vel.z -= 1.75 * vn * nz;
          events.hitPost = true;
        }
      }
    }
  });

  // Goal detection (ball completely across goal line inside frame)
  const insideGoalWidth = Math.abs(ball.pos.x) < halfGoalW - BALL_RADIUS * 0.4;
  const insideGoalHeight = ball.pos.y < GOAL_HEIGHT - BALL_RADIUS * 0.25;

  if (insideGoalWidth && insideGoalHeight) {
    if (ball.pos.z > HALF_L + BALL_RADIUS) {
      events.scoredTeam = 'home'; // Home attacks +Z
      ball.inNet = true;
    } else if (ball.pos.z < -HALF_L - BALL_RADIUS) {
      events.scoredTeam = 'away'; // Away attacks -Z
      ball.inNet = true;
    }
  }

  // Net pocket damping when inside goal
  if (ball.inNet) {
    ball.vel.multiplyScalar(Math.max(0, 1 - 6.5 * dt));
    ball.pos.z = THREE.MathUtils.clamp(ball.pos.z, -HALF_L - GOAL_DEPTH + 0.3, HALF_L + GOAL_DEPTH - 0.3);
    ball.pos.x = THREE.MathUtils.clamp(ball.pos.x, -halfGoalW + 0.3, halfGoalW - 0.3);
    return events;
  }

  // Sidelines (Throw-in)
  if (Math.abs(ball.pos.x) > HALF_W + BALL_RADIUS) {
    events.outOfBounds = 'throw-in';
    events.outPos.set(Math.sign(ball.pos.x) * (HALF_W - 0.2), 0.25, THREE.MathUtils.clamp(ball.pos.z, -HALF_L + 1, HALF_L - 1));
  } else if (Math.abs(ball.pos.z) > HALF_L + BALL_RADIUS) {
    // Endline: Corner or Goal Kick
    const atAwayEnd = ball.pos.z > HALF_L;
    const defendingTeam = atAwayEnd ? 'away' : 'home';
    const lastTouch = ball.lastTouchTeam;
    if (lastTouch === defendingTeam) {
      events.outOfBounds = 'corner';
      events.outPos.set(
        ball.pos.x >= 0 ? HALF_W - 0.5 : -HALF_W + 0.5,
        BALL_RADIUS,
        atAwayEnd ? HALF_L - 0.5 : -HALF_L + 0.5
      );
    } else {
      events.outOfBounds = 'goal-kick';
      events.outPos.set(
        ball.pos.x >= 0 ? 5.5 : -5.5,
        BALL_RADIUS,
        atAwayEnd ? HALF_L - 5.5 : -HALF_L + 5.5
      );
    }
  }

  return events;
}

export function syncBallVisual(visual: BallVisual, ball: BallState, dt: number) {
  visual.sphere.position.copy(ball.pos);
  visual.shadow.position.set(ball.pos.x, 0.02, ball.pos.z);
  const hScale = Math.max(0.4, 1 - ball.pos.y * 0.12);
  visual.shadow.scale.setScalar(hScale);

  // Rolling / spinning quaternion rotation
  const horizSpeed = Math.hypot(ball.vel.x, ball.vel.z);
  if (horizSpeed > 0.08) {
    _spinAxis.set(ball.vel.z, 0, -ball.vel.x).normalize();
    visual.sphere.rotateOnWorldAxis(_spinAxis, (horizSpeed * dt) / BALL_RADIUS);
  }
}
