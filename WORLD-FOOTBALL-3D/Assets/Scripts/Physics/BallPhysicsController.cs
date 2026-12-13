using UnityEngine;

namespace WorldFootball3D.PhysicsEngine
{
    [RequireComponent(typeof(Rigidbody), typeof(SphereCollider))]
    public class BallPhysicsController : MonoBehaviour
    {
        [Header("FIFA Ball Physical Constants")]
        [SerializeField] private float ballMassKg = 0.43f;
        [SerializeField] private float airDragCoeff = 0.024f;
        [SerializeField] private float magnusCoeff = 0.038f;
        [SerializeField] private float dryGrassFriction = 1.35f;
        [SerializeField] private float wetGrassFriction = 0.82f;

        private Rigidbody _rb;
        public Vector3 AngularSpin { get; set; }
        public bool IsWetPitch { get; set; }
        public int LastTouchTeamId { get; private set; } = -1;
        public int LastTouchPlayerId { get; private set; } = -1;

        private void Awake()
        {
            _rb = GetComponent<Rigidbody>();
            _rb.mass = ballMassKg;
            _rb.interpolation = RigidbodyInterpolation.Interpolate;
            _rb.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
        }

        private void FixedUpdate()
        {
            Vector3 velocity = _rb.linearVelocity;
            float speed = velocity.magnitude;

            if (speed > 0.05f)
            {
                // Aerodynamic drag force opposing motion
                Vector3 dragForce = -velocity.normalized * (airDragCoeff * speed * speed);
                _rb.AddForce(dragForce, ForceMode.Force);

                // Magnus effect (spin x velocity) for curved shots & crosses
                Vector3 magnusForce = Vector3.Cross(AngularSpin, velocity) * magnusCoeff;
                _rb.AddForce(magnusForce, ForceMode.Force);
            }

            // Ground rolling friction scaled by weather condition
            if (transform.position.y <= 0.14f && Mathf.Abs(velocity.y) < 0.35f)
            {
                float friction = IsWetPitch ? wetGrassFriction : dryGrassFriction;
                Vector3 horiz = new Vector3(velocity.x, 0f, velocity.z);
                _rb.AddForce(-horiz * friction, ForceMode.Acceleration);
                AngularSpin = Vector3.Lerp(AngularSpin, Vector3.zero, Time.fixedDeltaTime * 1.8f);
            }
        }

        public void ApplyKick(Vector3 impulseVelocity, Vector3 spinRadPerSec, int teamId, int playerId)
        {
            _rb.linearVelocity = impulseVelocity;
            AngularSpin = spinRadPerSec;
            LastTouchTeamId = teamId;
            LastTouchPlayerId = playerId;
        }

        public void ResetToSpot(Vector3 position)
        {
            _rb.linearVelocity = Vector3.zero;
            _rb.angularVelocity = Vector3.zero;
            AngularSpin = Vector3.zero;
            transform.position = position;
        }
    }
}
