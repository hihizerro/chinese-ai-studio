import type { TuRieng } from './lib/kieu';
import { TuDien } from './lib/tu-dien';

const ctx = self as unknown as { onmessage: ((e: MessageEvent) => void) | null; postMessage(m: unknown): void };
let td: Promise<TuDien> | null = null;

async function tai(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Không tải được ${url} (HTTP ${r.status})`);
  const b = await r.blob();
  const dau = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  // Một số máy chủ tự giải nén gzip, nên kiểm tra trước khi giải
  if (dau[0] !== 0x1f || dau[1] !== 0x8b) return b.text();
  return new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

const ham = {
  async nap(goc: string) {
    td ??= Promise.all(['tu-dien.bin', 'chu.bin', 'vi-du.bin'].map((f) => tai(goc + f)))
      .then(([a, b, c]) => new TuDien(a, b, c))
      .catch((e) => { td = null; throw e; });
    return (await td).soMuc;
  },
  tra: async (q: string, gioiHan?: number) => (await td)!.tra(q, gioiHan),
  datRieng: async (ds: TuRieng[]) => (await td)?.datRieng(ds),
  goiY: async (chu: string) => (await td)!.goiY(chu),
  tachCau: async (s: string) => (await td)!.tachCau(s),
  chiTiet: async (k: string) => (await td)!.chiTiet(k),
};
export type HamWorker = typeof ham;

ctx.onmessage = async (e) => {
  const { id, ten, doi } = e.data as { id: number; ten: keyof HamWorker; doi: unknown[] };
  try {
    ctx.postMessage({ id, kq: await (ham[ten] as (...d: unknown[]) => unknown)(...doi) });
  } catch (l) {
    ctx.postMessage({ id, loi: l instanceof Error ? l.message : String(l) });
  }
};
