# External Asset & Licensing Pipeline Specification

Because World Football 3D does not ship placeholder primitive characters or unauthorized copyrighted clubs/audio, integrate production binary assets using these exact specifications:

## 1. Humanoid Footballer Models (`Assets/Art/Characters/`)
- **Format**: `.fbx` rigged with **Unity Humanoid Avatar** (standard Mecanim T-pose).
- **LODs**: LOD0 (12k–18k tris for close-up), LOD1 (6k tris midfield), LOD2 (2.5k tris wide camera).
- **Material Slots (Modular)**:
  1. `Mat_Jersey` (URP Lit, `_BaseColor` + `_SecondaryColor` + squad number decal UV)
  2. `Mat_Shorts` (URP Lit, roughness 0.82)
  3. `Mat_Socks` (URP Lit, roughness 0.85)
  4. `Mat_Boots` (URP Lit, roughness 0.35, metalness 0.2)
  5. `Mat_Skin` (URP Lit, subsurface/smoothness calibrated)
  6. `Mat_Hair` (Alpha-clipped or sculpted hair mesh)

## 2. Motion Capture Animation Clips (`Assets/Art/Animations/`)
Required 28-clip Humanoid Animator Controller states:
1. Walk, 2. Jog, 3. Sprint, 4. Dribble, 5. CloseControl, 6. LongControl,
7. LeftPass, 8. RightPass, 9. ShortPass, 10. ThroughBall, 11. Cross, 12. LongPass,
13. Shoot, 14. Volley, 15. Header, 16. BicycleKick, 17. SlideTackle, 18. StandingTackle,
19. Interception, 20. BallShield, 21. SkillMove, 22. Celebration, 23. Disappointment,
24. InjuryReaction, 25. Fall, 26. GetUp, 27. GoalCelebration, 28. Substitution.

## 3. Commentary Audio Packs (`Assets/Audio/Commentary/{en|ar}/`)
- `.ogg` Vorbis compressed (44.1kHz mono) keyed by `CommentaryEventId` (`kickoff`, `goal_home`, `goal_away`, `save_diving`, `woodwork`, `yellow_card`, `red_card`, `fulltime`).

## 4. Team & League JSON Datasets (`Assets/Resources/Database/`)
- Import custom or licensed datasets via `TeamDatasetImporter` matching the `TeamData` JSON schema.
