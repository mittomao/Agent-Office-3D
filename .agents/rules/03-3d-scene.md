# 3D Scene & Robots
Activation: Glob `apps/web/src/{scene,robots,three}/**`

- Meet the performance budget: **60 FPS** on a mid-range laptop, **under 150 draw calls**, and **maximum 4 realtime lights**.
- Use instancing (`<Instances>` / `InstancedMesh`) for repeated meshes (chairs, plants, props).
- Never allocate objects or call React `setState` inside `useFrame`; mutate Three.js/runtime refs directly.
- Dispose manually created geometries, materials, and textures on unmount; use `frameloop="demand"` when the scene is idle.
- Build every furniture item and `Robot` as a self-contained, swappable component with stable props so primitives can later be replaced by `.glb` models (`useGLTF` + Meshopt/Draco) without changing layout or logic.
- Define the office layout in one typed config file with named anchors (`desk-N`, `meeting-N`, `lounge-N`) and exported walkable-area geometry.
- Use an orthographic isometric camera with clamped `OrbitControls` (azimuth, polar, zoom, pan, and damping).
- Implement the robot FSM (`idle -> walking -> sitting -> working -> talking`) driven by a sequential per-agent command queue.
