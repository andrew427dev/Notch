import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const root = document.getElementById('root')!;

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);

/** 스플래시를 약 1.8초 보여 준 뒤 앱을 연다. 시간은 페이지를 열기 시작한 때부터 잰다. */
const SPLASH_MS = 1800;
window.setTimeout(() => {
  document.getElementById('launch')?.remove();
  root.removeAttribute('inert');
  // 앱 화면은 밝은 테마만 있으므로 상태 표시줄 색도 앱 배경에 맞춘다.
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', '#FAF7EF'));
}, Math.max(0, SPLASH_MS - performance.now()));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // 등록하지 못해도 온라인에서는 그대로 쓸 수 있다.
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
