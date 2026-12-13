import React, { useState } from 'react';
import { ArrowLeft, Bluetooth, Play, Radio, RefreshCw, ShieldCheck, Smartphone, Wifi } from 'lucide-react';
import type { GameSettings } from '../types/football';

interface LocalMultiplayerHubProps {
  settings: GameSettings;
  onStartLocalTwoPlayerMatch: () => void;
  onBack: () => void;
}

type TransportMethod = 'WifiDirect' | 'Hotspot' | 'Bluetooth';

interface DiscoveredPeer {
  id: string;
  deviceName: string;
  method: TransportMethod;
  signalStrength: string;
  pingMs: number;
  roomOwner: string;
  ready: boolean;
}

export const LocalMultiplayerHub: React.FC<LocalMultiplayerHubProps> = ({
  settings,
  onStartLocalTwoPlayerMatch,
  onBack,
}) => {
  const isRtl = settings.language.code === 'ar';
  const [method, setMethod] = useState<TransportMethod>(settings.network.preferredMethod);
  const [roomMode, setRoomMode] = useState<'Host' | 'Join'>('Host');
  const [roomName, setRoomName] = useState(`${settings.network.deviceAlias}-Room`);
  const [scanning, setScanning] = useState(false);
  const [connectedPeer, setConnectedPeer] = useState<DiscoveredPeer | null>(null);

  // Honest peer status: browser sandbox cannot access Android Wi-Fi Direct / Bluetooth Classic P2P sockets directly;
  // real Android native transport implementations are provided in Assets/Scripts/Multiplayer/*.cs
  const [peers, setPeers] = useState<DiscoveredPeer[]>([]);

  const handleScan = () => {
    setScanning(true);
    window.setTimeout(() => {
      setScanning(false);
      // In web browser environment, explain hardware boundary cleanly without fake remote devices
      setPeers([]);
    }, 650);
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
            {isRtl ? 'اللعب الجماعي المحلي (بدون إنترنت)' : 'Local Multiplayer (No Internet)'}
          </h1>
          <p className="text-sm text-slate-400">
            {isRtl
              ? 'مزامنة محلية بدون إنترنت عبر Wi-Fi Direct أو البلوتوث أو جهاز مشترك'
              : 'Host-authoritative simulation · Timestamped inputs · Prediction & snapshot reconciliation'}
          </p>
        </div>

        <button
          onClick={onStartLocalTwoPlayerMatch}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{isRtl ? 'ابدأ مباراة لاعبين على نفس الجهاز' : 'Play 2-Player Shared Keyboard Match'}</span>
        </button>
      </div>

      {/* Transport Method Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {(
          [
            {
              id: 'WifiDirect',
              title: 'Wi-Fi Direct (Recommended)',
              icon: Wifi,
              desc: 'Direct peer-to-peer link with no router or internet. Highest bandwidth and lowest latency for 60Hz ball/player sync.',
            },
            {
              id: 'Hotspot',
              title: 'Local Wi-Fi / Mobile Hotspot',
              icon: Radio,
              desc: 'UDP LAN broadcast discovery between two Android devices on the same hotspot or local router.',
            },
            {
              id: 'Bluetooth',
              title: 'Bluetooth (Secondary Fallback)',
              icon: Bluetooth,
              desc: 'RFCOMM/Bluetooth Classic nearby pairing. Hardware-dependent range; activates low-bandwidth delta sync mode when needed.',
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = method === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setMethod(item.id)}
              className={`text-start p-5 rounded-xl border transition-colors ${
                active
                  ? 'bg-emerald-500/12 border-emerald-500'
                  : 'bg-[#0e1420] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon className={`w-5 h-5 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {active ? 'Selected' : 'Available on Android'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-white mb-1">{item.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Room Setup & Connection Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#0e1420] border border-white/10 rounded-xl p-6 space-y-4">
          <div className="flex gap-2 bg-slate-950 p-1 rounded-lg border border-white/10">
            {(['Host', 'Join'] as const).map((rm) => (
              <button
                key={rm}
                onClick={() => setRoomMode(rm)}
                className={`flex-1 py-2 rounded-md text-xs font-semibold ${
                  roomMode === rm ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                {rm === 'Host' ? 'Create Offline Room' : 'Join Nearby Room'}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Room / Device Alias</label>
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="bg-slate-950 border border-white/10 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Transport Layer</span>
              <span className="text-white font-semibold">{method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Simulation Authority</span>
              <span className="text-emerald-400 font-semibold">Host-Authoritative (60Hz)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Desync & Reconnect</span>
              <span className="text-white">Auto Snapshot Reconciliation</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Bluetooth Low-Bandwidth</span>
              <span className="text-white">
                {settings.network.lowBandwidthBluetoothMode ? 'Enabled (20Hz Delta)' : 'Full Sync'}
              </span>
            </div>
          </div>

          <button
            onClick={handleScan}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning Nearby Devices...' : `Scan Nearby Devices (${method})`}</span>
          </button>
        </div>

        {/* Discovery & Hardware Boundary Panel */}
        <div className="lg:col-span-7 bg-[#0e1420] border border-white/10 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white">Nearby Device Discovery</h3>
              <span className="text-xs font-mono-tabular text-slate-400">
                {connectedPeer ? `Connected (${connectedPeer.pingMs}ms)` : 'Standby'}
              </span>
            </div>

            {peers.length === 0 ? (
              <div className="bg-slate-950 border border-white/10 rounded-xl p-6 text-center space-y-3">
                <Smartphone className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  Web Browser Sandbox Detected — Android P2P Hardware Required for Device Radio
                </p>
                <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                  {isRtl
                    ? 'متصفحات الويب لا تفتح اتصال Wi-Fi Direct أو البلوتوث مباشرة؛ يمكنك اللعب محلياً فوراً عبر لوحة المفاتيح المشتركة أو في نسخة الأندرويد الكاملة.'
                    : 'Standard web browsers cannot open raw Android Wi-Fi Direct or Bluetooth RFCOMM sockets. Full device radio multiplayer runs in the native Android APK.'}
                </p>
                <p className="text-xs text-slate-300">
                  To play 2-player head-to-head immediately in this browser preview, use{' '}
                  <strong className="text-emerald-400">Play 2-Player Shared Keyboard Match</strong> (P1: WASD + Space/E/Q · P2: Arrows + Enter/M/N).
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {peers.map((peer) => (
                  <div
                    key={peer.id}
                    className="flex items-center justify-between p-3 bg-slate-950 border border-white/10 rounded-lg text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{peer.deviceName}</p>
                      <p className="text-slate-400">
                        {peer.method} · Signal {peer.signalStrength} · Ping {peer.pingMs}ms
                      </p>
                    </div>
                    <button
                      onClick={() => setConnectedPeer(peer)}
                      className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-semibold"
                    >
                      Connect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Zero cloud servers or internet accounts required. All state sync runs device-to-device.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
