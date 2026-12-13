using System;
using UnityEngine;
using UnityEngine.Audio;
using WorldFootball3D.SaveSystem;

namespace WorldFootball3D.Settings
{
    public enum GraphicsTier { Low, Medium, High, Ultra }

    [Serializable]
    public class GameSettingsPayload
    {
        public GraphicsTier graphicsTier = GraphicsTier.High;
        public int targetFrameRate = 60;
        public float masterVolume = 0.85f;
        public float musicVolume = 0.65f;
        public float commentaryVolume = 0.80f;
        public float crowdVolume = 0.75f;
        public float sfxVolume = 0.85f;
        public float refereeVolume = 0.85f;
        public float playerVolume = 0.75f;
        public string languageCode = "en";
    }

    public class GameSettingsManager : MonoBehaviour
    {
        [SerializeField] private AudioMixer masterMixer;
        public GameSettingsPayload Current { get; private set; }

        private void Awake()
        {
            Current = LocalSaveService.LoadJson("settings", new GameSettingsPayload());
            ApplyAll();
        }

        public void ApplyAll()
        {
            QualitySettings.SetQualityLevel((int)Current.graphicsTier, true);
            Application.targetFrameRate = Current.targetFrameRate;

            SetMixerChannel("MasterVol", Current.masterVolume);
            SetMixerChannel("MusicVol", Current.musicVolume);
            SetMixerChannel("CommentaryVol", Current.commentaryVolume);
            SetMixerChannel("CrowdVol", Current.crowdVolume);
            SetMixerChannel("SfxVol", Current.sfxVolume);
            SetMixerChannel("RefereeVol", Current.refereeVolume);
            SetMixerChannel("PlayerVol", Current.playerVolume);

            LocalSaveService.SaveJson("settings", Current);
        }

        private void SetMixerChannel(string paramName, float linear01)
        {
            if (masterMixer == null) return;
            float db = linear01 <= 0.001f ? -80f : Mathf.Log10(Mathf.Clamp01(linear01)) * 20f;
            masterMixer.SetFloat(paramName, db);
        }
    }
}
