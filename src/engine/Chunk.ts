import { BlockId } from '../game/Blocks'

export const CHUNK_SIZE_X = 16
export const CHUNK_SIZE_Y = 256
export const CHUNK_SIZE_Z = 16

export type ChunkKey = string

export function chunkKey(cx: number, cz: number): ChunkKey {
  return `${cx}:${cz}`
}

export function worldToChunk(v: { x: number, y: number, z: number }) {
  const cx = Math.floor(v.x / CHUNK_SIZE_X)
  const cz = Math.floor(v.z / CHUNK_SIZE_Z)
  const lx = ((v.x % CHUNK_SIZE_X) + CHUNK_SIZE_X) % CHUNK_SIZE_X
  const ly = ((v.y % CHUNK_SIZE_Y) + CHUNK_SIZE_Y) % CHUNK_SIZE_Y
  const lz = ((v.z % CHUNK_SIZE_Z) + CHUNK_SIZE_Z) % CHUNK_SIZE_Z
  return { cx, cz, lx, ly, lz }
}

export class Chunk {
  readonly cx: number
  readonly cz: number
  readonly blocks: Uint8Array
  dirty = true
  ready = false

  constructor(cx: number, cz: number) {
    this.cx = cx
    this.cz = cz
    this.blocks = new Uint8Array(CHUNK_SIZE_X * CHUNK_SIZE_Y * CHUNK_SIZE_Z)
  }

  index(x: number, y: number, z: number): number {
    return x + CHUNK_SIZE_X * (z + CHUNK_SIZE_Z * y)
  }

  get(x: number, y: number, z: number): BlockId {
    if (x < 0 || x >= CHUNK_SIZE_X || y < 0 || y >= CHUNK_SIZE_Y || z < 0 || z >= CHUNK_SIZE_Z) return BlockId.Air
    return this.blocks[this.index(x, y, z)] as BlockId
  }

  set(x: number, y: number, z: number, id: BlockId): void {
    if (x < 0 || x >= CHUNK_SIZE_X || y < 0 || y >= CHUNK_SIZE_Y || z < 0 || z >= CHUNK_SIZE_Z) return
    this.blocks[this.index(x, y, z)] = id
    this.dirty = true
  }
}


