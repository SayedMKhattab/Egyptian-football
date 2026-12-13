import React, { useState } from 'react';
import {
  Accessibility,
  Gamepad2,
  Globe,
  Layout,
  Monitor,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import type {
  DifficultyLevel,
  GameSettings,
  GraphicsQuality,
  MenuLayout,
  MenuTheme,
} from '../types/football';
import { t } from '../data/localization';
import { getDefaultSettings } from '../systems/localPersistence';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onClose: () => void;
}

type CategoryKey =
  | 'gameplay'
  | 'graphics'
  | 'audio'
  | 'controls'
  | 'language'
  | 'network'
  | 'accessibility'
  | 'ui';

const CATEGORIES: Array<{ id: CategoryKey; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'gameplay', icon: Gamepad2 },
  { id: 'graphics', icon: Monitor },
  { id: 'audio', icon: Volume2 },
  { id: 'controls', icon: Sliders },
  { id: 'language', icon: Globe },
  { id: 'network', icon: Wifi },
  { id: 'accessibility', icon: Accessibility },
  { id: 'ui', icon: Layout },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<CategoryKey>('gameplay');
  const [catOrder, setCatOrder] = useState<CategoryKey[]>(CATEGORIES.map((c) => c.id));
  const copy = t(settings.language.code);
  const isRtl = settings.language.code === 'ar';

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= catOrder.length) return;
    const copyArr = [...catOrder];
    const tmp = copyArr[idx];
    copyArr[idx] = copyArr[target];
    copyArr[target] = tmp;
    setCatOrder(copyArr);
  };

  const applyQualityPreset = (q: GraphicsQuality) => {
    const presetMap: Record<GraphicsQuality, Partial<GameSettings['graphics']>> = {
      Ultra: { quality: 'Ultra', resolutionScale: 1.0, shadowQuality: 'High', crowdQuality: 'High', effectsQuality: 'High' },
      High: { quality: 'High', resolutionScale: 0.95, shadowQuality: 'High', crowdQuality: 'High', effectsQuality: 'High' },
      Medium: { quality: 'Medium', resolutionScale: 0.85, shadowQuality: 'Medium', crowdQuality: 'Medium', effectsQuality: 'Medium' },
      Low: { quality: 'Low', resolutionScale: 0.72, shadowQuality: 'Low', crowdQuality: 'Low', effectsQuality: 'Low' },
    };
    onUpdateSettings({
      ...settings,
      graphics: { ...settings.graphics, ...presetMap[q] },
    });
  };

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0c111a] border border-white/12 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-2xl font-bold text-white">{copy.settings.title}</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onUpdateSettings(getDefaultSettings())}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-300 hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.settings.resetDefaults}</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close Settings"
              className="p-2 rounded-lg bg-slate-900 border border-white/10 text-slate-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Movable Navigation Sidebar */}
          <aside className="md:col-span-4 border-e border-white/10 p-3 space-y-1 overflow-y-auto bg-slate-950/50">
            {catOrder.map((catId, idx) => {
              const meta = CATEGORIES.find((c) => c.id === catId)!;
              const Icon = meta.icon;
              const active = activeCat === catId;
              return (
                <div key={catId} className="flex items-center gap-1">
                  <button
                    onClick={() => setActiveCat(catId)}
                    className={`flex-1 flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{copy.settings.categories[catId]}</span>
                  </button>
                  <div className="flex flex-col">
                    <button
                      onClick={() => moveCategory(idx, -1)}
                      title="Move up"
                      className="px-1.5 text-[10px] text-slate-500 hover:text-white"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => moveCategory(idx, 1)}
                      title="Move down"
                      className="px-1.5 text-[10px] text-slate-500 hover:text-white"
                    >
                      ▼
                    </button>
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Category Controls */}
          <div className="md:col-span-8 p-6 overflow-y-auto space-y-5 text-sm">
            {activeCat === 'gameplay' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Default Difficulty</label>
                  <select
                    value={settings.gameplay.difficulty}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: { ...settings.gameplay, difficulty: e.target.value as DifficultyLevel },
                      })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-white"
                  >
                    {['Beginner', 'Amateur', 'SemiPro', 'Professional', 'WorldClass', 'Legendary'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Match Game Speed</span>
                    <span className="font-mono-tabular text-emerald-400">{settings.gameplay.gameSpeed.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.25}
                    step={0.05}
                    value={settings.gameplay.gameSpeed}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: { ...settings.gameplay, gameSpeed: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Passing Assistance</label>
                    <select
                      value={settings.gameplay.passAssistance}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          gameplay: { ...settings.gameplay, passAssistance: e.target.value as 'Assisted' | 'Semi' | 'Manual' },
                        })
                      }
                      className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                    >
                      <option value="Assisted">Assisted</option>
                      <option value="Semi">Semi-Assisted</option>
                      <option value="Manual">Manual</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Shooting Assistance</label>
                    <select
                      value={settings.gameplay.shotAssistance}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          gameplay: { ...settings.gameplay, shotAssistance: e.target.value as 'Assisted' | 'Semi' | 'Manual' },
                        })
                      }
                      className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                    >
                      <option value="Assisted">Assisted</option>
                      <option value="Semi">Semi-Assisted</option>
                      <option value="Manual">Manual</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Player Auto-Switch</label>
                  <select
                    value={settings.gameplay.autoSwitch}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        gameplay: { ...settings.gameplay, autoSwitch: e.target.value as 'Auto' | 'AirBallsOnly' | 'Manual' },
                      })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="Auto">Automatic</option>
                    <option value="AirBallsOnly">Air Balls Only</option>
                    <option value="Manual">Manual</option>
                  </select>
                </div>
              </div>
            )}

            {activeCat === 'graphics' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-2">Graphics Preset</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['Ultra', 'High', 'Medium', 'Low'] as GraphicsQuality[]).map((q) => (
                      <button
                        key={q}
                        onClick={() => applyQualityPreset(q)}
                        className={`py-2 rounded-lg text-xs font-semibold border ${
                          settings.graphics.quality === q
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-950 text-slate-300 border-white/10'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Render Resolution Scale</span>
                    <span className="font-mono-tabular text-emerald-400">
                      {Math.round(settings.graphics.resolutionScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.0}
                    step={0.05}
                    value={settings.graphics.resolutionScale}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, resolutionScale: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Frame Rate Cap</label>
                    <select
                      value={settings.graphics.fpsLimit}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          graphics: { ...settings.graphics, fpsLimit: Number(e.target.value) as 30 | 60 | 120 },
                        })
                      }
                      className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                    >
                      <option value={30}>30 FPS (Battery Saver)</option>
                      <option value={60}>60 FPS (Smooth Standard)</option>
                      <option value={120}>120 FPS (High Refresh Android)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Shadow Quality</label>
                    <select
                      value={settings.graphics.shadowQuality}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          graphics: { ...settings.graphics, shadowQuality: e.target.value as 'High' | 'Medium' | 'Low' | 'Off' },
                        })
                      }
                      className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                      <option value="Off">Off</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between py-2 border-t border-white/10">
                  <span className="text-xs text-slate-300">Dynamic Resolution Scaling</span>
                  <input
                    type="checkbox"
                    checked={settings.graphics.dynamicResolution}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphics: { ...settings.graphics, dynamicResolution: e.target.checked },
                      })
                    }
                    className="accent-emerald-500"
                  />
                </label>
              </div>
            )}

            {activeCat === 'audio' && (
              <div className="space-y-3.5">
                {(
                  [
                    ['master', 'Master Volume'],
                    ['music', 'Menu & Broadcast Music'],
                    ['commentary', 'Match Commentary'],
                    ['crowd', 'Stadium Crowd Atmosphere'],
                    ['sfx', 'Kick, Post & Net Effects'],
                    ['referee', 'Referee Whistle'],
                    ['player', 'Player Shouts & Footsteps'],
                  ] as const
                ).map(([key, label]) => {
                  const isMuted = settings.audio.muted[key];
                  return (
                    <div key={key} className="bg-slate-950 border border-white/10 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-medium text-slate-200">{label}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs text-emerald-400">
                            {isMuted ? 'MUTED' : `${Math.round(settings.audio[key] * 100)}%`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                audio: {
                                  ...settings.audio,
                                  muted: { ...settings.audio.muted, [key]: !isMuted },
                                },
                              })
                            }
                            aria-label={`Mute ${label}`}
                            className="text-slate-400 hover:text-white"
                          >
                            {isMuted ? (
                              <VolumeX className="w-4 h-4 text-rose-400" />
                            ) : (
                              <Volume2 className="w-4 h-4 text-emerald-400" />
                            )}
                          </button>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        disabled={isMuted}
                        value={settings.audio[key]}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            audio: { ...settings.audio, [key]: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-emerald-500"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {activeCat === 'controls' && (
              <div className="space-y-4">
                <label className="flex items-center justify-between py-2 border-b border-white/10">
                  <span className="text-xs text-slate-200">Show On-Screen Mobile Touch Controls</span>
                  <input
                    type="checkbox"
                    checked={settings.controls.showOnScreenTouch}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        controls: { ...settings.controls, showOnScreenTouch: e.target.checked },
                      })
                    }
                    className="accent-emerald-500"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(
                    [
                      ['joystickSize', 'Joystick Size', 0.7, 1.4],
                      ['buttonSize', 'Action Button Size', 0.7, 1.4],
                      ['buttonOpacity', 'Overlay Opacity', 0.3, 1.0],
                      ['sensitivity', 'Stick Sensitivity', 0.6, 1.8],
                    ] as const
                  ).map(([key, label, min, max]) => (
                    <div key={key}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300">{label}</span>
                        <span className="font-mono-tabular text-emerald-400">
                          {settings.controls[key].toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={0.05}
                        value={settings.controls[key]}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            controls: { ...settings.controls, [key]: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-emerald-500"
                      />
                    </div>
                  ))}
                </div>

                {/* Custom Button Position Adjuster */}
                <div className="bg-slate-950 border border-white/10 rounded-lg p-3">
                  <p className="text-xs font-semibold text-slate-300 mb-2">
                    Custom Shoot & Pass Button Offsets (Mobile HUD %)
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400">Shoot X%: {settings.controls.buttons.shoot.xPercent}%</span>
                      <input
                        type="range"
                        min={65}
                        max={94}
                        value={settings.controls.buttons.shoot.xPercent}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            controls: {
                              ...settings.controls,
                              buttons: {
                                ...settings.controls.buttons,
                                shoot: { ...settings.controls.buttons.shoot, xPercent: Number(e.target.value) },
                              },
                            },
                          })
                        }
                        className="w-full accent-emerald-500"
                      />
                    </div>
                    <div>
                      <span className="text-slate-400">Pass X%: {settings.controls.buttons.pass.xPercent}%</span>
                      <input
                        type="range"
                        min={60}
                        max={90}
                        value={settings.controls.buttons.pass.xPercent}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            controls: {
                              ...settings.controls,
                              buttons: {
                                ...settings.controls.buttons,
                                pass: { ...settings.controls.buttons.pass, xPercent: Number(e.target.value) },
                              },
                            },
                          })
                        }
                        className="w-full accent-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeCat === 'language' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-400">
                  Switch interface language and RTL/LTR layout direction immediately.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() =>
                      onUpdateSettings({ ...settings, language: { code: 'en' } })
                    }
                    className={`p-4 rounded-xl border text-start ${
                      settings.language.code === 'en'
                        ? 'bg-emerald-500/15 border-emerald-500 text-white'
                        : 'bg-slate-950 border-white/10 text-slate-300'
                    }`}
                  >
                    <p className="font-bold">English (LTR)</p>
                    <p className="text-xs text-slate-400 mt-0.5">Standard Left-to-Right menus</p>
                  </button>
                  <button
                    onClick={() =>
                      onUpdateSettings({ ...settings, language: { code: 'ar' } })
                    }
                    className={`p-4 rounded-xl border text-start ${
                      settings.language.code === 'ar'
                        ? 'bg-emerald-500/15 border-emerald-500 text-white'
                        : 'bg-slate-950 border-white/10 text-slate-300'
                    }`}
                  >
                    <p className="font-bold">العربية (RTL)</p>
                    <p className="text-xs text-slate-400 mt-0.5">قوائم واتجاه من اليمين إلى اليسار</p>
                  </button>
                </div>
              </div>
            )}

            {activeCat === 'network' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Device Alias (Local Rooms)</label>
                  <input
                    value={settings.network.deviceAlias}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        network: { ...settings.network, deviceAlias: e.target.value },
                      })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Preferred Offline Transport</label>
                  <select
                    value={settings.network.preferredMethod}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        network: { ...settings.network, preferredMethod: e.target.value as 'WifiDirect' | 'Hotspot' | 'Bluetooth' },
                      })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="WifiDirect">Wi-Fi Direct (Preferred)</option>
                    <option value="Hotspot">Local Wi-Fi / Mobile Hotspot</option>
                    <option value="Bluetooth">Bluetooth Classic (Low-Bandwidth Fallback)</option>
                  </select>
                </div>
                <label className="flex items-center justify-between py-2 border-t border-white/10">
                  <span className="text-xs text-slate-300">Automatic Reconnection on Drop</span>
                  <input
                    type="checkbox"
                    checked={settings.network.autoReconnect}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        network: { ...settings.network, autoReconnect: e.target.checked },
                      })
                    }
                    className="accent-emerald-500"
                  />
                </label>
              </div>
            )}

            {activeCat === 'accessibility' && (
              <div className="space-y-4">
                {(
                  [
                    ['subtitles', 'Commentary Subtitles & Live Event Text'],
                    ['cameraAssist', 'Smooth Camera Tracking Assist'],
                    ['controlAssist', 'Control Target Assist'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between py-2 border-b border-white/10">
                    <span className="text-xs text-slate-200">{label}</span>
                    <input
                      type="checkbox"
                      checked={settings.accessibility[key]}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          accessibility: { ...settings.accessibility, [key]: e.target.checked },
                        })
                      }
                      className="accent-emerald-500"
                    />
                  </label>
                ))}
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Color Filter Profile</label>
                  <select
                    value={settings.accessibility.colorBlindMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        accessibility: {
                          ...settings.accessibility,
                          colorBlindMode: e.target.value as GameSettings['accessibility']['colorBlindMode'],
                        },
                      })
                    }
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="None">Standard Broadcast Colors</option>
                    <option value="Protanopia">Protanopia High Contrast</option>
                    <option value="Deuteranopia">Deuteranopia High Contrast</option>
                    <option value="Tritanopia">Tritanopia High Contrast</option>
                  </select>
                </div>
              </div>
            )}

            {activeCat === 'ui' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-2">Menu Visual Theme</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['EmeraldNight', 'StadiumGold', 'SlateCarbon'] as MenuTheme[]).map((tm) => (
                      <button
                        key={tm}
                        onClick={() => onUpdateSettings({ ...settings, ui: { ...settings.ui, theme: tm } })}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border ${
                          settings.ui.theme === tm
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                            : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        {tm}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-2">Main Menu Layout</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Broadcast', 'CompactGrid', 'ClassicList'] as MenuLayout[]).map((ly) => (
                      <button
                        key={ly}
                        onClick={() => onUpdateSettings({ ...settings, ui: { ...settings.ui, layout: ly } })}
                        className={`py-2 px-3 rounded-lg text-xs font-medium border ${
                          settings.ui.layout === ly
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                            : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        {ly}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Interface Scale</span>
                    <span className="font-mono-tabular text-emerald-400">{Math.round(settings.ui.uiScale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.9}
                    max={1.15}
                    step={0.05}
                    value={settings.ui.uiScale}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        ui: { ...settings.ui, uiScale: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 border-t border-white/10 bg-slate-950/60">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
          >
            {copy.settings.close}
          </button>
        </div>
      </div>
    </div>
  );
};
