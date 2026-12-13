import * as THREE from 'three';
import type { KitColors, PlayerData } from '../types/football';

export type PlayerActionPose =
  | 'idle'
  | 'run'
  | 'dribble'
  | 'kick'
  | 'tackle'
  | 'gkReady'
  | 'gkDiveLeft'
  | 'gkDiveRight'
  | 'celebrate';

export interface ArticulatedPlayerRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  selectionRing: THREE.Mesh;
  materials: {
    jersey: THREE.MeshStandardMaterial;
    shorts: THREE.MeshStandardMaterial;
    socks: THREE.MeshStandardMaterial;
    boots: THREE.MeshStandardMaterial;
    skin: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    jerseyTex: THREE.CanvasTexture;
  };
  dispose: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;

export function createJerseyTexture(kit: KitColors, number: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = kit.primary;
  ctx.fillRect(0, 0, 256, 256);

  if (kit.pattern === 'stripes') {
    ctx.fillStyle = kit.secondary;
    for (let x = 0; x < 256; x += 44) {
      ctx.fillRect(x, 0, 20, 256);
    }
  } else if (kit.pattern === 'hoops') {
    ctx.fillStyle = kit.secondary;
    for (let y = 0; y < 256; y += 44) {
      ctx.fillRect(0, y, 256, 20);
    }
  } else if (kit.pattern === 'sash') {
    ctx.fillStyle = kit.secondary;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(216, 256);
    ctx.lineTo(256, 256);
    ctx.lineTo(256, 216);
    ctx.lineTo(40, 0);
    ctx.lineTo(0, 0);
    ctx.fill();
  } else if (kit.pattern === 'halves') {
    ctx.fillStyle = kit.secondary;
    ctx.fillRect(128, 0, 128, 256);
  }

  // Collar band
  ctx.fillStyle = kit.secondary;
  ctx.fillRect(0, 0, 256, 18);

  // Back squad number
  ctx.fillStyle = kit.primary.toLowerCase() === '#f8fafc' ? '#0f172a' : '#f8fafc';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 6;
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(number), 192, 130);
  ctx.fillText(String(number), 192, 130);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildArticulatedPlayer(
  player: PlayerData,
  kit: KitColors,
  isGK = false,
  castShadow = true
): ArticulatedPlayerRig {
  const root = new THREE.Group();
  root.scale.setScalar(1.08);
  const disposables: Array<{ dispose: () => void }> = [];

  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: sharedShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  // Selection tactical ring
  const ringGeo = new THREE.RingGeometry(0.46, 0.58, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.position.y = 0.025;
  selectionRing.visible = false;
  root.add(selectionRing);
  disposables.push(ringGeo, ringMat);

  // Modular PBR Materials (distinct roughness & metalness across kit/skin/boots)
  const jerseyTex = createJerseyTexture(kit, player.number);
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(kit.shorts),
    roughness: 0.82,
    metalness: 0.02,
  });
  const socksMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(kit.socks),
    roughness: 0.86,
    metalness: 0.0,
  });
  const bootsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(player.bootColor || kit.boots),
    roughness: 0.34,
    metalness: 0.22,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(player.skinTone),
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(player.hairColor),
    roughness: 0.88,
    metalness: 0.0,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: isGK ? 0xf8fafc : new THREE.Color(player.skinTone),
    roughness: isGK ? 0.45 : 0.62,
  });
  disposables.push(jerseyMat, shortsMat, socksMat, bootsMat, skinMat, hairMat, gloveMat);

  // Hierarchy root: Hips at 0.92m
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvisGeo = new THREE.CylinderGeometry(0.17, 0.16, 0.18, 12);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvisMesh.castShadow = castShadow;
  hips.add(pelvisMesh);
  disposables.push(pelvisGeo);

  // Torso (tapered chest + collar)
  const torso = new THREE.Group();
  torso.position.y = 0.09;
  hips.add(torso);

  const chestGeo = new THREE.CylinderGeometry(0.21, 0.165, 0.5, 14);
  const chestMesh = new THREE.Mesh(chestGeo, jerseyMat);
  chestMesh.position.y = 0.25;
  chestMesh.scale.set(1.06, 1, 0.72);
  chestMesh.castShadow = castShadow;
  torso.add(chestMesh);
  disposables.push(chestGeo);

  // Head + Neck + Hair
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.54;
  torso.add(headGroup);

  const neckGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.y = 0.03;
  headGroup.add(neckMesh);

  const headGeo = new THREE.SphereGeometry(0.125, 16, 14);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.position.y = 0.16;
  headMesh.scale.set(0.92, 1.08, 0.98);
  headMesh.castShadow = castShadow;
  headGroup.add(headMesh);
  disposables.push(neckGeo, headGeo);

  if (player.hairStyle !== 'Bald') {
    const hairRadius = player.hairStyle === 'Afro' ? 0.155 : 0.132;
    const hairGeo = new THREE.SphereGeometry(hairRadius, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const hairMesh = new THREE.Mesh(hairGeo, hairMat);
    hairMesh.position.set(0, 0.175, -0.015);
    hairMesh.rotation.x = -0.22;
    headGroup.add(hairMesh);
    disposables.push(hairGeo);
  }

  // Arms (left & right shoulders -> sleeve + forearm + hand/glove)
  const sleeveGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.2, 10);
  const armGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.26, 10);
  const handGeo = new THREE.SphereGeometry(isGK ? 0.055 : 0.042, 10, 8);
  disposables.push(sleeveGeo, armGeo, handGeo);

  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.44, 0);
    const sleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
    sleeve.position.y = -0.09;
    sleeve.castShadow = castShadow;
    const forearm = new THREE.Mesh(armGeo, skinMat);
    forearm.position.y = -0.3;
    forearm.castShadow = castShadow;
    const hand = new THREE.Mesh(handGeo, gloveMat);
    hand.position.y = -0.45;
    shoulder.add(sleeve, forearm, hand);
    torso.add(shoulder);
    return shoulder;
  };
  const leftShoulder = makeArm(-1);
  const rightShoulder = makeArm(1);

  // Legs (Hip -> Thigh/Shorts -> Knee -> Calf/Sock -> Boot)
  const shortLegGeo = new THREE.CylinderGeometry(0.088, 0.075, 0.24, 12);
  const thighSkinGeo = new THREE.CylinderGeometry(0.072, 0.058, 0.2, 10);
  const sockGeo = new THREE.CylinderGeometry(0.054, 0.042, 0.36, 10);
  const bootGeo = new THREE.BoxGeometry(0.1, 0.07, 0.23);
  disposables.push(shortLegGeo, thighSkinGeo, sockGeo, bootGeo);

  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.06, 0);

    const shortLeg = new THREE.Mesh(shortLegGeo, shortsMat);
    shortLeg.position.y = -0.12;
    shortLeg.castShadow = castShadow;

    const thighSkin = new THREE.Mesh(thighSkinGeo, skinMat);
    thighSkin.position.y = -0.31;
    thighSkin.castShadow = castShadow;

    const knee = new THREE.Group();
    knee.position.y = -0.41;

    const sock = new THREE.Mesh(sockGeo, socksMat);
    sock.position.y = -0.19;
    sock.castShadow = castShadow;

    const boot = new THREE.Mesh(bootGeo, bootsMat);
    boot.position.set(0, -0.4, 0.05);
    boot.castShadow = castShadow;

    knee.add(sock, boot);
    hip.add(shortLeg, thighSkin, knee);
    hips.add(hip);
    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    hips,
    torso,
    headGroup,
    leftShoulder,
    rightShoulder,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    selectionRing,
    materials: {
      jersey: jerseyMat,
      shorts: shortsMat,
      socks: socksMat,
      boots: bootsMat,
      skin: skinMat,
      hair: hairMat,
      jerseyTex,
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      jerseyTex.dispose();
    },
  };
}

