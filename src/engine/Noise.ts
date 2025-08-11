import { createNoise3D, createNoise2D } from 'simplex-noise'

export function createSeededRng(seed: string): () => number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h += 0x6D2B79F5
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createNoise(seed: string) {
  const rng = createSeededRng(seed)
  const noise2D = createNoise2D(rng)
  const noise3D = createNoise3D(rng)

  function fbm2(x: number, z: number): number {
    let sum = 0
    let amp = 1
    let freq = 0.0025
    for (let i = 0; i < 5; i++) {
      sum += amp * noise2D(x * freq, z * freq)
      amp *= 0.5
      freq *= 2
    }
    return sum
  }

  function biomeHeight(x: number, z: number): number {
    const h = fbm2(x, z)
    // Plains vs hills
    const hills = Math.max(0, fbm2(x * 0.3, z * 0.3))
    const base = 64 + h * 14
    return base + hills * 22
  }

  function terrainHeight(x: number, z: number): number {
    return Math.floor(biomeHeight(x, z))
  }

  function cave3D(x: number, y: number, z: number): number {
    const n = noise3D(x * 0.02, y * 0.02, z * 0.02)
    return n
  }

  return { terrainHeight, cave3D }
}


