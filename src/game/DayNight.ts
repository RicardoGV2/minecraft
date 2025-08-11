import * as THREE from 'three'

export class DayNightCycle {
  sun: THREE.DirectionalLight
  ambient: THREE.AmbientLight
  time = 0 // seconds
  constructor(scene: THREE.Scene) {
    this.sun = new THREE.DirectionalLight(0xffffff, 1.0)
    this.sun.position.set(0.5, 1, 0.25)
    scene.add(this.sun)
    scene.add(this.sun.target)

    this.ambient = new THREE.AmbientLight(0xffffff, 0.3)
    scene.add(this.ambient)
  }

  update(dt: number) {
    this.time = (this.time + dt) % (24 * 60) // minutes
    const t = (this.time / (24 * 60)) * Math.PI * 2
    const y = Math.sin(t)
    const x = Math.cos(t)
    this.sun.position.set(x, y, 0.25)
    const daylight = Math.max(0.1, y * 0.7 + 0.3)
    this.sun.intensity = daylight
    this.ambient.intensity = 0.15 + daylight * 0.35
  }
}


