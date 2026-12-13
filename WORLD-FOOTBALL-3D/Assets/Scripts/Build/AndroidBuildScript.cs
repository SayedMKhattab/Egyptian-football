#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace WorldFootball3D.Build
{
    public static class AndroidBuildScript
    {
        private static readonly string[] Scenes =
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

        private static void RunBuild(string outputPath, BuildOptions options)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(outputPath) ?? "Build/Android");
            var buildOptions = new BuildPlayerOptions
            {
                scenes = Scenes,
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
