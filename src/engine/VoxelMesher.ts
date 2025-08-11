import * as THREE from 'three'
import { BLOCKS, BlockId } from '../game/Blocks'
import { CHUNK_SIZE_X, CHUNK_SIZE_Y, CHUNK_SIZE_Z, Chunk } from './Chunk'

// note: directions array removed (unused)

export function meshChunk(chunk: Chunk) {
  const byBlock: Record<number, { v: number[]; c: number[]; uv: number[]; i: number[] }> = {}
  const ensure = (k: number) => (byBlock[k] ||= { v: [], c: [], uv: [], i: [] })

  const pushFace = (arr: { v: number[]; c: number[]; uv: number[]; i: number[] }, x: number, y: number, z: number, normal: [number, number, number], color: [number, number, number]) => {
    const indexBase = arr.v.length / 3
    const u = normal[0] !== 0 ? [0, 0, 1] : normal[1] !== 0 ? [1, 0, 0] : [1, 0, 0]
    const v = normal[0] !== 0 ? [0, 1, 0] : normal[1] !== 0 ? [0, 0, 1] : [0, 1, 0]
    const nx = normal[0], ny = normal[1], nz = normal[2]

    // Offset slightly to reduce z-fighting for transparent blocks
    const ox = x + (nx > 0 ? 1 : 0)
    const oy = y + (ny > 0 ? 1 : 0)
    const oz = z + (nz > 0 ? 1 : 0)

    const p0 = [ox, oy, oz]
    const p1 = [ox + u[0], oy + u[1], oz + u[2]]
    const p2 = [ox + u[0] + v[0], oy + u[1] + v[1], oz + u[2] + v[2]]
    const p3 = [ox + v[0], oy + v[1], oz + v[2]]

    const quad = [p0, p1, p2, p3]
    for (const p of quad) {
      arr.v.push(p[0], p[1], p[2])
      arr.c.push(color[0], color[1], color[2])
    }
    // UVs for textures
    arr.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    if (ny > 0) {
      arr.i.push(indexBase + 2, indexBase + 1, indexBase + 0, indexBase + 3, indexBase + 2, indexBase + 0)
    } else {
      arr.i.push(indexBase + 0, indexBase + 1, indexBase + 2, indexBase + 0, indexBase + 2, indexBase + 3)
    }
  }

  for (let y = 0; y < CHUNK_SIZE_Y; y++) {
    for (let z = 0; z < CHUNK_SIZE_Z; z++) {
      for (let x = 0; x < CHUNK_SIZE_X; x++) {
        const id = chunk.get(x, y, z)
        if (id === BlockId.Air) continue
        const def = BLOCKS[id]

        // For each face, if neighbor is empty or transparent, draw the face
        const neighbors: [number, number, number, [number, number, number]][] = [
          [1, 0, 0, [1, 0, 0]],
          [-1, 0, 0, [-1, 0, 0]],
          [0, 1, 0, [0, 1, 0]],
          [0, -1, 0, [0, -1, 0]],
          [0, 0, 1, [0, 0, 1]],
          [0, 0, -1, [0, 0, -1]],
        ]

        for (const [dx, dy, dz, normal] of neighbors) {
          const nid = chunk.get(x + dx, y + dy, z + dz)
          const nde = BLOCKS[nid]
          const emptyOrTransparent = nid === BlockId.Air || (!nde.solid)
          if (emptyOrTransparent) {
            pushFace(ensure(id), x, y, z, normal as [number, number, number], def.color)
          }
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  const vertices: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  let vertOffset = 0
  for (const key of Object.keys(byBlock)) {
    const id = Number(key)
    const seg = byBlock[id]
    const start = indices.length
    for (let k = 0; k < seg.i.length; k++) indices.push(seg.i[k] + vertOffset / 3)
    vertices.push(...seg.v)
    colors.push(...seg.c)
    uvs.push(...seg.uv)
    const count = indices.length - start
    geometry.addGroup(start, count, id)
    vertOffset += seg.v.length
  }

  if (vertices.length === 0) return geometry
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}


