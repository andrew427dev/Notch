// Keep real TLS to the Pages hosts while simulating a lost connection in WebKit.
import {createServer} from 'node:http'
import {connect} from 'node:net'

export async function networkGate(addresses) {
  const allowed = new Set(addresses.map(url => new URL(url).hostname + ':443'))
  const sockets = new Set()
  let online = true
  const server = createServer((_req, res) => res.writeHead(403).end())
  server.on('connect', (req, client, head) => {
    if (!online || !allowed.has(req.url)) return client.destroy()
    const upstream = connect(443, req.url.slice(0, -4))
    sockets.add(client)
    sockets.add(upstream)
    client.on('error', () => upstream.destroy())
    upstream.on('error', () => client.destroy())
    client.on('close', () => { sockets.delete(client); upstream.destroy() })
    upstream.on('close', () => { sockets.delete(upstream); client.destroy() })
    upstream.once('connect', () => {
      if (!online || client.destroyed) return upstream.destroy()
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      if (head.length) upstream.write(head)
      client.pipe(upstream).pipe(client)
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  function disconnect() {
    online = false
    for (const socket of sockets) socket.destroy()
  }
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    disconnect,
    resume() { online = true },
    close() { disconnect(); return new Promise(resolve => server.close(resolve)) },
  }
}
