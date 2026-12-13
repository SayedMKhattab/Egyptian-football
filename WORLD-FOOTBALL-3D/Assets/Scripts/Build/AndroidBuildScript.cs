#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace WorldFootball3D.Build
{
    public static class AndroidBuildScript
    {
        private static readonly string[] DefaultScenes =
        {
            "Assets/Scenes/MainMenu.unity",
            "Assets/Scenes/StadiumMatch.unity"
        };

        public static void BuildDebugApk()
        {
            PlayerSettings.Android.useCustomKeystore = false;
            EditorUserBuildSettings.development = true;
            EditorUserBuildSettings.buildAppBundle = false;
            RunBuild("Build/Android/WorldFootball3D-Debug.apk", BuildOptions.Development);
        }

        public static void BuildReleaseApk()
        {
            EditorUserBuildSettings.development = false;
            EditorUserBuildSettings.buildAppBundle = false;
            RunBuild("Build/Android/WorldFootball3D-Release.apk", BuildOptions.None);
        }

        private static string[] ResolveScenes()
        {
            var valid = new List<string>();
            foreach (string path in DefaultScenes)
            {
                if (File.Exists(path)) valid.Add(path);
            }
            if (valid.Count > 0) return valid.ToArray();

            foreach (EditorBuildSettingsScene s in EditorBuildSettings.scenes)
            {
                if (s.enabled && File.Exists(s.path)) valid.Add(s.path);
            }
            if (valid.Count > 0) return valid.ToArray();

            // Generate bootstrap stadium scene cleanly if scenes are not yet committed
            Directory.CreateDirectory("Assets/Scenes");
            const string bootstrapPath = "Assets/Scenes/BootstrapMatch.unity";
            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
            var root = new GameObject("WorldFootball3D_Bootstrap");
            EditorSceneManager.SaveScene(scene, bootstrapPath);
            Debug.Log($"Created bootstrap build scene at {bootstrapPath}");
            return new[] { bootstrapPath };
        }

        private static void RunBuild(string outputPath, BuildOptions options)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(outputPath) ?? "Build/Android");
            var buildOptions = new BuildPlayerOptions
            {
                scenes = ResolveScenes(),
                locationPathName = outputPath,
                target = BuildTarget.Android,
                options = options
            };

            BuildReport report = BuildPipeline.BuildPlayer(buildOptions);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new Exception($"Android APK build failed: {report.summary.result} ({report.summary.totalErrors} errors)");
            }
            Debug.Log($"Android APK succeeded: {outputPath} ({report.summary.totalSize} bytes)");
        }
    }
}
#endif
