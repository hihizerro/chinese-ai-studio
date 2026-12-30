import type { HamWorker } from '../worker';
import { moiRieng } from './kho';
import type { Net } from './net';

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
function goi<T extends keyof HamWorker>(ten: T, ...doi: Parameters<HamWorker[T]>) {
  return new Promise<Awaited<ReturnType<HamWorker[T]>>>((xong, hong) => {
    cho.set(++dem, [xong as (v: never) => void, hong]);
    w.postMessage({ id: dem, ten, doi });
  });
}

/** Đưa danh sách từ tự thêm vào bộ tra cứu. Gọi lại sau mỗi lần thêm, sửa, xóa. */
export const dongBoRieng = async () => goi('datRieng', await moiRieng());
export const napTuDien = async () => {
  await goi('nap', new URL('data/', document.baseURI).href);
  await dongBoRieng().catch(() => {}); // trình duyệt chặn lưu trữ thì vẫn tra được từ điển
};
export const tra = (q: string, gioiHan?: number) => goi('tra', q, gioiHan);
export const goiY = (chu: string) => goi('goiY', chu);

export const napNet = () => goi('napNet', new URL('data/', document.baseURI).href);
export const nhanDien = (net: Net[], truoc: string, uuTien: 'gian' | 'phon') => goi('nhanDien', net, truoc, uuTien);
export const layNet = (chu: string) => goi('layNet', chu);
export const soBut = (net: Net[], chu: string) => goi('soBut', net, chu);
export const tachCau = (s: string) => goi('tachCau', s);
export const chiTiet = (k: string) => goi('chiTiet', k);
