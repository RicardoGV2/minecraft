import { BlockId } from './Blocks'

type DiffItem = [number, number, number, number]

function key(seed: string, cx: number, cz: number) {
  return `chunkdiff:${seed}:${cx}:${cz}`
}

export function loadDiffForChunk(seed: string, cx: number, cz: number): DiffItem[] {
  try {
    const k = key(seed, cx, cz)
    const raw = localStorage.getItem(k)
    if (!raw) return []
    const arr = JSON.parse(raw) as DiffItem[]
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function saveDiffForChunk(seed: string, cx: number, cz: number, x: number, y: number, z: number, id: BlockId) {
  const k = key(seed, cx, cz)
  const arr = loadDiffForChunk(seed, cx, cz)
  // Remove any prior entry for same voxel
  const idx = arr.findIndex(d => d[0] === x && d[1] === y && d[2] === z)
  if (idx >= 0) arr.splice(idx, 1)
  arr.push([x, y, z, id])
  localStorage.setItem(k, JSON.stringify(arr))
}


