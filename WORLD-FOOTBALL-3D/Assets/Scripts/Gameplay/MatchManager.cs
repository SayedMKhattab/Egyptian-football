using System;
using UnityEngine;
using WorldFootball3D.PhysicsEngine;

namespace WorldFootball3D.Gameplay
{
    public enum MatchDifficulty { Beginner, Amateur, SemiPro, Professional, WorldClass, Legendary }
    public enum MatchPhase { KickOff, FirstHalf, HalfTime, SecondHalf, ExtraTime1, ExtraTime2, PenaltyShootout, FullTime }

    [Serializable]
    public class MatchConfiguration
    {
        public MatchDifficulty difficulty = MatchDifficulty.Professional;
        public float halfDurationMinutes = 3f;
        public bool extraTimeEnabled = true;
        public bool penaltiesEnabled = true;
        public bool injuriesEnabled = true;
        public bool foulsEnabled = true;
        public bool offsideEnabled = true;
        public string stadiumId = "meridian-arena";
        public string weatherType = "Clear";
        public string timeOfDay = "Night";
    }

    public class MatchManager : MonoBehaviour
    {
        [SerializeField] private BallPhysicsController ball;
        [SerializeField] private MatchConfiguration config = new MatchConfiguration();

        public MatchPhase CurrentPhase { get; private set; } = MatchPhase.FirstHalf;
        public int HomeScore { get; private set; }
        public int AwayScore { get; private set; }
        public float ElapsedSeconds { get; private set; }

        public event Action<int, int> OnScoreChanged;
        public event Action<MatchPhase> OnPhaseChanged;

        public void ConfigureMatch(MatchConfiguration newConfig)
        {
            config = newConfig;
            if (ball != null)
            {
                ball.IsWetPitch = string.Equals(config.weatherType, "Rain", StringComparison.OrdinalIgnoreCase);
            }
        }

        private void Update()
        {
            if (CurrentPhase == MatchPhase.FirstHalf || CurrentPhase == MatchPhase.SecondHalf)
            {
                ElapsedSeconds += Time.deltaTime;
                float halfSeconds = Mathf.Max(30f, config.halfDurationMinutes * 60f);

                if (CurrentPhase == MatchPhase.FirstHalf && ElapsedSeconds >= halfSeconds)
                {
                    SetPhase(MatchPhase.HalfTime);
                }
                else if (CurrentPhase == MatchPhase.SecondHalf && ElapsedSeconds >= halfSeconds * 2f)
                {
                    if (config.extraTimeEnabled && HomeScore == AwayScore)
                        SetPhase(MatchPhase.ExtraTime1);
                    else
                        SetPhase(MatchPhase.FullTime);
                }
            }
        }

        public void RegisterGoal(bool isHomeGoal)
        {
            if (isHomeGoal) HomeScore++;
            else AwayScore++;
            OnScoreChanged?.Invoke(HomeScore, AwayScore);
            ball?.ResetToSpot(new Vector3(0f, 0.12f, 0f));
        }

        public void SetPhase(MatchPhase next)
        {
            CurrentPhase = next;
            OnPhaseChanged?.Invoke(next);
        }
    }
}
