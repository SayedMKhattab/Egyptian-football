# WORLD FOOTBALL 3D — Unity 6 LTS & Android Source Project

## Overview
`WORLD-FOOTBALL-3D` is a modular Unity 6 LTS (URP) Android football simulation project featuring:
- Articulated humanoid player controller + Animation Rigging IK + 28-state blend tree specification
- Realistic football physics (aerodynamic drag, Magnus spin curve, turf restitution, goalpost collisions)
- Dedicated Goalkeeper AI (trajectory prediction, rush-outs, diving saves, parries, distribution)
- 22-player Team AI with 7 formations (`4-3-3`, `4-4-2`, `4-2-3-1`, `3-5-2`, `3-4-3`, `4-1-4-1`, `5-3-2`) and 7 tactical styles
- Complete football rules engine (halves, extra time, penalties, offside, fouls, cards, VAR/replay)
- Offline local multiplayer architecture (Wi-Fi Direct primary, Local Hotspot UDP, Bluetooth Classic low-bandwidth fallback)
- Full 7-category settings, Arabic RTL / English LTR localization, modular kit materials, stadium loader, and local save persistence

## External Assets & Licensing Notice
To avoid fake placeholders or unauthorized copyrighted assets, binary 3D humanoid `.fbx` models, motion-capture `.anim` clips, licensed club crests, and recorded English/Arabic commentary `.ogg` voice packs are **not bundled** in raw text form.
See `Documentation/ASSET_PIPELINE.md` for exact bone-rigging, URP material slot, and audio pack integration steps.

## Automated Android APK Builds (GitHub Actions)
1. Push this `WORLD-FOOTBALL-3D/` folder as the root of your GitHub repository (`main` branch).
2. Add the following **GitHub Repository Secrets** (`Settings -> Secrets and variables -> Actions`):
   - `UNITY_LICENSE`: Contents of your Unity Personal/Pro `.ulf` license file
   - `UNITY_EMAIL`: Unity account email
   - `UNITY_PASSWORD`: Unity account password
   - For Release APKs only: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASS`, `ANDROID_KEYALIAS_NAME`, `ANDROID_KEYALIAS_PASS`
3. Trigger **Android APK Build (Unity 6 LTS)** in the GitHub Actions tab or push to `main`.
4. Download the verified `.apk` from the workflow **Artifacts** section.
