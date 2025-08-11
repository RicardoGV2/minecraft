import { useEffect, useMemo, useRef, useState } from 'react'
import './index.css'
import './styles.css'

import { bootstrapGame } from './game/Player'
import type { GameAPI } from './game/Player'
import { formatFps } from './game/UI'
import { Inventory } from './game/Inventory'
import { BLOCKS, BlockId } from './game/Blocks'

function App() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [fps, setFps] = useState<number>(0)
  const [seed, setSeed] = useState<string>(() => localStorage.getItem('world.seed') || 'voxel')
  const [volume, setVolume] = useState<number>(() => Number(localStorage.getItem('audio.volume') ?? 0.5))
  const [selected, setSelected] = useState<number>(1)
  const [invOpen, setInvOpen] = useState(false)
  const inventoryRef = useRef(new Inventory())
  const [chatOpen, setChatOpen] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chatLog, setChatLog] = useState<Array<{ id: string, text: string }>>([])

  const apiRef = useRef<GameAPI | null>(null)
  const fpsSamples = useMemo<number[]>(() => [], [])

  useEffect(() => {
    if (!containerRef.current) return
    const dispose = bootstrapGame({
      container: containerRef.current,
      seed,
      volume,
      onFps: (frameMs) => {
        fpsSamples.push(frameMs)
        if (fpsSamples.length > 20) fpsSamples.shift()
        const avg = fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length
        setFps(1000 / avg)
      },
      onSelectedBlockChange: (id) => setSelected(id),
      onReady: (api) => {
        apiRef.current = api
      },
    })
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'i') {
        setInvOpen(v => !v)
        if (!invOpen) {
          document.exitPointerLock?.()
        } else {
          containerRef.current?.requestPointerLock?.()
        }
      }
      if (e.key === 'Enter') {
        const target = e.target as HTMLElement | null
        const isTyping = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
        if (isTyping) return
        setChatOpen((v) => {
          const next = !v
          if (next) {
            document.exitPointerLock?.()
            setTimeout(() => {
              const el = document.querySelector('#chat-input') as HTMLInputElement | null
              el?.focus()
            }, 0)
          } else {
            containerRef.current?.requestPointerLock?.()
          }
          return next
        })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    // Show a system hint message so users see where chat appears
    setChatLog((log) => [...log, { id: 'sys', text: 'Press Enter to chat. Messages appear here.' }])
    const onChatRecv = (e: any) => {
      const { id, text } = e.detail || {}
      if (text) setChatLog((log) => [...log, { id, text }])
    }
    window.addEventListener('chat:recv', onChatRecv)
    return () => {
      window.removeEventListener('chat:recv', onChatRecv)
      window.removeEventListener('keydown', onKeyDown)
      dispose()
    }
  }, [seed, volume, fpsSamples])

  useEffect(() => {
    localStorage.setItem('audio.volume', String(volume))
    apiRef.current?.setVolume(volume)
  }, [volume])

  useEffect(() => {
    localStorage.setItem('world.seed', seed)
  }, [seed])

  return (
    <div className="game-root">
      <div className="game-canvas" ref={containerRef} />

      <div className="overlay">
        <div className="crosshair">+</div>
        <div className="hand">🤚</div>

         <div className="top-left">
          <div>FPS: {formatFps(fps)}</div>
          <div>
            Seed:
            <input
              className="seed-input"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              onBlur={() => apiRef.current?.reloadWorld(seed)}
            />
         </div>
         <div className="top-left" style={{ top: 60 }}>
           <div>Relay: <span id="relay-status">connecting…</span></div>
         </div>
        </div>

        <div className="bottom-center hotbar">
          {inventoryRef.current.slots.slice(0, 9).map((slot, idx) => {
            const def = BLOCKS[slot.id as BlockId]
            const tex = def.texture ? `/textures/${def.texture}` : ''
            const style = tex ? { backgroundImage: `url(${tex})` } : { backgroundColor: `rgb(${def.color[0]*255}, ${def.color[1]*255}, ${def.color[2]*255})` }
            return (
              <div key={idx} className={"slot" + (selected === idx + 1 ? ' selected' : '')}>
                <div className="icon" style={style} />
                <div className="count">{slot.count}</div>
              </div>
            )
          })}
        </div>

        <div className="top-right">
          <label>
            Volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </label>
        </div>
        {invOpen && (
          <div className="inventory-modal">
            <div className="inventory-grid">
              {inventoryRef.current.slots.map((slot, idx) => (
                <div key={idx} className="inv-slot" draggable onDragStart={(e) => e.dataTransfer?.setData('text/plain', String(idx))}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const from = Number(e.dataTransfer?.getData('text/plain'))
                    const slots = inventoryRef.current.slots as any
                    const tmp = slots[from]
                    slots[from] = slots[idx]
                    slots[idx] = tmp
                    // force rerender by toggling state
                    setSelected(s => s)
                  }}>
                  {(() => {
                    const def = BLOCKS[slot.id as BlockId]
                    const tex = def.texture ? `/textures/${def.texture}` : ''
                    const style = tex ? { backgroundImage: `url(${tex})` } : { backgroundColor: `rgb(${def.color[0]*255}, ${def.color[1]*255}, ${def.color[2]*255})` }
                    return <div className="icon" style={style} />
                  })()}
                  <div className="count">{slot.count}</div>
                </div>
              ))}
            </div>
            <div className="hint">Press I to close (pointer will lock again)</div>
          </div>
        )}

        {/* Always-on recent chat feed */}
        {chatLog.length > 0 && !chatOpen && (
          <div className="chat-feed">
            {chatLog.slice(-5).map((m, i) => (
              <div key={i} className="chat-line"><b>{m.id ? m.id.slice(0,4) : 'You'}:</b> {m.text}</div>
            ))}
          </div>
        )}

        {chatOpen && (
          <div className="chat-box">
            <div className="chat-log">
              {chatLog.slice(-12).map((m, i) => (
                <div key={i} className="chat-line"><b>{m.id ? m.id.slice(0,4) : 'You'}:</b> {m.text}</div>
              ))}
            </div>
            <input id="chat-input" value={chatInput} onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Enter' && chatInput.trim()) {
                  window.dispatchEvent(new CustomEvent('chat:send', { detail: chatInput }))
                  setChatLog((log) => [...log, { id: 'me', text: chatInput }])
                  setChatInput('')
                }
              }}
              placeholder="Type message and press Enter" />
          </div>
        )}
      </div>
    </div>
  )
}

export default App
