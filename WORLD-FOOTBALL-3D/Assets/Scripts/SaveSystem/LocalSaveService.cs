using System;
using System.IO;
using UnityEngine;

namespace WorldFootball3D.SaveSystem
{
    public static class LocalSaveService
    {
        private static string SaveDir => Path.Combine(Application.persistentDataPath, "WorldFootball3D");

        public static void SaveJson<T>(string slotName, T data)
        {
            Directory.CreateDirectory(SaveDir);
            string path = Path.Combine(SaveDir, $"{slotName}.json");
            string backupPath = Path.Combine(SaveDir, $"{slotName}.bak.json");
            string json = JsonUtility.ToJson(data, true);

            if (File.Exists(path))
            {
                File.Copy(path, backupPath, true);
            }
            File.WriteAllText(path, json);
        }

        public static T LoadJson<T>(string slotName, T fallback)
        {
            string path = Path.Combine(SaveDir, $"{slotName}.json");
            string backupPath = Path.Combine(SaveDir, $"{slotName}.bak.json");
            try
            {
                if (File.Exists(path))
                    return JsonUtility.FromJson<T>(File.ReadAllText(path));
                if (File.Exists(backupPath))
                    return JsonUtility.FromJson<T>(File.ReadAllText(backupPath));
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[LocalSaveService] Load fallback for {slotName}: {ex.Message}");
            }
            return fallback;
        }
    }
}
