**ParticleCue Studio** is a multi-format VFX authoring, preview, live-sync, and portable project sharing workbench for Blockbench Desktop (`5.0.0+`).

### Key Features

- **LumenFX 0.4.0 Live Authoring & Preview**: Photon-style Emitter/Module Inspector (`sprite`, `ribbon`, `beam`, `mesh`), interactive SVG Curve & RGBA Gradient editors, KilaMaterial 6-module composer, **KilaGraph** visual GLSL node shader editor (28 nodes, 5 presets, live WebGL2 check, native `.fsh` export), `.lfmesh` binary decoding, dynamic lights, volumes, decals, and collision.
- **Multi-Format Particle Support**:
  - **Snowstorm / Bedrock (`.particle.json`)**: Visual parameter editor with lossless write-back plus Wintersky preview enhancements (blend/depth modes, flipbook UV/FPS clamping, billboard camera modes, Molang curves, `pre_effect_script`, and deterministic backwards timeline scrubbing).
  - **Effekseer (`.efkefc` / `.efk`)**: Import, inspect, preview, and convert Effekseer packages and binary effects into LumenFX JSON.
  - **Unreal Engine 5 Niagara (`.uasset`) & Unity Shuriken**: Import UE5 Niagara `.uasset` assets alongside live preview and non-destructive parameter overrides preserving compiled programs and `.lfsc` / `.lfvf` references.
  - **Vibrant Visuals (`.texture_set.json`)**: Author and preview PBR texture sets (color, MER, normal/heightmap).
  - **Photon `.fx`**: Zero-dependency lossless GZIP Minecraft NBT reader/writer preserving all unknown compounds and arrays.
  - **KBR 3D Particles**: Full `particle_definitions/*.json` & `particle_models/*.json` editing (`geckolib`, `geometry`, `poly_mesh`, `hardcode`), live material/double-sided/variant switching, and resource-pack export.
- **Live MC Resourcepack Sync & Cross-Machine Portable Projects**:
  - **Live Resourcepack Sync**: Export and synchronize particle assets directly to a target Minecraft resource pack.
  - **One-Click Batch Relink**: Scans missing particle, texture, and shader references and relinks from one asset root folder with ambiguity disambiguation.
  - **Portable ZIP & Self-Contained `.bbmodel`**: Share complete particle projects with textures, `.fsh` shaders, `.lfmesh` meshes, and KBR 3D models.
- **Optional Ecosystem Integration**: Works standalone, and integrates automatically when co-installed with **AnimCue Studio** and **PAL Bend Player Tools**.

### Documentation

- [English Wiki](https://github.com/kltyton/ParticleCue-Studio/wiki) · [中文 Wiki](https://github.com/kltyton/ParticleCue-Studio/wiki/Home-zh)
- [Source Repository](https://github.com/kltyton/ParticleCue-Studio) · [中文说明](https://github.com/kltyton/ParticleCue-Studio/blob/main/README_zh.md)