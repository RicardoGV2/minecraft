import { Howl, Howler } from 'howler'

export class AudioManager {
  footGrass?: Howl
  footStone?: Howl
  place?: Howl
  break?: Howl
  wind?: Howl
  ui?: Howl
  music?: Howl

  constructor(volume: number) {
    this.setVolume(volume)
    this.safeLoad()
  }

  setVolume(v: number) {
    Howler.volume(v)
  }

  private beep(freq = 440, durMs = 120) {
    try {
      const ctx = Howler.ctx as AudioContext
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.value = 0.15 * Howler.volume()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + durMs / 1000)
    } catch {
      // ignore
    }
  }

  private safeHowl(src: string, loop = false) {
    try {
      return new Howl({ src: [src], loop })
    } catch (e) {
      console.warn('Audio load failed', src, e)
      return undefined
    }
  }

  private safeLoad() {
    this.footGrass = this.safeHowl('/audio/footstep_grass.ogg')
    this.footStone = this.safeHowl('/audio/footstep_stone.ogg')
    this.place = this.safeHowl('/audio/place_block.ogg')
    this.break = this.safeHowl('/audio/break_block.ogg')
    this.wind = this.safeHowl('/audio/wind_loop.ogg', true)
    this.music = this.safeHowl('/audio/minecraft_music.ogg', true)
    this.ui = this.safeHowl('/audio/click.ogg')
    this.wind?.play()
    this.music?.volume(0.35)
    this.music?.play()
  }

  playFoot(step: 'grass' | 'stone') {
    const snd = step === 'grass' ? this.footGrass : this.footStone
    if (snd) {
      snd.rate(0.95 + Math.random() * 0.1)
      snd.play()
    } else {
      this.beep(step === 'grass' ? 520 : 380, 80)
    }
  }
  playPlace() { if (this.place) { this.place.rate(0.95 + Math.random() * 0.1); this.place.play() } else { this.beep(600, 100) } }
  playBreak() { if (this.break) { this.break.rate(0.95 + Math.random() * 0.1); this.break.play() } else { this.beep(200, 120) } }
  playUi() { if (this.ui) { this.ui.play() } else { this.beep(700, 60) } }
}


