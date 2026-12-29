import type { HamWorker } from '../worker';

const w = new Worker(new URL('../worker.ts', import.meta.url), { type: 'module' });
const cho = new Map<number, [(v: never) => void, (e: Error) => void]>();
let dem = 0;
w.onmessage = (e) => {
  const { id, kq, loi } = e.data;
  const [xong, hong] = cho.get(id)!;
  cho.delete(id);
  if (loi) hong(new Error(loi)); else xong(kq as never);
};
w.onerror = (e) => {
  for (const [, hong] of cho.values()) hong(new Error(e.message || 'Bộ tra cứu bị lỗi'));
  cho.clear();
};
function goi<T extends keyof HamWorker>(ten: T, doi: string) {
  return new Promise<Awaited<ReturnType<HamWorker[T]>>>((xong, hong) => {
    cho.set(++dem, [xong as (v: never) => void, hong]);
    w.postMessage({ id: dem, ten, doi });
  });
}

export const napTuDien = () => goi('nap', new URL('data/', document.baseURI).href);
export const tra = (q: string) => goi('tra', q);
export const tachCau = (s: string) => goi('tachCau', s);
export const chiTiet = (k: string) => goi('chiTiet', k);
