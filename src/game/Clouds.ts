import * as THREE from 'three'

export class Clouds {
  private group: THREE.Group
  private speed = 2
  private bounds = 512

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group()
    scene.add(this.group)

    // Create simple billboard clouds as flat boxes
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })
    const makeCloud = (x: number, y: number, z: number) => {
      const g = new THREE.Group()
      const parts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(10, 2, 0),
        new THREE.Vector3(-10, 2, 0),
        new THREE.Vector3(5, -1, 0),
        new THREE.Vector3(-6, -1, 0),
      ]
      for (const p of parts) {
        const geo = new THREE.BoxGeometry(8, 3, 8)
        const m = new THREE.Mesh(geo, mat)
        m.position.copy(p)
        g.add(m)
      }
      g.position.set(x, y, z)
      return g
    }

    const rng = (min: number, max: number) => Math.random() * (max - min) + min
    for (let i = 0; i < 20; i++) {
      const x = rng(-this.bounds, this.bounds)
      const z = rng(-this.bounds, this.bounds)
      const y = 120 + Math.random() * 20
      const c = makeCloud(x, y, z)
      ;(c.userData as any).zSpeed = (Math.random() - 0.5) * 0.5
      this.group.add(c)
    }
  }

  update(dt: number, cameraPos: THREE.Vector3) {
    for (const child of this.group.children) {
      const ud = child.userData as any
      const zSpeed = typeof ud.zSpeed === 'number' ? ud.zSpeed : 0
      child.position.x += this.speed * dt
      child.position.z += zSpeed * dt
      // wrap around camera to keep a cloud field without clumping
      let dx = child.position.x - cameraPos.x
      if (dx > this.bounds) child.position.x -= this.bounds * 2
      if (dx < -this.bounds) child.position.x += this.bounds * 2
      let dz = child.position.z - cameraPos.z
      if (dz > this.bounds) child.position.z -= this.bounds * 2
      if (dz < -this.bounds) child.position.z += this.bounds * 2
    }
  }
}

 