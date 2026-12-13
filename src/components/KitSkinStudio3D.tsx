import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Check, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { HairStyle, KitColors, KitSlot, LanguageCode, PlayerData, TeamData } from '../types/football';
import {
  applyKitToRig,
  buildArticulatedPlayer,
  updatePlayerRigAnimation,
  type ArticulatedPlayerRig,
} from '../engine/playerMeshBuilder';

interface KitSkinStudio3DProps {
  teams: TeamData[];
  lang?: LanguageCode;
  onSaveTeamKitAndPlayer: (teamId: string, kitSlot: KitSlot, kit: KitColors, player: PlayerData) => void;
  onBack: () => void;
}

const KIT_SLOTS: KitSlot[] = ['home', 'away', 'third', 'gk', 'training'];
const PATTERNS: KitColors['pattern'][] = ['solid', 'stripes', 'sash', 'hoops', 'halves'];
const SKIN_TONES = ['#f3cfb3', '#dfb08c', '#c68b59', '#9b643b', '#6d4428', '#4d2f1c'];
const HAIR_STYLES: HairStyle[] = ['Short', 'Fade', 'Afro', 'Curly', 'Long', 'Bald'];

export const KitSkinStudio3D: React.FC<KitSkinStudio3DProps> = ({
  teams,
  lang = 'en',
  onSaveTeamKitAndPlayer,
  onBack,
}) => {
  const isRtl = lang === 'ar';
  const [teamId, setTeamId] = useState(teams[0].id);
  const activeTeam = teams.find((t) => t.id === teamId) || teams[0];
  const [kitSlot, setKitSlot] = useState<KitSlot>('home');
  const [playerIdx, setPlayerIdx] = useState(9);

  const [kitDraft, setKitDraft] = useState<KitColors>(activeTeam.kits[kitSlot]);
  const [playerDraft, setPlayerDraft] = useState<PlayerData>(activeTeam.players[playerIdx] || activeTeam.players[0]);
  const [zoom, setZoom] = useState(3.2);
  const [autoSpin, setAutoSpin] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<ArticulatedPlayerRig | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const spinRef = useRef(autoSpin);
  spinRef.current = autoSpin;

  // Sync draft when switching team / slot / player
  useEffect(() => {
    setKitDraft({ ...activeTeam.kits[kitSlot] });
  }, [teamId, kitSlot, activeTeam]);

  useEffect(() => {
    const p = activeTeam.players[playerIdx] || activeTeam.players[0];
    setPlayerDraft({ ...p, attributes: { ...p.attributes } });
  }, [teamId, playerIdx, activeTeam]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b111b);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, container.clientWidth / Math.max(1, container.clientHeight), 0.2, 50);
    camera.position.set(0, 1.35, zoomRef.current);
    camera.lookAt(0, 0.95, 0);

    // 3-point studio lighting + turntable pedestal
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.85);
    const key = new THREE.DirectionalLight(0xfffbeb, 1.8);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-4, 3, -3);
    scene.add(hemi, key, rim);

    const pedestalGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.14, 36);
    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.35 });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.07;
    scene.add(pedestal);

    const rig = buildArticulatedPlayer(playerDraft, kitDraft, kitSlot === 'gk', false);
    scene.add(rig.root);
    rigRef.current = rig;

    let yaw = 0.35;
    let dragging = false;
    let lastX = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let disposed = false;
    let frameId = 0;
    let t = 0;
    const tick = () => {
      if (disposed) return;
      t += 0.03;
      if (spinRef.current && !dragging) yaw += 0.008;
      rig.root.rotation.y = yaw;
      updatePlayerRigAnimation(rig, 'idle', 0, t, 0);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, zoomRef.current, 0.12);
      camera.lookAt(0, 0.95, 0);
      renderer.render(scene, camera);
      if (isSoftwareGl) frameId = window.setTimeout(tick, 80);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      rig.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      renderer.dispose();
      if (dom.parentElement === container) container.removeChild(dom);
    };
  }, [playerDraft.hairStyle, playerDraft.skinTone, playerDraft.hairColor, kitSlot]);

  // Live modular material update without rebuilding 3D geometry
  useEffect(() => {
    if (!rigRef.current) return;
    applyKitToRig(rigRef.current, kitDraft, playerDraft.number);
    rigRef.current.materials.boots.color.set(playerDraft.bootColor || kitDraft.boots);
  }, [kitDraft, playerDraft.number, playerDraft.bootColor]);

  const handleSave = () => {
    onSaveTeamKitAndPlayer(activeTeam.id, kitSlot, kitDraft, playerDraft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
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
            {isRtl ? 'استوديو الأطقم والمظهر ثلاثي الأبعاد' : '3D Player Skin & Kit Studio'}
          </h1>
          <p className="text-sm text-slate-400">
            {isRtl
              ? 'اسحب اللاعب للمعاينة بزاوية 360° قبل الحفظ'
              : 'Modular material customization · Drag 3D player to inspect 360° before applying'}
          </p>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
        >
          <Check className="w-4 h-4" />
          <span>
            {savedNotice
              ? isRtl ? 'تم الحفظ محلياً' : 'Applied & Saved Locally'
              : isRtl ? 'تطبيق وحفظ الطقم' : 'Apply & Save Kit'}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 3D Viewport */}
        <div className="lg:col-span-5 bg-[#0e1420] border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div ref={mountRef} className="w-full h-[460px] cursor-grab active:cursor-grabbing" />
          <div className="p-4 border-t border-white/10 flex items-center justify-between">
            <button
              onClick={() => setAutoSpin((s) => !s)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                autoSpin
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                  : 'bg-slate-950 border-white/10 text-slate-300'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Turntable</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoom((z) => Math.min(4.8, z + 0.4))}
                aria-label="Zoom out"
                className="p-2 rounded-lg bg-slate-950 border border-white/10 text-slate-300 hover:text-white"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.max(1.9, z - 0.4))}
                aria-label="Zoom in"
                className="p-2 rounded-lg bg-slate-950 border border-white/10 text-slate-300 hover:text-white"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Customization Controls */}
        <div className="lg:col-span-7 bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Club / National Team</label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
              >
                {teams.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Preview Player</label>
              <select
                value={playerIdx}
                onChange={(e) => setPlayerIdx(Number(e.target.value))}
                className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
              >
                {activeTeam.players.map((p, i) => (
                  <option key={p.id} value={i}>
                    #{p.number} {p.name} ({p.position})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-2">Kit Type</label>
            <div className="flex flex-wrap gap-2">
              {KIT_SLOTS.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setKitSlot(slot)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium capitalize border ${
                    kitSlot === slot
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold'
                      : 'bg-slate-950 text-slate-300 border-white/10'
                  }`}
                >
                  {slot === 'gk' ? 'Goalkeeper' : `${slot} Kit`}
                </button>
              ))}
            </div>
          </div>

          {/* Kit Pattern & Colors */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(
              [
                ['primary', 'Jersey Primary'],
                ['secondary', 'Accent / Trim'],
                ['shorts', 'Shorts'],
                ['socks', 'Socks'],
                ['boots', 'Kit Boots'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="block bg-slate-950 border border-white/10 rounded-lg p-2.5 cursor-pointer">
                <span className="block text-[11px] text-slate-400 mb-1.5">{label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={kitDraft[field]}
                    onChange={(e) => setKitDraft({ ...kitDraft, [field]: e.target.value })}
                    className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono-tabular text-[11px] text-slate-300 uppercase">
                    {kitDraft[field]}
                  </span>
                </div>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-2">Jersey Pattern</label>
            <div className="flex flex-wrap gap-2">
              {PATTERNS.map((pat) => (
                <button
                  key={pat}
                  onClick={() => setKitDraft({ ...kitDraft, pattern: pat })}
                  className={`px-3 py-1.5 rounded-lg text-xs capitalize border ${
                    kitDraft.pattern === pat
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-white/10 text-slate-300'
                  }`}
                >
                  {pat}
                </button>
              ))}
            </div>
          </div>

          {/* Player Skin, Hair & Boots */}
          <div className="border-t border-white/10 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-2">Skin Tone</label>
              <div className="flex flex-wrap gap-2">
                {SKIN_TONES.map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setPlayerDraft({ ...playerDraft, skinTone: tone })}
                    style={{ backgroundColor: tone }}
                    aria-label={`Skin tone ${tone}`}
                    className={`w-7 h-7 rounded-full border-2 ${
                      playerDraft.skinTone === tone ? 'border-emerald-400 scale-110' : 'border-white/20'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-2">Hair Style</label>
              <select
                value={playerDraft.hairStyle}
                onChange={(e) =>
                  setPlayerDraft({ ...playerDraft, hairStyle: e.target.value as HairStyle })
                }
                className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              >
                {HAIR_STYLES.map((hs) => (
                  <option key={hs} value={hs}>
                    {hs}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-2">Player Boot Color</label>
              <div className="flex items-center gap-3 bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5">
                <input
                  type="color"
                  value={playerDraft.bootColor}
                  onChange={(e) => setPlayerDraft({ ...playerDraft, bootColor: e.target.value })}
                  className="w-7 h-7 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono-tabular text-xs text-slate-300">{playerDraft.bootColor}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
