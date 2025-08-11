## Voxel Web (Minecraft-like)

A minimal Minecraft-style 3D voxel world in the browser using TypeScript, Three.js, Vite, cannon-es, simplex-noise, and howler.js.

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run the dev server:

   ```bash
   npm run dev
   ```

3. Open the URL printed in the terminal.

### Controls

- WASD: Move
- Mouse: Look (click canvas to lock pointer)
- Space: Jump
- Left click: Break block
- Right click: Place block
- 1-9: Select block family (shown in hotbar)

### Features

- Infinite-ish chunked terrain (16x16x256), seeded 3D noise (plains/hills)
- Face culling and batched geometry with per-vertex colors
- Player with gravity, jump, and collision proxy (physics step placeholder)
- Save per-chunk block diffs in localStorage keyed by seed
- Day/night cycle with ambient + directional lighting
- Howler-based audio with graceful fallbacks if files missing

Place audio files in `public/audio/` named:

- `footstep_grass.ogg`, `footstep_stone.ogg`, `place_block.ogg`, `break_block.ogg`, `wind_loop.ogg`, `click.ogg`

If not present, the engine will synthesize beeps so you still get feedback.

### Textures

Optionally drop block textures into `public/textures/` with these names:

- `grass.png`, `dirt.png`, `stone.png`, `wood.png`, `leaf.png`, `water.png`

The mesher generates UVs and the chunk renderer will use these if present. Nearest filtering is used for a pixelated look. If textures are missing, vertex colors are used instead.

### Adding new blocks

1. Add a new entry in `src/game/Blocks.ts` with an id and color.
2. Update `hotbarIdForNumberKey` mapping if you want it selectable by number.
3. Mesh uses vertex colors; to use textures/atlas, extend `VoxelMesher` to add UVs and a texture material.

### Known limitations

- Physics uses a simple sphere and does not voxel-collide yet.
- Water is not a separate transparent mesh; basic rendering only.
- Mesher is simple face-based culling, not full greedy quad merge (for simplicity).

### Scripts

- `npm run dev` - start dev server
- `npm run build` - typecheck and build
- `npm run preview` - preview production build
- `npm run lint` - lint
- `npm run typecheck` - TS typecheck only
