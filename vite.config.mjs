import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'

// Embed the same local artwork in the launch screen and the header symbol.
export default defineConfig({
  plugins: [{
    name: 'notch-brand',
    transformIndexHtml(html) {
      const svg = readFileSync(new URL('./public/notch.svg', import.meta.url), 'utf8').trim()
      const paths = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
      return html.replaceAll('<!-- notch artwork -->', paths)
    },
  }],
})
