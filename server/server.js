/* Minimal WebSocket relay for LAN multiplayer (ESM) */
import { WebSocketServer } from 'ws'
import { createInterface } from 'node:readline'
import process from 'node:process'
import http from 'node:http'

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001
// Minimal HTTP server for health checks and to anchor WS
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url && req.url.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' })
    res.end('ok')
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' })
    res.end('not found')
  }
})
const wss = new WebSocketServer({ server })

const peers = new Map() // id -> { x, y, z, yaw, ts }

function broadcast(obj, except) {
  const msg = JSON.stringify(obj)
  for (const client of wss.clients) {
    if (client.readyState === 1 && client !== except) {
      client.send(msg)
    }
  }
}

wss.on('connection', (ws) => {
  ws.isAlive = true
  ws.on('pong', () => (ws.isAlive = true))
  console.log('[ws] client connected')

  // Send snapshot of current peers
  ws.send(JSON.stringify({ type: 'snapshot', peers: Array.from(peers.entries()).map(([id, s]) => ({ id, ...s })) }))

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'state' && typeof msg.id === 'string') {
        const s = { x: msg.x|0 ? msg.x : msg.x, y: msg.y, z: msg.z, yaw: msg.yaw, ts: Date.now() }
        const isNew = !peers.has(msg.id)
        peers.set(msg.id, s)
        if (isNew) {
          ws.uid = msg.id
          broadcast({ type: 'join', id: msg.id, ts: Date.now() }, ws)
          console.log('[ws] join', msg.id)
        }
        broadcast({ type: 'state', id: msg.id, ...s }, ws)
      } else if (msg.type === 'chat' && typeof msg.id === 'string' && typeof msg.text === 'string') {
        const payload = { type: 'chat', id: msg.id, text: msg.text, ts: Date.now() }
        broadcast(payload, undefined)
      }
    } catch {}
  })

  ws.on('close', () => {
    if (ws.uid && peers.has(ws.uid)) {
      peers.delete(ws.uid)
      broadcast({ type: 'leave', id: ws.uid, ts: Date.now() }, undefined)
      console.log('[ws] leave', ws.uid)
    }
  })
})

// Heartbeat and stale peer cleanup
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      try { ws.terminate() } catch {}
      continue
    }
    ws.isAlive = false
    try { ws.ping() } catch {}
  }
  const now = Date.now()
  for (const [id, s] of peers) {
    if (now - s.ts > 30000) peers.delete(id)
  }
}, 15000)

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[ws] listening on ws://0.0.0.0:${PORT}`)
})

// Simple admin CLI (god commands)
const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: 'relay> ' })
rl.prompt()
rl.on('line', (line) => {
  const input = line.trim()
  if (!input) return rl.prompt()
  const [cmd, ...rest] = input.startsWith('/') ? input.slice(1).split(/\s+/) : ['say', ...input.split(/\s+/)]
  const argText = rest.join(' ')
  switch ((cmd || '').toLowerCase()) {
    case 'say':
    case 'announce': {
      broadcast({ type: 'chat', id: 'server', text: argText || '(no message)', ts: Date.now() })
      console.log('[server] sent:', argText)
      break
    }
    case 'list': {
      const ids = Array.from(peers.keys())
      console.log(`[server] peers (${ids.length}):`, ids.map((id) => id.slice(0, 8)).join(', '))
      break
    }
    case 'kick': {
      const prefix = argText
      if (!prefix) { console.log('usage: /kick <idprefix>'); break }
      for (const client of wss.clients) {
        if (client.uid && String(client.uid).startsWith(prefix)) {
          try { client.close() } catch {}
          console.log('[server] kicked:', client.uid)
        }
      }
      break
    }
    case 'help':
    default: {
      console.log('Commands:')
      console.log('  <text>            broadcast as server say')
      console.log('  /say <text>       broadcast message to all players')
      console.log('  /list             list connected player ids')
      console.log('  /kick <idprefix>  disconnect a player by id prefix')
      console.log('  /help             show this help')
    }
  }
  rl.prompt()
})


