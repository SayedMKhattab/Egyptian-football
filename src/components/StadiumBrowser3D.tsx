import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Check, CloudRain, Moon, Sun, Sunrise } from 'lucide-react';
import type { LanguageCode, StadiumData, TimeOfDay, WeatherType } from '../types/football';
import { buildStadiumScene } from '../engine/stadiumBuilder';

interface StadiumBrowser3DProps {
  stadiums: StadiumData[];
  selectedStadiumId: string;
  lang?: LanguageCode;
  onSelectStadium: (stadiumId: string, timeOfDay: TimeOfDay, weather: WeatherType) => void;
  onBack: () => void;
}

export const StadiumBrowser3D: React.FC<StadiumBrowser3DProps> = ({
  stadiums,
  selectedStadiumId,
  lang = 'en',
  onSelectStadium,
  onBack,
}) => {
  const isRtl = lang === 'ar';
  const [activeId, setActiveId] = useState(selectedStadiumId);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('Night');
  const [weather, setWeather] = useState<WeatherType>('Clear');
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeStadium = stadiums.find((s) => s.id === activeId) || stadiums[0];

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
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / Math.max(1, container.clientHeight), 0.5, 450);

    const built = buildStadiumScene(
      scene,
      activeStadium,
      timeOfDay,
      weather,
      'Medium',
      false,
      renderer.capabilities.getMaxAnisotropy()
    );

    let orbitAngle = 0.65;
    let orbitRadius = 86;
    let orbitHeight = 38;
    let dragging = false;
    let lastX = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      orbitAngle += (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitRadius = THREE.MathUtils.clamp(orbitRadius + e.deltaY * 0.05, 42, 130);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    const tick = () => {
      if (disposed) return;
      if (!dragging) orbitAngle += 0.0025;
      camera.position.set(Math.cos(orbitAngle) * orbitRadius, orbitHeight, Math.sin(orbitAngle) * orbitRadius);
      camera.lookAt(0, 2, 0);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 80);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      built.dispose();
      renderer.dispose();
      if (dom.parentElement === container) container.removeChild(dom);
    };
  }, [activeStadium, timeOfDay, weather]);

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
            {isRtl ? 'متصفح الملاعب ثلاثية الأبعاد' : '3D Stadium Browser'}
          </h1>
          <p className="text-sm text-slate-400">
            {isRtl
              ? 'اسحب العرض ثلاثي الأبعاد للدوران، ومرر للتكبير والتصغير'
              : 'Modular stadium loader · Drag 3D preview to orbit, scroll to zoom'}
          </p>
        </div>

        <button
          onClick={() => {
            onSelectStadium(activeStadium.id, timeOfDay, weather);
            onBack();
          }}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
        >
          <Check className="w-4 h-4" />
          <span>{isRtl ? `اختيار ${activeStadium.name}` : `Select ${activeStadium.name}`}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stadium List */}
        <div className="space-y-2.5">
          {stadiums.map((s) => {
            const active = s.id === activeStadium.id;
            return (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`w-full text-start p-4 rounded-xl border transition-colors ${
                  active
                    ? 'bg-emerald-500/12 border-emerald-500'
                    : 'bg-[#0e1420] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white text-sm">{s.name}</span>
                  <span className="text-xs font-mono-tabular text-emerald-400">
                    {s.capacity.toLocaleString()}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {s.city}, {s.country} · {s.category} · {s.grassPattern} Turf
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive 3D Preview + Atmosphere Controls */}
        <div className="lg:col-span-2 bg-[#0e1420] border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div ref={mountRef} className="w-full h-[420px] cursor-grab active:cursor-grabbing" />
          <div className="p-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-white">{activeStadium.name}</h2>
              <p className="text-xs text-slate-400">
                {activeStadium.country} · Roof: {activeStadium.roofStyle} · Atmosphere {activeStadium.atmosphereLevel}%
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'Day', icon: Sun },
                  { id: 'Dusk', icon: Sunrise },
                  { id: 'Night', icon: Moon },
                ] as const
              ).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setTimeOfDay(id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    timeOfDay === id
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                      : 'bg-slate-950 text-slate-300 border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{id}</span>
                </button>
              ))}
              <button
                onClick={() => setWeather((w) => (w === 'Clear' ? 'Rain' : w === 'Rain' ? 'Fog' : 'Clear'))}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-950 text-slate-300 border border-white/10 hover:border-white/25"
              >
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                <span>Weather: {weather}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
