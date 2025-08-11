export enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Wood = 4,
  Leaf = 5,
  Water = 6,
}

export interface BlockDef {
  id: BlockId
  name: string
  solid: boolean
  color: [number, number, number]
  transparent?: boolean
  texture?: string
}

export const BLOCKS: Record<BlockId, BlockDef> = {
  [BlockId.Air]: { id: BlockId.Air, name: 'Air', solid: false, color: [0, 0, 0], transparent: true },
  [BlockId.Grass]: { id: BlockId.Grass, name: 'Grass', solid: true, color: [0.3, 0.8, 0.3], texture: 'grass.png' },
  [BlockId.Dirt]: { id: BlockId.Dirt, name: 'Dirt', solid: true, color: [0.5, 0.35, 0.2], texture: 'dirt.png' },
  [BlockId.Stone]: { id: BlockId.Stone, name: 'Stone', solid: true, color: [0.6, 0.6, 0.65], texture: 'stone.png' },
  [BlockId.Wood]: { id: BlockId.Wood, name: 'Wood', solid: true, color: [0.55, 0.38, 0.22], texture: 'wood.png' },
  [BlockId.Leaf]: { id: BlockId.Leaf, name: 'Leaf', solid: true, color: [0.25, 0.65, 0.25], transparent: true, texture: 'leaf.png' },
  [BlockId.Water]: { id: BlockId.Water, name: 'Water', solid: false, color: [0.2, 0.4, 0.9], transparent: true, texture: 'water.png' },
}

export const NUM_HOTBAR_SLOTS = 9

export function hotbarIdForNumberKey(n: number): BlockId {
  // Map 1..9 to some common blocks
  switch (n) {
    case 1: return BlockId.Grass
    case 2: return BlockId.Dirt
    case 3: return BlockId.Stone
    case 4: return BlockId.Wood
    case 5: return BlockId.Leaf
    case 6: return BlockId.Water
    default: return BlockId.Stone
  }
}


