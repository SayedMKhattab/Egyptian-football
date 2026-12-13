using NUnit.Framework;
using UnityEngine;
using WorldFootball3D.Gameplay;
using WorldFootball3D.PhysicsEngine;

namespace WorldFootball3D.Tests
{
    public class FootballPhysicsTests
    {
        [Test]
        public void BallKick_SetsVelocityAndLastTouch()
        {
            var go = new GameObject("TestBall");
            var ball = go.AddComponent<BallPhysicsController>();
            var rb = go.GetComponent<Rigidbody>();

            ball.ApplyKick(new Vector3(0f, 5f, 20f), new Vector3(0f, 4f, 0f), 1, 9);

            Assert.Greater(rb.linearVelocity.z, 19.5f);
            Assert.AreEqual(1, ball.LastTouchTeamId);
            Assert.AreEqual(9, ball.LastTouchPlayerId);

            Object.DestroyImmediate(go);
        }

        [Test]
        public void MatchManager_RegistersGoalAndIncrementsScore()
        {
            var go = new GameObject("TestMatch");
            var manager = go.AddComponent<MatchManager>();

            manager.RegisterGoal(true);
            manager.RegisterGoal(true);
            manager.RegisterGoal(false);

            Assert.AreEqual(2, manager.HomeScore);
            Assert.AreEqual(1, manager.AwayScore);

            Object.DestroyImmediate(go);
        }
    }
}
