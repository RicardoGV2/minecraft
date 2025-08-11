import * as THREE from 'three'

export interface RemotePeer {
  id: string
  x: number
  y: number
  z: number
  yaw: number
  ts: number
}

export class NetClient {
  private ws?: WebSocket
  readonly id: string
  private readonly url: string
  private lastSend = 0
  peers = new Map<string, RemotePeer>()

  constructor(url: string) {
    // Fallback to same origin host if running on HTTPS or different port
    const host = location.hostname
    const port = (new URL(url, location.origin)).port || '3001'
    this.url = `ws://${host}:${port}`
    this.id = Math.random().toString(36).slice(2)
  }

  connect() {
    try {
      this.ws = new WebSocket(this.url)
      this.ws.onopen = () => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('chat:recv', { detail: { id: 'sys', text: `Connected to relay ${this.url}` } }))
          const el = document.getElementById('relay-status')
          if (el) el.textContent = 'connected'
        }
      }
      this.ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data)
          if (msg.type === 'snapshot' && Array.isArray(msg.peers)) {
            for (const p of msg.peers) this.peers.set(p.id, { ...p, ts: Date.now() })
          } else if (msg.type === 'state') {
            this.peers.set(msg.id, { id: msg.id, x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw, ts: Date.now() })
          } else if (msg.type === 'chat') {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('chat:recv', { detail: { id: msg.id, text: msg.text } }))
            }
          } else if (msg.type === 'join') {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('chat:recv', { detail: { id: 'sys', text: `Player ${String(msg.id).slice(0,4)} joined.` } }))
            }
          } else if (msg.type === 'leave') {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('chat:recv', { detail: { id: 'sys', text: `Player ${String(msg.id).slice(0,4)} left.` } }))
            }
          } else if (msg.type === 'pong') {
            // no-op
          }
        } catch {}
      }
      this.ws.onclose = () => {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('chat:recv', { detail: { id: 'sys', text: 'Disconnected from relay. Reconnecting...' } }))
          const el = document.getElementById('relay-status')
          if (el) el.textContent = 'disconnected'
        }
        setTimeout(() => this.connect(), 4000)
      }
      this.ws.onerror = () => {
        const el = document.getElementById('relay-status')
        if (el) el.textContent = 'error'
      }
    } catch {}
  }

  updateSelf(position: THREE.Vector3, yaw: number) {
    const now = performance.now()
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    if (now - this.lastSend < 120) return
    this.lastSend = now
    const msg = { type: 'state', id: this.id, x: position.x, y: position.y, z: position.z, yaw }
    this.ws.send(JSON.stringify(msg))
  }

  getActivePeers(maxAgeMs = 5000): RemotePeer[] {
    const now = Date.now()
    const res: RemotePeer[] = []
    for (const [id, p] of this.peers) {
      if (id === this.id) continue
      if (now - p.ts < maxAgeMs) res.push(p)
      else this.peers.delete(id)
    }
    return res
  }

  sendChat(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify({ type: 'chat', id: this.id, text }))
    // Echo locally so sender sees their own message immediately
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('chat:recv', { detail: { id: this.id, text } }))
    }
  }
}


