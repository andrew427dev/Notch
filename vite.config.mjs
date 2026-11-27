import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'

// Exercise the same global policy in browser QA as on the Pages deployment.
const securityHeaders=Object.fromEntries(readFileSync(new URL('./public/_headers',import.meta.url),'utf8').split('\n').filter(line=>/^\s+[^#\s][^:]*:/.test(line)).map(line=>{const at=line.indexOf(':');return [line.slice(0,at).trim(),line.slice(at+1).trim()]}))

// Embed the same local artwork in the launch screen and the header symbol.
export default defineConfig({
  preview:{headers:securityHeaders},
  plugins: [{
    name: 'notch-brand',
    transformIndexHtml(html) {
      const svg = readFileSync(new URL('./public/notch.svg', import.meta.url), 'utf8').trim()
      const paths = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
      return html.replaceAll('<!-- notch artwork -->', paths)
    },
  }],
})
