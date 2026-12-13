using UnityEngine;
using WorldFootball3D.PhysicsEngine;

namespace WorldFootball3D.Player
{
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        [Header("Locomotion & Kinematics")]
        [SerializeField] private float walkSpeed = 3.2f;
        [SerializeField] private float jogSpeed = 6.8f;
        [SerializeField] private float sprintSpeed = 9.6f;
        [SerializeField] private float turnSmoothSpeed = 12f;
        [SerializeField] private Animator animator;

        private CharacterController _cc;
        private Vector3 _velocity;
        private float _kickCooldown;

        public int TeamId { get; set; }
        public int PlayerId { get; set; }
        public bool IsHumanControlled { get; set; }

        private void Awake()
        {
            _cc = GetComponent<CharacterController>();
        }

        public void MoveWithInput(Vector2 moveInput, bool sprinting, float deltaTime)
        {
            _kickCooldown = Mathf.Max(0f, _kickCooldown - deltaTime);
            Vector3 dir = new Vector3(moveInput.x, 0f, moveInput.y);
            float mag = Mathf.Clamp01(dir.magnitude);
            float targetSpeed = mag < 0.1f ? 0f : (sprinting ? sprintSpeed : (mag < 0.45f ? walkSpeed : jogSpeed));

            if (mag > 0.08f)
            {
                Quaternion targetRot = Quaternion.LookRotation(dir.normalized, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, turnSmoothSpeed * deltaTime);
            }

            Vector3 horiz = transform.forward * (targetSpeed * mag);
            _velocity.x = horiz.x;
            _velocity.z = horiz.z;
            _velocity.y = _cc.isGrounded ? -0.5f : _velocity.y - 9.81f * deltaTime;
            _cc.Move(_velocity * deltaTime);

            if (animator != null)
            {
                animator.SetFloat("Speed", targetSpeed * mag, 0.1f, deltaTime);
            }
        }

        public void KickBall(BallPhysicsController ball, Vector3 direction, float power, float loft, Vector3 spin)
        {
            if (ball == null || _kickCooldown > 0f) return;
            Vector3 kickVel = direction.normalized * power + Vector3.up * loft;
            ball.ApplyKick(kickVel, spin, TeamId, PlayerId);
            _kickCooldown = 0.28f;
            if (animator != null) animator.SetTrigger("Kick");
        }
    }
}
