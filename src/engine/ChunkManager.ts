import * as THREE from 'three'
import { BLOCKS, BlockId } from '../game/Blocks'
import { CHUNK_SIZE_X, CHUNK_SIZE_Y, CHUNK_SIZE_Z, Chunk, chunkKey } from './Chunk'
import { meshChunk } from './VoxelMesher'
import { createNoise, createSeededRng } from './Noise'
import { loadDiffForChunk, saveDiffForChunk } from '../game/Save'

export interface ChunkManagerOptions {
  seed: string
  scene: THREE.Scene
}

export class ChunkManager {
  private readonly scene: THREE.Scene
  private readonly seed: string
  private readonly noise = createNoise('')
  private chunkMap = new Map<string, Chunk>()
  private meshMap = new Map<string, THREE.Mesh>()
  private materialSolid: THREE.MeshLambertMaterial | THREE.MeshPhongMaterial
  private materials: THREE.Material[]
  private texLoader: THREE.TextureLoader
  private rng: () => number

  constructor(opts: ChunkManagerOptions) {
    this.scene = opts.scene
    this.seed = opts.seed
    this.noise = createNoise(this.seed)
    this.rng = createSeededRng(this.seed + ':trees')

    this.materialSolid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    this.texLoader = new THREE.TextureLoader()
    this.materials = this.buildMaterials()
  }

  getChunk(cx: number, cz: number): Chunk {
    const key = chunkKey(cx, cz)
    let c = this.chunkMap.get(key)
    if (!c) {
      c = new Chunk(cx, cz)
      this.generateChunk(c)
      this.applySavedDiff(c)
      this.chunkMap.set(key, c)
    }
    return c
  }

  private applySavedDiff(chunk: Chunk) {
    const diff = loadDiffForChunk(this.seed, chunk.cx, chunk.cz)
    for (const d of diff) {
      const [x, y, z, id] = d
      chunk.set(x, y, z, id as BlockId)
    }
  }

