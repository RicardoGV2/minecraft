export class Input {
  private keys = new Set<string>()
  private pressed = new Set<string>()
  private mouseDeltaX = 0
  private mouseDeltaY = 0
  sensitivity = 0.002

  private element: HTMLElement
  constructor(element: HTMLElement) {
    this.element = element
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    this.element.addEventListener('click', () => {
      this.element.requestPointerLock?.()
    })
    document.addEventListener('mousemove', this.onMouseMove)
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('mousemove', this.onMouseMove)
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code)
    if (!e.repeat) this.pressed.add(e.code)
  }
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }
  private onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === this.element) {
      this.mouseDeltaX += e.movementX
      this.mouseDeltaY += e.movementY
    }
  }

  consumeMouseDelta() {
    const dx = this.mouseDeltaX
    const dy = this.mouseDeltaY
    this.mouseDeltaX = 0
    this.mouseDeltaY = 0
    return { dx, dy }
  }

  isDown(code: string) {
    return this.keys.has(code)
  }

  consumePressed(code: string): boolean {
    if (this.pressed.has(code)) {
      this.pressed.delete(code)
      return true
    }
    return false
  }
}


