import { openDB, type DBSchema } from 'idb';

export interface TuLuu {
  khoa: string;
  phon: string; gian: string; py: string; hv: string; nghia: string;
  ghiChu: string;
  viDu: string;
  nhan: string[];
  tao: number;
  sua: number;
}
export interface LichSu { q: string; luc: number }

interface So extends DBSchema {
  tu: { key: string; value: TuLuu };
  lichSu: { key: string; value: LichSu };
}
const db = openDB<So>('chinese-ai-studio', 1, {
  upgrade(d) {
    d.createObjectStore('tu', { keyPath: 'khoa' });
    d.createObjectStore('lichSu', { keyPath: 'q' });
  },
});

const kenh = new EventTarget();
export const khiDoi = (f: () => void) => {
  kenh.addEventListener('doi', f);
  return () => kenh.removeEventListener('doi', f);
};
const bao = () => kenh.dispatchEvent(new Event('doi'));

export const layTu = async (khoa: string) => (await db).get('tu', khoa);
export const moiTu = async () => (await (await db).getAll('tu')).sort((a, b) => b.tao - a.tao);
export async function luuTu(t: TuLuu) {
  await (await db).put('tu', { ...t, sua: Date.now() });
  void navigator.storage?.persist?.();
  bao();
}
export async function xoaTu(khoa: string) {
  await (await db).delete('tu', khoa);
  bao();
}

export const lichSu = async (n = 12) =>
  (await (await db).getAll('lichSu')).sort((a, b) => b.luc - a.luc).slice(0, n);
export async function ghiLichSu(q: string) {
  const s = q.trim();
  if (!s || s.length > 60) return;
  const d = await db;
  await d.put('lichSu', { q: s, luc: Date.now() });
  const cu = (await d.getAll('lichSu')).sort((a, b) => b.luc - a.luc).slice(200);
  await Promise.all(cu.map((x) => d.delete('lichSu', x.q)));
}
export const xoaLichSu = async () => { await (await db).clear('lichSu'); bao(); };

// --- Sao lưu ---

export interface BanSaoLuu { app: 'chinese-ai-studio'; phienBan: 1; ngay: string; tu: TuLuu[]; lichSu: LichSu[] }

export async function xuat(): Promise<BanSaoLuu> {
  const d = await db;
  return { app: 'chinese-ai-studio', phienBan: 1, ngay: new Date().toISOString(), tu: await d.getAll('tu'), lichSu: await d.getAll('lichSu') };
}

const chuoi = (x: unknown, dai: number) => (typeof x === 'string' ? x.slice(0, dai) : '');
const so = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : Date.now());

/** Nhập và trộn với dữ liệu đang có: từ trùng thì giữ bản sửa gần nhất. */
export async function nhap(vanBan: string): Promise<{ them: number; capNhat: number; giuNguyen: number }> {
  let g: Partial<BanSaoLuu>;
  try { g = JSON.parse(vanBan); } catch { throw new Error('Tệp không phải JSON hợp lệ.'); }
  if (g?.app !== 'chinese-ai-studio' || !Array.isArray(g.tu)) throw new Error('Tệp này không phải bản sao lưu của Chinese AI Studio.');
  const kq = { them: 0, capNhat: 0, giuNguyen: 0 };
  const d = await db;
  const tx = d.transaction(['tu', 'lichSu'], 'readwrite');
  for (const x of g.tu as Partial<TuLuu>[]) {
    const t: TuLuu = {
      khoa: chuoi(x.khoa, 200), phon: chuoi(x.phon, 60), gian: chuoi(x.gian, 60), py: chuoi(x.py, 200), hv: chuoi(x.hv, 200),
      nghia: chuoi(x.nghia, 1000), ghiChu: chuoi(x.ghiChu, 5000), viDu: chuoi(x.viDu, 5000),
      nhan: Array.isArray(x.nhan) ? x.nhan.map((n) => chuoi(n, 40)).filter(Boolean).slice(0, 20) : [], tao: so(x.tao), sua: so(x.sua),
    };
    if (!t.gian || t.khoa !== `${t.phon}|${t.py.toLowerCase()}`) { kq.giuNguyen++; continue; }
    const co = await tx.objectStore('tu').get(t.khoa);
    if (co && co.sua >= t.sua) { kq.giuNguyen++; continue; }
    await tx.objectStore('tu').put(t);
    if (co) kq.capNhat++; else kq.them++;
  }
  for (const l of Array.isArray(g.lichSu) ? g.lichSu : []) {
    if (l && typeof l.q === 'string' && l.q && l.q.length <= 60) await tx.objectStore('lichSu').put({ q: l.q, luc: so(l.luc) });
  }
  await tx.done;
  bao();
  return kq;
}
