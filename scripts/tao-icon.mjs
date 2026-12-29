// Vẽ các icon PNG từ public/icon.svg bằng trình duyệt có sẵn trên máy.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const b = await chromium.launch({ channel: 'msedge' });
for (const c of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: c, height: c } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${c}px;height:${c}px}</style>${svg}`);
  await p.screenshot({ path: `public/icon-${c}.png` });
}
await b.close();
