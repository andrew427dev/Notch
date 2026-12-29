import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// 미리보기와 브라우저 시험에서도 운영과 같은 보안 헤더를 쓴다.
const securityHeaders = Object.fromEntries(
  read('./public/_headers').split('\n').filter(line => /^\s+[^#\s][^:]*:/.test(line)).map(line => {
    const at = line.indexOf(':');
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  })
);

/** 스플래시와 머리글이 public/notch.svg 하나를 함께 쓴다. */
const notchBrand: Plugin = {
  name: 'notch-brand',
  transformIndexHtml(html) {
    const svg = read('./public/notch.svg').trim();
    return html.replaceAll('<!-- notch artwork -->', svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')));
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  preview: { headers: securityHeaders },
  plugins: [react(), notchBrand],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
