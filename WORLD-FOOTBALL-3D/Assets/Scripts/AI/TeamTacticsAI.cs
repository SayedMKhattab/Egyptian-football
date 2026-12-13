using UnityEngine;

namespace WorldFootball3D.AI
{
    public enum FormationType { F433, F442, F4231, F352, F343, F4141, F532 }
    public enum TacticalStyle { Possession, Counterattack, HighPress, LowBlock, WideAttack, Direct, Defensive }

    public class TeamTacticsAI : MonoBehaviour
    {
        [SerializeField] private FormationType formation = FormationType.F433;
        [SerializeField] private TacticalStyle tacticalStyle = TacticalStyle.Possession;
        [SerializeField] private float pitchHalfWidth = 34f;
        [SerializeField] private float pitchHalfLength = 52.5f;

        public Vector3 ComputeAnchorPosition(int slotIndex, bool isHomeTeam, Vector3 ballPos, bool teamInPossession)
        {
            Vector2 norm = GetNormalizedSlot(formation, slotIndex);
            float dir = isHomeTeam ? 1f : -1f;

            float styleOffsetZ = tacticalStyle switch
            {
                TacticalStyle.HighPress => 9f * dir,
                TacticalStyle.LowBlock or TacticalStyle.Defensive => -8f * dir,
                TacticalStyle.Counterattack when teamInPossession => 11f * dir,
                _ => 0f
            };

            float x = Mathf.Clamp(norm.x * pitchHalfWidth * 0.85f * dir + ballPos.x * 0.25f, -pitchHalfWidth + 2f, pitchHalfWidth - 2f);
            float z = Mathf.Clamp(norm.y * pitchHalfLength * 0.78f * dir + ballPos.z * 0.42f + styleOffsetZ, -pitchHalfLength + 3f, pitchHalfLength - 3f);
            return new Vector3(x, 0f, z);
        }

        private static Vector2 GetNormalizedSlot(FormationType f, int index)
        {
            return index switch
            {
                0 => new Vector2(0f, -0.92f),
                1 => new Vector2(0.72f, -0.62f),
                2 => new Vector2(0.25f, -0.68f),
                3 => new Vector2(-0.25f, -0.68f),
                4 => new Vector2(-0.72f, -0.62f),
                5 => new Vector2(0f, -0.35f),
                6 => new Vector2(0.42f, -0.20f),
                7 => new Vector2(-0.42f, -0.20f),
                8 => new Vector2(0.68f, f == FormationType.F442 ? -0.15f : 0.28f),
                9 => new Vector2(0f, 0.42f),
                _ => new Vector2(-0.68f, f == FormationType.F442 ? -0.15f : 0.28f),
            };
        }
    }
}
