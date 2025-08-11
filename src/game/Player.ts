import * as THREE from 'three'
import { Input } from '../engine/Input'
import { Physics } from '../engine/Physics'
import { AudioManager } from '../engine/Audio'
import { ChunkManager } from '../engine/ChunkManager'
import { BLOCKS, BlockId } from './Blocks'
import { DayNightCycle } from './DayNight'
import { Clouds } from './Clouds'
import { NetClient } from '../net/Net'

export interface BootstrapOptions {
  container: HTMLElement
  seed: string
  volume: number
  onFps?: (frameMs: number) => void
  onSelectedBlockChange?: (id: number) => void
  onReady?: (api: GameAPI) => void
}

export interface GameAPI {
  setVolume: (v: number) => void
  reloadWorld: (seed: string) => void
}

export function bootstrapGame(opts: BootstrapOptions) {
  const { container } = opts

  // Three.js
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x87ceeb)
  const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000)
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  container.innerHTML = ''
  container.appendChild(renderer.domElement)

  const input = new Input(renderer.domElement)
  input.attach()

  // Systems
  const physics = new Physics()

  let audio = new AudioManager(opts.volume)
  let chunks = new ChunkManager({ seed: opts.seed, scene })
  const dayNight = new DayNightCycle(scene)
  const clouds = new Clouds(scene)
  const net = new NetClient(`ws://${location.hostname}:3001`)
  net.connect()

  // Simple avatar pool for remote peers
  const peerMeshes = new Map<string, THREE.Mesh>()
  // Also add a self avatar so you can see yourself in 3rd person
  const selfMesh = (() => {
    const geo = new THREE.BoxGeometry(0.6, 1.8, 0.6)
    const mat = new THREE.MeshStandardMaterial({ color: 0x66aaff })
    const m = new THREE.Mesh(geo, mat)
    scene.add(m)
    return m
  })()
  function getPeerMesh(id: string) {
    let m = peerMeshes.get(id)
    if (!m) {
      const geo = new THREE.BoxGeometry(0.6, 1.8, 0.6)
      const mat = new THREE.MeshStandardMaterial({ color: 0xffcc66 })
      m = new THREE.Mesh(geo, mat)
      scene.add(m)
      peerMeshes.set(id, m)
    }
    return m
  }

  const api: GameAPI = {
    setVolume: (v) => audio.setVolume(v),
    reloadWorld: (seed: string) => {
      // Recreate world systems with new seed
      scene.clear()
      // Re-add lights after clear
      const dn = new DayNightCycle(scene)
      ;(dayNight as any).sun = dn.sun
      ;(dayNight as any).ambient = dn.ambient
      chunks = new ChunkManager({ seed, scene })
    },
  }
  opts.onReady?.(api)

  // Movement state
  let yaw = 0
  let pitch = 0
  let lastTime = performance.now()
  let accStep = 0
  let grounded = false
  let coyoteTime = 0
  let flyMode = false
  let lastJumpMs = 0
  let lastFoot = 0
  let currentBlock: BlockId = BlockId.Stone
  let cameraMode: 0 | 1 | 2 = 0

  // Player kinematics
  const PLAYER_RADIUS = 0.4
  const PLAYER_HEIGHT = 1.8
  const EYE_HEIGHT = 1.6
  const playerPos = new THREE.Vector3(0, 100, 0)
  const playerVel = new THREE.Vector3(0, 0, 0)

  window.addEventListener('keydown', (e) => {
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5))
      if (n >= 1 && n <= 9) {
        // map number to blocks
        switch (n) {
          case 1: currentBlock = BlockId.Grass; break
          case 2: currentBlock = BlockId.Dirt; break
          case 3: currentBlock = BlockId.Stone; break
          case 4: currentBlock = BlockId.Wood; break
          case 5: currentBlock = BlockId.Leaf; break
          case 6: currentBlock = BlockId.Water; break
          default: currentBlock = BlockId.Stone
        }
        opts.onSelectedBlockChange?.(currentBlock)
      }
    }
    if (e.code === 'KeyF') {
      cameraMode = ((cameraMode + 1) % 3) as 0 | 1 | 2
    }
  })

  function aabbOverlapsSolid(pos: THREE.Vector3): { hit: boolean, blocks: Array<{ x: number, y: number, z: number }> } {
    const blocks: Array<{ x: number, y: number, z: number }> = []
    const minX = Math.floor(pos.x - PLAYER_RADIUS)
    const maxX = Math.floor(pos.x + PLAYER_RADIUS)
    const minY = Math.floor(pos.y)
    const maxY = Math.floor(pos.y + PLAYER_HEIGHT)
    const minZ = Math.floor(pos.z - PLAYER_RADIUS)
    const maxZ = Math.floor(pos.z + PLAYER_RADIUS)
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          const id = chunks.getBlock(new THREE.Vector3(x, y, z))
          if (id !== BlockId.Air && BLOCKS[id].solid) {
            blocks.push({ x, y, z })
          }
        }
      }
    }
    return { hit: blocks.length > 0, blocks }
  }

  function moveAxis(axis: 'x' | 'y' | 'z', delta: number) {
    if (delta === 0) return
    ;(playerPos as any)[axis] += delta
    const { hit, blocks } = aabbOverlapsSolid(playerPos)
    if (!hit) return
    if (axis === 'x') {
      if (delta > 0) {
        // moving +X, push left of nearest block
        const minB = Math.min(...blocks.map(b => b.x))
        playerPos.x = minB - PLAYER_RADIUS - 1e-3
      } else {
        const maxB = Math.max(...blocks.map(b => b.x))
        playerPos.x = maxB + 1 + PLAYER_RADIUS + 1e-3
      }
      playerVel.x = 0
    } else if (axis === 'z') {
      if (delta > 0) {
        const minB = Math.min(...blocks.map(b => b.z))
        playerPos.z = minB - PLAYER_RADIUS - 1e-3
      } else {
        const maxB = Math.max(...blocks.map(b => b.z))
        playerPos.z = maxB + 1 + PLAYER_RADIUS + 1e-3
      }
      playerVel.z = 0
    } else {
      if (delta > 0) {
        const minB = Math.min(...blocks.map(b => b.y))
        playerPos.y = minB - PLAYER_HEIGHT - 1e-3
      } else {
        const maxB = Math.max(...blocks.map(b => b.y))
        playerPos.y = maxB + 1 + 1e-3
        grounded = true
      }
      playerVel.y = 0
    }
  }

  function update(dt: number) {
    const { dx, dy } = input.consumeMouseDelta()
    yaw -= dx * input.sensitivity
    pitch -= dy * input.sensitivity
    pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, pitch))

    const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize()

    const move = new THREE.Vector3()
    if (input.isDown('KeyW')) move.add(forward)
    if (input.isDown('KeyS')) move.sub(forward)
    // Swap strafing: A -> right, D -> left
    if (input.isDown('KeyA')) move.add(right)
    if (input.isDown('KeyD')) move.sub(right)
    if (move.lengthSq() > 0) move.normalize()

    const speed = flyMode ? 8 : 6
    playerVel.x = move.x * speed
    playerVel.z = move.z * speed
    // gravity
    if (!flyMode) playerVel.y += -20 * dt
    grounded = false
    coyoteTime = Math.max(0, coyoteTime - dt)
    // jump / fly toggle on double-tap (edge triggered)
    if (input.consumePressed('Space')) {
      const now = performance.now()
      const fast = now - lastJumpMs < 250
      if (fast) {
        flyMode = !flyMode
        coyoteTime = 0
      } else if (!flyMode && (Math.abs(playerVel.y) < 0.001 || coyoteTime > 0)) {
        playerVel.y = 7
        coyoteTime = 0
      }
      lastJumpMs = now
    }

    // Auto-jump while Space is held: when grounded again, trigger another jump
    if (!flyMode && input.isDown('Space') && (Math.abs(playerVel.y) < 0.001 || coyoteTime > 0)) {
      // ensure we only apply when actually grounded and not immediately after previous jump
      if (coyoteTime > 0) {
        playerVel.y = 7
        coyoteTime = 0
      }
    }

    if (flyMode) {
      const up = input.isDown('Space') ? 1 : 0
      const down = input.isDown('ControlLeft') ? 1 : 0
      playerPos.x += playerVel.x * dt
      playerPos.z += playerVel.z * dt
      playerPos.y += (up - down) * speed * dt
      playerVel.y = 0
    } else {
      // Integrate with simple voxel collision
      moveAxis('x', playerVel.x * dt)
      moveAxis('z', playerVel.z * dt)
      const prevY = playerPos.y
      moveAxis('y', playerVel.y * dt)
      if (playerPos.y === prevY && playerVel.y <= 0) {
        // hit ground this frame
        coyoteTime = 0.12
      }
    }

    // Update camera based on mode
    const look = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))

    if (cameraMode === 0) {
      // First-person
      camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z)
      camera.lookAt(camera.position.clone().add(look))
      selfMesh.visible = false
    } else if (cameraMode === 1) {
      // Third-person straight behind
      const desired = new THREE.Vector3().copy(playerPos)
        .add(new THREE.Vector3(0, 1.2, 0))
        .addScaledVector(look, -4)
      const camPos = adjustCameraForCollision(desired, new THREE.Vector3(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z))
      camera.position.copy(camPos)
      camera.lookAt(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z)
      selfMesh.visible = true
    } else {
      // Over-shoulder: back and to the right
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), look).normalize()
      const desired = new THREE.Vector3().copy(playerPos)
        .add(new THREE.Vector3(0, 1.4, 0))
        .addScaledVector(look, -3.2)
        .addScaledVector(right, 1.1)
      const camPos = adjustCameraForCollision(desired, new THREE.Vector3(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z))
      camera.position.copy(camPos)
      camera.lookAt(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z)
      selfMesh.visible = true
    }
    net.updateSelf(playerPos, yaw)

    // Chunks
    chunks.updateMeshesAround(camera.position, 2)

    // Day/Night
    dayNight.update(dt)
    clouds.update(dt, camera.position)

    // Footsteps
    if (move.lengthSq() > 0.1) {
      lastFoot += dt
      if (lastFoot > 0.4 && grounded) {
        lastFoot = 0
        // rudimentary: grass if above waterline
        const surface = camera.position.y < 60.5 ? 'stone' : 'grass'
        audio.playFoot(surface as 'grass' | 'stone')
      }
    } else {
      lastFoot = 0
    }
  }

  // Interaction
  window.addEventListener('mousedown', (e) => {
    if (document.pointerLockElement !== renderer.domElement) return
    const hit = pickBlock(camera)
    if (!hit) return
    if (e.button === 0) {
      // break
      chunks.setBlock(hit.position, BlockId.Air)
      audio.playBreak()
      // hand swing
      swingHand()
    } else if (e.button === 2) {
      // place
      const placePos = hit.position.clone().add(hit.normal)
      chunks.setBlock(placePos, currentBlock)
      audio.playPlace()
      swingHand()
    }
  })

  window.addEventListener('contextmenu', (e) => {
    if (document.pointerLockElement === renderer.domElement) e.preventDefault()
  })

  function pickBlock(cam: THREE.Camera) {
    const dir = new THREE.Vector3()
    cam.getWorldDirection(dir)
    const pos = new THREE.Vector3().copy(cam.position)
    const step = 0.2
    let lastPos = pos.clone()
    for (let i = 0; i < 200; i++) {
      pos.addScaledVector(dir, step)
      const id = chunks.getBlock(pos)
      if (id !== BlockId.Air && id !== BlockId.Water) {
        const normal = new THREE.Vector3().subVectors(pos, lastPos).normalize().multiplyScalar(-1).round()
        return { position: pos.clone().floor(), normal }
      }
      lastPos.copy(pos)
    }
    return null
  }

  // Camera collision helper to avoid clipping into terrain/trees
  function adjustCameraForCollision(desired: THREE.Vector3, target: THREE.Vector3): THREE.Vector3 {
    const dir = new THREE.Vector3().subVectors(desired, target)
    const dist = dir.length()
    if (dist < 0.01) return desired
    dir.normalize()
    const step = 0.25
    const pos = new THREE.Vector3().copy(target)
    let lastFree = pos.clone()
    for (let t = 0; t < dist; t += step) {
      pos.addScaledVector(dir, step)
      const id = chunks.getBlock(pos)
      if (id !== BlockId.Air && id !== BlockId.Water) {
        return lastFree
      }
      lastFree.copy(pos)
    }
    return desired
  }

  function loop() {
    const now = performance.now()
    const dt = Math.min(0.05, (now - lastTime) / 1000)
    lastTime = now
    accStep += dt
    while (accStep > 1 / 60) {
      physics.step(1 / 60)
      accStep -= 1 / 60
    }

    update(dt)
    // Update self and remote avatars
    selfMesh.position.set(playerPos.x, playerPos.y, playerPos.z)
    selfMesh.rotation.y = yaw
    const active = net.getActivePeers()
    const activeIds = new Set(active.map(p => p.id))
    for (const p of active) {
      const m = getPeerMesh(p.id)
      m.position.set(p.x, p.y, p.z)
      m.rotation.y = p.yaw
    }
    // Remove stale meshes
    for (const [id, mesh] of peerMeshes) {
      if (!activeIds.has(id)) {
        scene.remove(mesh)
        peerMeshes.delete(id)
      }
    }

    renderer.render(scene, camera)
    opts.onFps?.(dt * 1000)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)

  // Chat bridge from UI
  window.addEventListener('chat:send', (e: any) => {
    try {
      const text = String(e.detail || '')
      if (text) net.sendChat(text)
    } catch {}
  })

  // Chat messages are forwarded to App from NetClient (see src/net/Net.ts)

  function onResize() {
    const w = container.clientWidth
    const h = container.clientHeight
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', onResize)

  return () => {
    input.detach()
    window.removeEventListener('resize', onResize)
    renderer.dispose()
    container.innerHTML = ''
  }

  function swingHand() {
    const el = document.querySelector('.hand') as HTMLElement | null
    if (!el) return
    el.style.transform = 'rotate(-20deg) translateY(6px)'
    setTimeout(() => {
      el.style.transform = ''
    }, 90)
  }
}


