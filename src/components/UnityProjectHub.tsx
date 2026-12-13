import React, { useState } from 'react';
import JSZip from 'jszip';
import { ArrowLeft, CheckCircle2, Copy, Download, FileCode2, FolderTree, GitBranch, Terminal } from 'lucide-react';

import rootBuildWorkflowRaw from '../../.github/workflows/build.yml?raw';
import gitignoreRaw from '../../WORLD-FOOTBALL-3D/.gitignore?raw';
import gitattributesRaw from '../../WORLD-FOOTBALL-3D/.gitattributes?raw';
import manifestRaw from '../../WORLD-FOOTBALL-3D/Packages/manifest.json?raw';
import projectVersionRaw from '../../WORLD-FOOTBALL-3D/ProjectSettings/ProjectVersion.txt?raw';
import workflowRaw from '../../WORLD-FOOTBALL-3D/.github/workflows/android-build.yml?raw';
import readmeRaw from '../../WORLD-FOOTBALL-3D/Documentation/README.md?raw';
import assetPipelineRaw from '../../WORLD-FOOTBALL-3D/Documentation/ASSET_PIPELINE.md?raw';
import ballPhysicsRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Physics/BallPhysicsController.cs?raw';
import matchManagerRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Gameplay/MatchManager.cs?raw';
import gkAiRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Goalkeeper/GoalkeeperAI.cs?raw';
import teamAiRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/AI/TeamTacticsAI.cs?raw';
import multiplayerRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Multiplayer/LocalMultiplayerManager.cs?raw';
import playerCtrlRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Player/PlayerController.cs?raw';
import kitCustomizerRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Customization/KitMaterialCustomizer.cs?raw';
import localSaveRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/SaveSystem/LocalSaveService.cs?raw';
import settingsMgrRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Settings/GameSettingsManager.cs?raw';
import testsRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Tests/FootballPhysicsTests.cs?raw';
import androidBuildRaw from '../../WORLD-FOOTBALL-3D/Assets/Scripts/Build/AndroidBuildScript.cs?raw';
import pushScriptRaw from '../../WORLD-FOOTBALL-3D/push-to-github.sh?raw';

interface UnityProjectHubProps {
  lang?: 'en' | 'ar';
  onBack: () => void;
}

const ROOT_GITHUB_WORKFLOWS: Array<{ path: string; content: string }> = [
  { path: '/.github/workflows/build.yml', content: rootBuildWorkflowRaw },
];

const UNITY_FILES: Array<{ path: string; content: string }> = [
  { path: '.github/workflows/android-build.yml', content: workflowRaw },
  { path: 'Assets/Scripts/Build/AndroidBuildScript.cs', content: androidBuildRaw },
  { path: 'Assets/Scripts/Gameplay/MatchManager.cs', content: matchManagerRaw },
  { path: 'Assets/Scripts/Physics/BallPhysicsController.cs', content: ballPhysicsRaw },
  { path: 'Assets/Scripts/Player/PlayerController.cs', content: playerCtrlRaw },
  { path: 'Assets/Scripts/Goalkeeper/GoalkeeperAI.cs', content: gkAiRaw },
  { path: 'Assets/Scripts/AI/TeamTacticsAI.cs', content: teamAiRaw },
  { path: 'Assets/Scripts/Multiplayer/LocalMultiplayerManager.cs', content: multiplayerRaw },
  { path: 'Assets/Scripts/Customization/KitMaterialCustomizer.cs', content: kitCustomizerRaw },
  { path: 'Assets/Scripts/Settings/GameSettingsManager.cs', content: settingsMgrRaw },
  { path: 'Assets/Scripts/SaveSystem/LocalSaveService.cs', content: localSaveRaw },
  { path: 'Assets/Scripts/Tests/FootballPhysicsTests.cs', content: testsRaw },
  { path: 'Packages/manifest.json', content: manifestRaw },
  { path: 'ProjectSettings/ProjectVersion.txt', content: projectVersionRaw },
  { path: 'Documentation/README.md', content: readmeRaw },
  { path: 'Documentation/ASSET_PIPELINE.md', content: assetPipelineRaw },
  { path: '.gitignore', content: gitignoreRaw },
  { path: '.gitattributes', content: gitattributesRaw },
  { path: 'push-to-github.sh', content: pushScriptRaw },
];

