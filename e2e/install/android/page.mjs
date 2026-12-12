// Read the browser-reported origin, visible home heading and display mode on the AVD.
const root = 'https://notch-ave.pages.dev/'
const targets = await (await fetch('http://127.0.0.1:9222/json/list', {signal: AbortSignal.timeout(3000)})).json()
const pages = []
for (const target of targets.filter(t => t.type === 'page' && t.url.startsWith(root))) {
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  try {
    const result = await new Promise((resolve, reject) => {
      const limit = setTimeout(() => reject(new Error('Android page inspection timed out')), 3500)
      socket.onopen = () => socket.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: "({url:location.href,heading:document.querySelector('h1')?.innerText,ready:[...document.querySelectorAll('button')].some(b=>['고급 경기 · 포인트','새 라운드'].includes(b.innerText.trim())),standalone:matchMedia('(display-mode: standalone)').matches,visible:document.visibilityState==='visible'})",
          returnByValue: true
        }
      }))
      socket.onerror = () => { clearTimeout(limit); reject(new Error('Android debugger socket unavailable')) }
      socket.onmessage = event => {
        const message = JSON.parse(event.data)
        if (message.id === 1) { clearTimeout(limit); resolve(message.result?.result?.value) }
      }
    })
    if (result) pages.push(result)
  } finally {
    socket.close()
  }
}
process.stdout.write(JSON.stringify(pages))
