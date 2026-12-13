import * as THREE from 'three';
import type { StadiumData, TimeOfDay, WeatherType } from '../types/football';

export const PITCH_WIDTH = 68;
export const PITCH_LENGTH = 105;
export const HALF_W = PITCH_WIDTH / 2; // 34
export const HALF_L = PITCH_LENGTH / 2; // 52.5
export const GOAL_WIDTH = 7.32;
export const GOAL_HEIGHT = 2.44;
export const GOAL_DEPTH = 2.2;

export interface BuiltStadium {
  group: THREE.Group;
  crowdMesh: THREE.InstancedMesh | null;
  crowdBaseTransforms: Array<{ x: number; y: number; z: number; rotY: number; scale: number; phase: number }>;
  netMeshes: { home: THREE.Mesh; away: THREE.Mesh };
  netBasePos: { home: Float32Array; away: Float32Array };
  rainPoints: THREE.Points | null;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  dispose: () => void;
}

function createPitchTexture(stadium: StadiumData, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Note: U goes along pitch length (-52.5 to +52.5), V across width (-34 to +34)
  ctx.fillStyle = stadium.grassPrimary;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Mowed grass bands
  const stripes = 18;
  const stripeW = canvas.width / stripes;
  if (stadium.grassPattern === 'Striped') {
    for (let i = 0; i < stripes; i++) {
      if (i % 2 === 1) {
        ctx.fillStyle = stadium.grassSecondary;
        ctx.fillRect(i * stripeW, 0, stripeW, canvas.height);
      }
    }
  } else if (stadium.grassPattern === 'Checkered') {
    const rows = 12;
    const rowH = canvas.height / rows;
    for (let i = 0; i < stripes; i++) {
      for (let j = 0; j < rows; j++) {
        if ((i + j) % 2 === 1) {
          ctx.fillStyle = stadium.grassSecondary;
          ctx.fillRect(i * stripeW, j * rowH, stripeW, rowH);
        }
      }
    }
  }

  // Subtle turf grain noise
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 6500; i++) {
    const rx = (i * 1973) % canvas.width;
    const ry = (i * 3517) % canvas.height;
    ctx.fillRect(rx, ry, 2, 2);
  }

  // White pitch markings mapped onto inner margin
  const padX = 72;
  const padY = 56;
  const fw = canvas.width - padX * 2;
  const fh = canvas.height - padY * 2;
  const pxPerMeterX = fw / PITCH_LENGTH;
  const pxPerMeterY = fh / PITCH_WIDTH;

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 5;

  // Outer touchlines & goal lines
  ctx.strokeRect(padX, padY, fw, fh);

  // Halfway line
  const midX = padX + fw / 2;
  const midY = padY + fh / 2;
  ctx.beginPath();
  ctx.moveTo(midX, padY);
  ctx.lineTo(midX, padY + fh);
  ctx.stroke();

  // Center circle (9.15m)
  ctx.beginPath();
  ctx.ellipse(midX, midY, 9.15 * pxPerMeterX, 9.15 * pxPerMeterY, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Center spot
  ctx.beginPath();
  ctx.arc(midX, midY, 6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas & 6-yard boxes (both ends)
  const penW = 16.5 * pxPerMeterX;
  const penH = 40.32 * pxPerMeterY;
  const sixW = 5.5 * pxPerMeterX;
  const sixH = 18.32 * pxPerMeterY;
  const penSpotDist = 11 * pxPerMeterX;

  [1, -1].forEach((dir) => {
    const baseX = dir === 1 ? padX : padX + fw;
    const xSign = dir;
    ctx.strokeRect(
      dir === 1 ? baseX : baseX - penW,
      midY - penH / 2,
      penW,
      penH
    );
    ctx.strokeRect(
      dir === 1 ? baseX : baseX - sixW,
      midY - sixH / 2,
      sixW,
      sixH
    );

    // Penalty spot
    const spotX = baseX + xSign * penSpotDist;
    ctx.beginPath();
    ctx.arc(spotX, midY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arc
    const rX = 9.15 * pxPerMeterX;
    const rY = 9.15 * pxPerMeterY;
    const startAngle = dir === 1 ? -0.64 : Math.PI - 0.64;
    const endAngle = dir === 1 ? 0.64 : Math.PI + 0.64;
    ctx.beginPath();
    ctx.ellipse(spotX, midY, rX, rY, 0, startAngle, endAngle);
    ctx.stroke();
  });

  // Corner arcs
  const cornerR = 1.6 * pxPerMeterX;
  [
    [padX, padY, 0, Math.PI / 2],
    [padX + fw, padY, Math.PI / 2, Math.PI],
    [padX + fw, padY + fh, Math.PI, Math.PI * 1.5],
    [padX, padY + fh, Math.PI * 1.5, Math.PI * 2],
  ].forEach(([cx, cy, a0, a1]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, cornerR, a0, a1);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

function createNetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.82)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGoalAssembly(
  zLine: number,
  outDir: number,
  postMat: THREE.Material,
  netMat: THREE.Material
): { group: THREE.Group; netMesh: THREE.Mesh; basePositions: Float32Array } {
  const group = new THREE.Group();
  const postRadius = 0.09;
  const postGeo = new THREE.CylinderGeometry(postRadius, postRadius, GOAL_HEIGHT, 14);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(-GOAL_WIDTH / 2, GOAL_HEIGHT / 2, zLine);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(GOAL_WIDTH / 2, GOAL_HEIGHT / 2, zLine);
  rightPost.castShadow = true;

  const crossbarGeo = new THREE.CylinderGeometry(postRadius, postRadius, GOAL_WIDTH + postRadius * 2, 14);
  crossbarGeo.rotateZ(Math.PI / 2);
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.position.set(0, GOAL_HEIGHT, zLine);
  crossbar.castShadow = true;

  // Back support stanchions
  const braceGeo = new THREE.CylinderGeometry(0.05, 0.05, GOAL_DEPTH, 10);
  braceGeo.rotateX(Math.PI / 2);
  [-GOAL_WIDTH / 2, GOAL_WIDTH / 2].forEach((x) => {
    const topBrace = new THREE.Mesh(braceGeo, postMat);
    topBrace.position.set(x, GOAL_HEIGHT - 0.12, zLine + outDir * (GOAL_DEPTH / 2));
    const botBrace = new THREE.Mesh(braceGeo, postMat);
    botBrace.position.set(x, 0.05, zLine + outDir * (GOAL_DEPTH / 2));
    group.add(topBrace, botBrace);
  });

  const backBarGeo = new THREE.CylinderGeometry(0.05, 0.05, GOAL_WIDTH, 10);
  backBarGeo.rotateZ(Math.PI / 2);
  const backBar = new THREE.Mesh(backBarGeo, postMat);
  backBar.position.set(0, 0.05, zLine + outDir * GOAL_DEPTH);
  group.add(backBar);

  // Deformable back + side/top net box (open front)
  const netGeo = new THREE.BoxGeometry(GOAL_WIDTH, GOAL_HEIGHT, GOAL_DEPTH, 12, 8, 6);
  // Remove front face triangles facing the pitch
  const posAttr = netGeo.attributes.position;
  const basePositions = new Float32Array(posAttr.array);
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.position.set(0, GOAL_HEIGHT / 2, zLine + outDir * (GOAL_DEPTH / 2));

  group.add(leftPost, rightPost, crossbar, netMesh);
  return { group, netMesh, basePositions };
}

export function buildStadiumScene(
  scene: THREE.Scene,
  stadium: StadiumData,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  crowdQuality: 'High' | 'Medium' | 'Low',
  shadowsEnabled: boolean,
  maxAnisotropy: number
): BuiltStadium {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Atmosphere colors
  const skyColorHex =
    timeOfDay === 'Night'
      ? 0x070b14
      : timeOfDay === 'Dusk'
      ? 0x262038
      : weather === 'Overcast' || weather === 'Rain'
      ? 0x64748b
      : 0x60a5fa;
  scene.background = new THREE.Color(skyColorHex);
  const fogDensity =
    weather === 'Fog' ? 0.011 : weather === 'Rain' ? 0.0055 : timeOfDay === 'Night' ? 0.0032 : 0.0022;
  scene.fog = new THREE.FogExp2(skyColorHex, fogDensity);

  // 3-point stadium lighting rig
  const hemiSky = timeOfDay === 'Night' ? 0x334155 : timeOfDay === 'Dusk' ? 0xfdba74 : 0xe0f2fe;
  const hemiGround = 0x163820;
  const hemiIntensity = timeOfDay === 'Night' ? 0.65 : timeOfDay === 'Dusk' ? 0.8 : 1.0;
  const hemiLight = new THREE.HemisphereLight(hemiSky, hemiGround, hemiIntensity);
  group.add(hemiLight);

  const keyColor = timeOfDay === 'Night' ? 0xf8fafc : timeOfDay === 'Dusk' ? 0xffedd5 : 0xfffbeb;
  const keyIntensity = timeOfDay === 'Night' ? 1.85 : timeOfDay === 'Dusk' ? 1.7 : 2.1;
  const keyLight = new THREE.DirectionalLight(keyColor, keyIntensity);
  keyLight.position.set(42, 68, 34);
  if (shadowsEnabled) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -64;
    keyLight.shadow.camera.right = 64;
    keyLight.shadow.camera.top = 64;
    keyLight.shadow.camera.bottom = -64;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 180;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, timeOfDay === 'Night' ? 0.85 : 0.45);
  rimLight.position.set(-48, 44, -46);
  group.add(rimLight);

  // Extended stadium apron turf (prevents floating box void)
  const apronGeo = new THREE.PlaneGeometry(260, 260);
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x13381f,
    roughness: 0.92,
    metalness: 0.0,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.y = -0.03;
  apron.receiveShadow = true;
  group.add(apron);
  disposables.push(apronGeo, apronMat);

  // Main Football Pitch (105m + runoff x 68m + runoff)
  const pitchTex = createPitchTexture(stadium, maxAnisotropy);
  const pitchGeo = new THREE.PlaneGeometry(PITCH_WIDTH + 8, PITCH_LENGTH + 10);
  pitchGeo.rotateX(-Math.PI / 2);
  // Rotate UVs so length maps cleanly
  const uv = pitchGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, v, 1 - u);
  }
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: weather === 'Rain' ? 0.42 : 0.86,
    metalness: weather === 'Rain' ? 0.08 : 0.0,
  });
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.position.y = 0;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);
  disposables.push(pitchTex, pitchGeo, pitchMat);

  // Athletic track / technical apron border
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const sideApronGeo = new THREE.PlaneGeometry(PITCH_WIDTH + 22, PITCH_LENGTH + 24);
  sideApronGeo.rotateX(-Math.PI / 2);
  const sideApron = new THREE.Mesh(sideApronGeo, trackMat);
  sideApron.position.y = -0.015;
  sideApron.receiveShadow = true;
  group.add(sideApron);
  disposables.push(sideApronGeo, trackMat);

  // Goals & Nets
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.65 });
  const netTex = createNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.78,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  disposables.push(postMat, netTex, netMat);

  const homeGoal = buildGoalAssembly(-HALF_L, -1, postMat, netMat);
  const awayGoal = buildGoalAssembly(HALF_L, 1, postMat, netMat);
  group.add(homeGoal.group, awayGoal.group);

  // Corner Flags
  const flagPoleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8);
  const flagClothGeo = new THREE.PlaneGeometry(0.45, 0.3);
  const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const flagClothMat = new THREE.MeshStandardMaterial({ color: 0xef4444, side: THREE.DoubleSide, roughness: 0.7 });
  disposables.push(flagPoleGeo, flagClothGeo, flagPoleMat, flagClothMat);
  [
    [-HALF_W, -HALF_L],
    [HALF_W, -HALF_L],
    [-HALF_W, HALF_L],
    [HALF_W, HALF_L],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
    pole.position.set(cx, 0.75, cz);
    const cloth = new THREE.Mesh(flagClothGeo, flagClothMat);
    cloth.position.set(cx + 0.22, 1.32, cz);
    group.add(pole, cloth);
  });

  // Perimeter LED Advertising Boards
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x064e3b,
    emissiveIntensity: timeOfDay === 'Night' ? 0.9 : 0.3,
    roughness: 0.4,
  });
  const longBoardGeo = new THREE.BoxGeometry(0.5, 1.0, PITCH_LENGTH + 8);
  const shortBoardGeo = new THREE.BoxGeometry(PITCH_WIDTH + 6, 1.0, 0.5);
  disposables.push(ledMat, longBoardGeo, shortBoardGeo);

  [-HALF_W - 5.5, HALF_W + 5.5].forEach((bx) => {
    const b = new THREE.Mesh(longBoardGeo, ledMat);
    b.position.set(bx, 0.5, 0);
    group.add(b);
  });
  [-HALF_L - 6.5, HALF_L + 6.5].forEach((bz) => {
    const b = new THREE.Mesh(shortBoardGeo, ledMat);
    b.position.set(0, 0.5, bz);
    group.add(b);
  });

  // Multi-Tier Stadium Stands & Roof
  const standMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(stadium.standColor),
    roughness: 0.85,
    metalness: 0.1,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.55,
  });
  disposables.push(standMat, roofMat);

  const standConfigs = [
    { x: -HALF_W - 18, z: 0, w: 18, d: PITCH_LENGTH + 26, rotY: 0 },
    { x: HALF_W + 18, z: 0, w: 18, d: PITCH_LENGTH + 26, rotY: Math.PI },
    { x: 0, z: -HALF_L - 18, w: PITCH_WIDTH + 24, d: 18, rotY: 0, isEnd: true },
    { x: 0, z: HALF_L + 18, w: PITCH_WIDTH + 24, d: 18, rotY: Math.PI, isEnd: true },
  ];

  standConfigs.forEach((sc) => {
    const tierGeo = sc.isEnd
      ? new THREE.BoxGeometry(sc.w, 12, sc.d)
      : new THREE.BoxGeometry(sc.w, 13, sc.d);
    const tier = new THREE.Mesh(tierGeo, standMat);
    tier.position.set(sc.x, 5.5, sc.z);
    tier.receiveShadow = true;
    group.add(tier);
    disposables.push(tierGeo);

    if (stadium.roofStyle !== 'Open') {
      const roofGeo = sc.isEnd
        ? new THREE.BoxGeometry(sc.w + 4, 0.9, sc.d + 4)
        : new THREE.BoxGeometry(sc.w + 6, 0.9, sc.d + 4);
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.set(sc.x * 0.96, 17.5, sc.z * 0.96);
      group.add(roof);
      disposables.push(roofGeo);
    }
  });

  // 4 Floodlight Towers (composite pole + cross-arm + emissive LED array)
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(stadium.floodlightTint),
    emissiveIntensity: timeOfDay === 'Night' ? 2.4 : 0.35,
  });
  const pylonGeo = new THREE.CylinderGeometry(0.65, 1.0, 32, 10);
  const bankGeo = new THREE.BoxGeometry(6.5, 3.2, 0.8);
  disposables.push(towerMat, bulbMat, pylonGeo, bankGeo);

  [
    [-HALF_W - 22, -HALF_L - 22],
    [HALF_W + 22, -HALF_L - 22],
    [-HALF_W - 22, HALF_L + 22],
    [HALF_W + 22, HALF_L + 22],
  ].forEach(([tx, tz]) => {
    const tower = new THREE.Group();
    const pylon = new THREE.Mesh(pylonGeo, towerMat);
    pylon.position.y = 16;
    const bank = new THREE.Mesh(bankGeo, bulbMat);
    bank.position.y = 32;
    bank.lookAt(new THREE.Vector3(-tx, 0, -tz));
    tower.add(pylon, bank);
    tower.position.set(tx, 0, tz);
    group.add(tower);
  });

  // Instanced Crowd Spectators
  const crowdCount = crowdQuality === 'High' ? 900 : crowdQuality === 'Medium' ? 480 : 180;
  const specGeo = new THREE.BoxGeometry(0.65, 1.15, 0.45);
  const specMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdCount);
  const crowdBaseTransforms: BuiltStadium['crowdBaseTransforms'] = [];
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const palette = [0xef4444, 0xf8fafc, 0x3b82f6, 0xfacc15, 0x10b981, 0x1e293b];

  for (let i = 0; i < crowdCount; i++) {
    const side = i % 4;
    const row = (i * 7) % 5;
    const t = ((i * 137.5) % 1000) / 1000 - 0.5;
    let x = 0;
    let z = 0;
    let rotY = 0;
    if (side === 0) {
      x = -HALF_W - 11 - row * 2.2;
      z = t * (PITCH_LENGTH + 14);
      rotY = Math.PI / 2;
    } else if (side === 1) {
      x = HALF_W + 11 + row * 2.2;
      z = t * (PITCH_LENGTH + 14);
      rotY = -Math.PI / 2;
    } else if (side === 2) {
      x = t * (PITCH_WIDTH + 10);
      z = -HALF_L - 11 - row * 2.2;
      rotY = 0;
    } else {
      x = t * (PITCH_WIDTH + 10);
      z = HALF_L + 11 + row * 2.2;
      rotY = Math.PI;
    }
    const y = 3.2 + row * 1.9;
    const scale = 0.88 + ((i * 19) % 24) * 0.01;
    crowdBaseTransforms.push({ x, y, z, rotY, scale, phase: i * 0.37 });
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);
    cColor.setHex(palette[i % palette.length]);
    crowdMesh.setColorAt(i, cColor);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);
  disposables.push(specGeo, specMat);

  // Weather: Rain particle field
  let rainPoints: THREE.Points | null = null;
  if (weather === 'Rain') {
    const rCount = 1200;
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 110;
      rPos[i * 3 + 1] = Math.random() * 28;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.22,
      transparent: true,
      opacity: 0.45,
    });
    rainPoints = new THREE.Points(rGeo, rMat);
    group.add(rainPoints);
    disposables.push(rGeo, rMat);
  }

  scene.add(group);

  return {
    group,
    crowdMesh,
    crowdBaseTransforms,
    netMeshes: { home: homeGoal.netMesh, away: awayGoal.netMesh },
    netBasePos: { home: homeGoal.basePositions, away: awayGoal.basePositions },
    rainPoints,
    keyLight,
    hemiLight,
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