  private generateChunk(chunk: Chunk) {
    const baseX = chunk.cx * CHUNK_SIZE_X
    const baseZ = chunk.cz * CHUNK_SIZE_Z
    const heights = new Int16Array(CHUNK_SIZE_X * CHUNK_SIZE_Z)
    for (let x = 0; x < CHUNK_SIZE_X; x++) {
      for (let z = 0; z < CHUNK_SIZE_Z; z++) {
        const wx = baseX + x
        const wz = baseZ + z
        const h = this.noise.terrainHeight(wx, wz)
        heights[x + z * CHUNK_SIZE_X] = h
        for (let y = 0; y < CHUNK_SIZE_Y; y++) {
          let id = BlockId.Air
          if (y <= h) {
            if (y === h) id = BlockId.Grass
            else if (y > h - 3) id = BlockId.Dirt
            else id = BlockId.Stone
          } else if (y < 60) {
            id = BlockId.Water
          }
          // Simple caves
          const cave = this.noise.cave3D(wx, y, wz)
          if (id !== BlockId.Water && cave > 0.6) id = BlockId.Air

          chunk.set(x, y, z, id)
        }
      }
    }

    // Trees (simple): chance per column, above water line
    for (let x = 0; x < CHUNK_SIZE_X; x++) {
      for (let z = 0; z < CHUNK_SIZE_Z; z++) {
        const h = heights[x + z * CHUNK_SIZE_X]
        if (h < 63) continue
        if (this.rng() < 0.02) {
          const trunkHeight = 4 + Math.floor(this.rng() * 3)
          // trunk
          for (let i = 1; i <= trunkHeight; i++) {
            const yy = h + i
            if (yy >= CHUNK_SIZE_Y) break
            chunk.set(x, yy, z, BlockId.Wood)
          }
          // leaves cube around top
          const topY = h + trunkHeight
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              for (let dz = -2; dz <= 2; dz++) {
                const ax = x + dx
                const ay = topY + dy
                const az = z + dz
                if (ax < 0 || ax >= CHUNK_SIZE_X || az < 0 || az >= CHUNK_SIZE_Z || ay < 0 || ay >= CHUNK_SIZE_Y) continue
                const dist = Math.abs(dx) + Math.abs(dy) + Math.abs(dz)
                if (dist <= 4 && !(dx === 0 && dy === 0 && dz === 0)) {
                  const existing = chunk.get(ax, ay, az)
                  if (existing === BlockId.Air) chunk.set(ax, ay, az, BlockId.Leaf)
                }
              }
            }
          }
        }
      }
    }
    chunk.ready = true
  }

  updateMeshesAround(position: THREE.Vector3, radiusChunks: number) {
    const cx = Math.floor(position.x / CHUNK_SIZE_X)
    const cz = Math.floor(position.z / CHUNK_SIZE_Z)
    for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const ccx = cx + dx
        const ccz = cz + dz
        const c = this.getChunk(ccx, ccz)
        if (c.dirty && c.ready) {
          this.remeshChunk(c)
          c.dirty = false
        }
      }
    }
  }

  private remeshChunk(chunk: Chunk) {
    const key = chunkKey(chunk.cx, chunk.cz)
    const old = this.meshMap.get(key)
    const geom = meshChunk(chunk)
    if (old) {
      // Update geometry in-place to avoid flicker and state churn
      old.geometry.dispose()
      old.geometry = geom
    } else {
      const mesh = new THREE.Mesh(geom, this.materials.length ? this.materials : this.materialSolid)
      mesh.position.set(chunk.cx * CHUNK_SIZE_X, 0, chunk.cz * CHUNK_SIZE_Z)
      mesh.frustumCulled = true
      this.meshMap.set(key, mesh)
      this.scene.add(mesh)
    }
  }

  private buildMaterials(): THREE.Material[] {
    const mats: THREE.Material[] = []
    const make = (id: BlockId, file?: string) => {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: BLOCKS[id].transparent })
      mats[id] = mat
      if (file) {
        const url = `/textures/${file}`
        this.texLoader.load(
          url,
          (tex) => {
            tex.magFilter = THREE.NearestFilter
            tex.minFilter = THREE.NearestFilter
            mat.map = tex
            mat.needsUpdate = true
          }
        )
      }
    }
    make(BlockId.Grass, 'grass.png')
    make(BlockId.Dirt, 'dirt.png')
    make(BlockId.Stone, 'stone.png')
    make(BlockId.Wood, 'wood.png')
    make(BlockId.Leaf, 'leaf.png')
    make(BlockId.Water, 'water.png')
    return mats
  }

  setBlock(world: THREE.Vector3, id: BlockId) {
    const lx = Math.floor(world.x)
    const ly = Math.floor(world.y)
    const lz = Math.floor(world.z)
    const cx = Math.floor(lx / CHUNK_SIZE_X)
    const cz = Math.floor(lz / CHUNK_SIZE_Z)
    const chunk = this.getChunk(cx, cz)
    const x = ((lx % CHUNK_SIZE_X) + CHUNK_SIZE_X) % CHUNK_SIZE_X
    const y = ((ly % CHUNK_SIZE_Y) + CHUNK_SIZE_Y) % CHUNK_SIZE_Y
    const z = ((lz % CHUNK_SIZE_Z) + CHUNK_SIZE_Z) % CHUNK_SIZE_Z
    const prev = chunk.get(x, y, z)
    chunk.set(x, y, z, id)
    saveDiffForChunk(this.seed, cx, cz, x, y, z, id)
    chunk.dirty = true
    return prev
  }

  getBlock(world: THREE.Vector3): BlockId {
    const lx = Math.floor(world.x)
    const ly = Math.floor(world.y)
    const lz = Math.floor(world.z)
    const cx = Math.floor(lx / CHUNK_SIZE_X)
    const cz = Math.floor(lz / CHUNK_SIZE_Z)
    const chunk = this.getChunk(cx, cz)
    const x = ((lx % CHUNK_SIZE_X) + CHUNK_SIZE_X) % CHUNK_SIZE_X
    const y = ((ly % CHUNK_SIZE_Y) + CHUNK_SIZE_Y) % CHUNK_SIZE_Y
    const z = ((lz % CHUNK_SIZE_Z) + CHUNK_SIZE_Z) % CHUNK_SIZE_Z
    return chunk.get(x, y, z)
  }
}


