import * as CANNON from 'cannon-es'

export class Physics {
  world: CANNON.World

  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) })
    this.world.broadphase = new CANNON.SAPBroadphase(this.world)
    this.world.allowSleep = true
  }

  step(dt: number) {
    this.world.step(1 / 60, dt, 4)
  }
}

export function createPlayerBody(position = new CANNON.Vec3(0, 80, 0)) {
  const shape = new CANNON.Sphere(0.6)
  const body = new CANNON.Body({ mass: 1, shape, position })
  body.linearDamping = 0.02
  body.fixedRotation = true
  return body
}