const ALL_INSPECTABLE_FILES = [...ROOT_GITHUB_WORKFLOWS, ...UNITY_FILES];

export const UnityProjectHub: React.FC<UnityProjectHubProps> = ({ lang = 'en', onBack }) => {
  const isRtl = lang === 'ar';
  const [selectedPath, setSelectedPath] = useState(ALL_INSPECTABLE_FILES[0].path);
  const [downloading, setDownloading] = useState(false);
  const [repoUrl, setRepoUrl] = useState('https://github.com/YOUR_USERNAME/WORLD-FOOTBALL-3D.git');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const selectedFile =
    ALL_INSPECTABLE_FILES.find((f) => f.path === selectedPath) || ALL_INSPECTABLE_FILES[0];
  const pushCommand = `cd WORLD-FOOTBALL-3D && chmod +x push-to-github.sh && ./push-to-github.sh ${repoUrl}`;

  const handleCopyCommand = () => {
    navigator.clipboard?.writeText(pushCommand);
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 1800);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('WORLD-FOOTBALL-3D');
      if (root) {
        UNITY_FILES.forEach((f) => {
          root.file(f.path, f.content);
        });
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'WORLD-FOOTBALL-3D-Unity6-Android.zip';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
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
            {isRtl ? 'بناء الأندرويد APK وملفات المصدر' : 'Android APK Build & Unity 6 Source'}
          </h1>
          <p className="text-sm text-slate-400">
            {isRtl
              ? 'ملف البناء الجاهز لـ GitHub Actions لإخراج APK أندرويد مباشرةً'
              : 'Root GitHub Actions workflow (.github/workflows/build.yml) + Unity 6 Android C# architecture'}
          </p>
        </div>

        <button
          onClick={handleDownloadZip}
          disabled={downloading}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>
            {downloading
              ? isRtl ? 'جاري التجهيز...' : 'Packaging ZIP...'
              : isRtl ? 'تحميل WORLD-FOOTBALL-3D.zip' : 'Download WORLD-FOOTBALL-3D.zip'}
          </span>
        </button>
      </div>

      {/* Honest Environment & Direct GitHub Push Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 mb-2">
            <Terminal className="w-4 h-4" />
            <span>Root & Standalone GitHub Build Workflows Ready</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Run <span className="text-white font-semibold">Actions → Build World Football 3D APK → Run workflow</span> with <span className="text-white font-mono">android-apk</span> to compile a real installable Android <span className="text-white font-mono">.apk</span> via Capacitor + Gradle with <span className="text-emerald-400 font-semibold">zero secrets required</span> (landscape fullscreen, offline WebGL). Optionally switch to <span className="text-white font-mono">unity-android-apk-*</span> if using Unity secrets.
          </p>
        </div>

        <div className="bg-[#0e1420] border border-white/10 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <GitBranch className="w-4 h-4" />
              <span>Direct GitHub Repository Push</span>
            </div>
            <span className="text-[11px] text-slate-400">Includes push-to-github.sh</span>
          </div>
          <input
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/username/WORLD-FOOTBALL-3D.git"
            className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white"
          />
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-emerald-300 truncate">
              {pushCommand}
            </code>
            <button
              onClick={handleCopyCommand}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white shrink-0"
            >
              {copiedCmd ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Repository Browser */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-[#0e1420] border border-white/10 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-3 px-2">
            <FolderTree className="w-4 h-4 text-emerald-400" />
            <span>GitHub Workflows &amp; WORLD-FOOTBALL-3D/ ({ALL_INSPECTABLE_FILES.length} files)</span>
          </div>
          <div className="space-y-1 max-h-[480px] overflow-y-auto">
            {ALL_INSPECTABLE_FILES.map((f) => (
              <button
                key={f.path}
                onClick={() => setSelectedPath(f.path)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-start transition-colors ${
                  selectedPath === f.path
                    ? 'bg-emerald-500/15 border border-emerald-500 text-emerald-300 font-medium'
                    : 'text-slate-300 hover:bg-slate-900'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="truncate font-mono">{f.path}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 bg-[#0b1018] border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/10 bg-slate-950/60 flex items-center justify-between">
            <span className="font-mono text-xs text-emerald-400">{selectedFile.path}</span>
            <span className="text-[11px] text-slate-400 font-mono-tabular">
              {selectedFile.content.split('\n').length} lines
            </span>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 overflow-auto max-h-[480px] leading-relaxed">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
