using UnityEngine;
using WorldFootball3D.Gameplay;
using WorldFootball3D.PhysicsEngine;

namespace WorldFootball3D.Goalkeeper
{
    public class GoalkeeperAI : MonoBehaviour
    {
        [SerializeField] private int teamId;
        [SerializeField] private Transform goalCenter;
        [SerializeField] private float goalWidth = 7.32f;
        [SerializeField] private float reflexesSkill = 0.82f;
        [SerializeField] private Animator animator;

        private Rigidbody _ballRb;
        private BallPhysicsController _ball;
        private float _diveCooldown;
        private float _reactionDelay = 0.14f;

        public void SetDifficulty(MatchDifficulty difficulty)
        {
            _reactionDelay = difficulty switch
            {
                MatchDifficulty.Beginner => 0.42f,
                MatchDifficulty.Amateur => 0.30f,
                MatchDifficulty.SemiPro => 0.22f,
                MatchDifficulty.Professional => 0.14f,
                MatchDifficulty.WorldClass => 0.08f,
                _ => 0.04f,
            };
        }

        public void BindBall(BallPhysicsController ballController)
        {
            _ball = ballController;
            _ballRb = ballController.GetComponent<Rigidbody>();
        }

        private void Update()
        {
            if (_ball == null || _ballRb == null || goalCenter == null) return;
            _diveCooldown = Mathf.Max(0f, _diveCooldown - Time.deltaTime);

            Vector3 ballPos = _ball.transform.position;
            Vector3 ballVel = _ballRb.linearVelocity;
            Vector3 toBall = ballPos - goalCenter.position;
            float forwardDir = Mathf.Sign(-goalCenter.position.z);

            bool movingTowardGoal = (forwardDir > 0f && ballVel.z < -3.5f) || (forwardDir < 0f && ballVel.z > 3.5f);
            if (movingTowardGoal && Mathf.Abs(ballVel.z) > 0.5f && _diveCooldown <= 0f)
            {
                float timeToLine = (goalCenter.position.z - ballPos.z) / ballVel.z;
                if (timeToLine > 0f && timeToLine < 0.75f)
                {
                    float predictedX = ballPos.x + ballVel.x * timeToLine * reflexesSkill;
                    if (Mathf.Abs(predictedX) <= goalWidth * 0.65f)
                    {
                        TriggerDivingSave(predictedX - transform.position.x);
                        return;
                    }
                }
            }

            // Bisector arc positioning
            float targetX = Mathf.Clamp(ballPos.x * 0.35f, -goalWidth * 0.42f, goalWidth * 0.42f);
            float advance = Mathf.Clamp(1.2f + (20f - Mathf.Min(20f, toBall.magnitude)) * 0.15f, 1.0f, 4.0f);
            Vector3 targetPos = new Vector3(targetX, transform.position.y, goalCenter.position.z + forwardDir * advance);
            transform.position = Vector3.MoveTowards(transform.position, targetPos, 5.5f * Time.deltaTime);
            transform.LookAt(new Vector3(ballPos.x, transform.position.y, ballPos.z));
        }

        private void TriggerDivingSave(float lateralDelta)
        {
            _diveCooldown = 0.85f + _reactionDelay;
            if (animator != null)
            {
                animator.SetTrigger(lateralDelta < 0f ? "DiveLeft" : "DiveRight");
            }
            transform.position += Vector3.right * Mathf.Sign(lateralDelta) * 1.35f;
        }
    }
}
