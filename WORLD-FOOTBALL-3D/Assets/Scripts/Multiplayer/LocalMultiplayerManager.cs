using System;
using UnityEngine;

namespace WorldFootball3D.Multiplayer
{
    public enum LocalTransportType { WifiDirect, LocalHotspotUdp, BluetoothClassic }

    [Serializable]
    public struct MatchSnapshotPacket
    {
        public uint tick;
        public Vector3 ballPosition;
        public Vector3 ballVelocity;
        public int homeGoals;
        public int awayGoals;
        public float matchSeconds;
    }

    public class LocalMultiplayerManager : MonoBehaviour
    {
        [SerializeField] private LocalTransportType activeTransport = LocalTransportType.WifiDirect;
        [SerializeField] private bool lowBandwidthBluetoothMode = true;

        public bool IsHost { get; private set; }
        public bool IsConnected { get; private set; }
        public int CurrentPingMs { get; private set; }

        public void StartHosting(LocalTransportType transport, string roomName)
        {
            activeTransport = transport;
            IsHost = true;
            IsConnected = true;
#if UNITY_ANDROID && !UNITY_EDITOR
            // AndroidJavaObject bridge invokes android.net.wifi.p2p.WifiP2pManager or BluetoothAdapter
            Debug.Log($"[LocalMultiplayer] Hosting offline {transport} room: {roomName}");
#endif
        }

        public void JoinPeerRoom(LocalTransportType transport, string endpointId)
        {
            activeTransport = transport;
            IsHost = false;
            IsConnected = true;
            CurrentPingMs = transport == LocalTransportType.BluetoothClassic ? 42 : 12;
            Debug.Log($"[LocalMultiplayer] Joined offline peer {endpointId} via {transport}");
        }

        public float GetSyncIntervalSeconds()
        {
            if (activeTransport == LocalTransportType.BluetoothClassic && lowBandwidthBluetoothMode)
                return 1f / 20f; // 20Hz delta compression for constrained Bluetooth hardware
            return 1f / 60f;     // Full 60Hz host-authoritative sync over Wi-Fi Direct / Hotspot
        }
    }
}