export function applyKitToRig(rig: ArticulatedPlayerRig, kit: KitColors, number: number) {
  const newTex = createJerseyTexture(kit, number);
  rig.materials.jerseyTex.dispose();
  rig.materials.jerseyTex = newTex;
  rig.materials.jersey.map = newTex;
  rig.materials.jersey.needsUpdate = true;
  rig.materials.shorts.color.set(kit.shorts);
  rig.materials.socks.color.set(kit.socks);
  rig.materials.boots.color.set(kit.boots);
}

export function updatePlayerRigAnimation(
  rig: ArticulatedPlayerRig,
  pose: PlayerActionPose,
  speed: number,
  phase: number,
  kickTimer: number
) {
  // Smooth athletic proportions
  let hipY = 0.92;
  let torsoPitch = 0;
  let rootRoll = 0;
  let lHipX = 0;
  let rHipX = 0;
  let lKneeX = 0;
  let rKneeX = 0;
  let lArmX = 0;
  let rArmX = 0;
  let lArmZ = 0.14;
  let rArmZ = -0.14;

  if (pose === 'gkDiveLeft' || pose === 'gkDiveRight') {
    const dir = pose === 'gkDiveLeft' ? 1 : -1;
    hipY = 0.55;
    rootRoll = dir * 1.38;
    lArmX = -2.4;
    rArmX = -2.4;
    lArmZ = 0.25;
    rArmZ = -0.25;
    lKneeX = 0.35;
    rKneeX = 0.2;
  } else if (pose === 'tackle') {
    hipY = 0.34;
    torsoPitch = -0.65;
    rHipX = -1.25;
    lHipX = 0.4;
    lKneeX = 1.1;
    lArmX = 0.6;
    rArmX = -0.5;
  } else if (pose === 'celebrate') {
    const jump = Math.abs(Math.sin(phase * 1.5)) * 0.28;
    hipY = 0.92 + jump;
    lArmZ = 1.45;
    rArmZ = -1.45;
    lArmX = -0.4;
    rArmX = -0.4;
    lHipX = Math.sin(phase * 1.5) * 0.45;
    rHipX = -lHipX;
    lKneeX = 0.4;
    rKneeX = 0.4;
  } else if (pose === 'gkReady' && speed < 0.8) {
    hipY = 0.86;
    torsoPitch = 0.24;
    lArmX = -0.85;
    rArmX = -0.85;
    lArmZ = 0.42;
    rArmZ = -0.42;
    lHipX = -0.25;
    rHipX = -0.25;
    lKneeX = 0.45;
    rKneeX = 0.45;
  } else if (speed > 0.35) {
    const strideAmp = Math.min(0.95, 0.35 + speed * 0.068);
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    hipY = 0.91 + Math.abs(c) * 0.045;
    torsoPitch = Math.min(0.32, speed * 0.028);
    lHipX = s * strideAmp;
    rHipX = -s * strideAmp;
    lKneeX = Math.max(0.05, -s * 0.75 + 0.25);
    rKneeX = Math.max(0.05, s * 0.75 + 0.25);
    lArmX = -s * strideAmp * 0.85;
    rArmX = s * strideAmp * 0.85;
  } else {
    // Subtle athletic idle breathing
    hipY = 0.92 + Math.sin(phase * 0.35) * 0.012;
    lArmZ = 0.12 + Math.sin(phase * 0.35) * 0.02;
    rArmZ = -0.12 - Math.sin(phase * 0.35) * 0.02;
  }

  // Overlay kick swing if actively kicking
  if (kickTimer > 0) {
    const k = Math.sin((1 - kickTimer / 0.28) * Math.PI);
    rHipX = -k * 1.25;
    rKneeX = k * 0.35;
    torsoPitch -= k * 0.18;
    lArmZ += k * 0.45;
  }

  rig.hips.position.y = hipY;
  rig.hips.rotation.z = rootRoll;
  rig.torso.rotation.x = torsoPitch;
  rig.leftHip.rotation.x = lHipX;
  rig.rightHip.rotation.x = rHipX;
  rig.leftKnee.rotation.x = lKneeX;
  rig.rightKnee.rotation.x = rKneeX;
  rig.leftShoulder.rotation.set(lArmX, 0, lArmZ);
  rig.rightShoulder.rotation.set(rArmX, 0, rArmZ);
}
