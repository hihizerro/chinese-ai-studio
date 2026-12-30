import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { tachAmTiet } from '../lib/pinyin';
import { docTo, type TrangThaiGiong } from '../lib/giong';

// --- Cài đặt ---
export interface CaiDat {
  chu: 'gian' | 'phon';
  co: 'nho' | 'vua' | 'lon';
  nen: 'he-thong' | 'sang' | 'toi';
  mauThanh: boolean;
  /** Nhắc khi viết tay sai bút thuận */
  nhacBut: boolean;
  hsk: 'w' | 'n' | 'o';
  giong: string;
  tocDo: number;
}
export const MAC_DINH: CaiDat = { chu: 'gian', co: 'vua', nen: 'he-thong', mauThanh: true, nhacBut: true, hsk: 'w', giong: '', tocDo: 0.9 };
export const TEN_HSK = { w: 'HSK 3.0, đề cương 2026', n: 'HSK 3.0, bản 2021', o: 'HSK 2.0' } as const;
const KHOA = 'cas-cai-dat';
export function docCaiDat(): CaiDat {
  try { return { ...MAC_DINH, ...JSON.parse(localStorage.getItem(KHOA) ?? '{}') }; } catch { return MAC_DINH; }
}
export function ghiCaiDat(c: CaiDat) {
  try { localStorage.setItem(KHOA, JSON.stringify(c)); } catch { /* chế độ riêng tư: chỉ giữ trong phiên */ }
}

interface NguCanhApp {
  cd: CaiDat;
  doiCD: (c: Partial<CaiDat>) => void;
  giong: SpeechSynthesisVoice[];
  trangThaiGiong: TrangThaiGiong;
  bao: (s: string) => void;
}
export const NguCanh = createContext<NguCanhApp>(null!);
export const useApp = () => useContext(NguCanh);

export function useDoc() {
  const { giong, cd, bao } = useApp();
  const v = giong.find((g) => g.voiceURI === cd.giong) ?? giong[0];
  return (chu: string, cham = false) =>
    v ? docTo(chu, v, cham ? cd.tocDo * 0.6 : cd.tocDo).catch((e: Error) => bao(e.message)) : Promise.resolve();
}

// --- Đường dẫn dạng #/tra?q=... ---
const nghe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export function useDuong() {
  const h = useSyncExternalStore(nghe, () => location.hash);
  const [trang, ts] = h.replace(/^#\/?/, '').split('?');
  return { trang: trang || 'tra', ts: new URLSearchParams(ts ?? '') };
}
export const duong = (trang: string, ts: Record<string, string | undefined> = {}) => {
  const s = new URLSearchParams(Object.entries(ts).filter((x): x is [string, string] => !!x[1])).toString();
  return `#/${trang}${s ? '?' + s : ''}`;
};
export const thayDuong = (d: string) => {
  history.replaceState(null, '', d);
  dispatchEvent(new HashChangeEvent('hashchange'));
};

export const useRong = (px: number) => useManHinh(`(min-width: ${px}px)`);
export function useManHinh(mq: string) {
  return useSyncExternalStore(
    (f) => { const m = matchMedia(mq); m.addEventListener('change', f); return () => m.removeEventListener('change', f); },
    () => matchMedia(mq).matches);
}

// --- Thành phần nhỏ ---
const MAU = ['', 'text-t1', 'text-t2', 'text-t3', 'text-t4', 'text-phu'];
export function Pinyin({ py, className = '' }: { py: string; className?: string }) {
  const { cd } = useApp();
  return (
    <span lang="zh-Latn" className={className} style={{ fontFamily: 'var(--font-sans)' }}>
      {tachAmTiet(py).map((a, i) => (
        <span key={i} className={cd.mauThanh ? MAU[a.thanh] : ''}>{i ? ' ' : ''}{a.chu}</span>
      ))}
    </span>
  );
}

const HINH = {
  tra: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM20 20l-4.6-4.6',
  cau: 'M4 6h16M4 12h10M4 18h13',
  so: 'M6 4h12v16l-6-4-6 4z',
  cai: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  loa: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  chep: 'M9 9h11v11H9zM5 15H4V4h11v1',
  but: 'M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3',
  them: 'M12 5v14M5 12h14',
  phat: 'M7 5l12 7-12 7z',
  xoa: 'M6 6l12 12M18 6 6 18',
  lui: 'M15 5l-7 7 7 7',
  hoan: 'M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10',
  thung: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  xoay: 'M4 3h7v11H4zM14 14h6v7H9v-4M14 5a5 5 0 0 1 5 5M17 8l2 2.5L21 8',
  mo: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  thu: 'M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5',
} as const;
export function Hinh({ ten, dam = false }: { ten: keyof typeof HINH; dam?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="1.35em" height="1.35em" aria-hidden="true" fill={dam ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d={HINH[ten]} />
    </svg>
  );
}

export function Nut({ children, chinh = false, className = '', ...p }: React.ComponentProps<'button'> & { chinh?: boolean; children: ReactNode }) {
  return (
    <button type="button" {...p}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 font-medium disabled:opacity-45 ${chinh ? 'bg-ngoc text-tren-ngoc' : 'border border-vien bg-mat hover:bg-chon'} ${className}`}>
      {children}
    </button>
  );
}

export function NutNghe({ chu, nhan = 'Nghe', cham = false, gon = false }: { chu: string; nhan?: string; cham?: boolean; gon?: boolean }) {
  const { trangThaiGiong } = useApp();
  const doc = useDoc();
  const [dang, dat] = useState(false);
  const khong = trangThaiGiong !== 'co';
  return (
    <Nut disabled={khong} aria-label={gon ? `${nhan} ${chu}` : undefined} className={gon ? 'min-w-11 px-0' : ''}
      title={khong ? 'Thiết bị chưa có giọng tiếng Trung. Xem hướng dẫn trong Cài đặt.' : undefined}
      onClick={(e) => { e.stopPropagation(); dat(true); void doc(chu, cham).finally(() => dat(false)); }}>
      <span className={dang ? 'text-ngoc' : ''}><Hinh ten="loa" /></span>{!gon && nhan}
    </Nut>
  );
}

export function ThongBao({ chu, xong }: { chu: string; xong: () => void }) {
  useEffect(() => { const t = setTimeout(xong, 3500); return () => clearTimeout(t); }, [chu, xong]);
  return (
    <div role="status" className="hien fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto w-fit max-w-md rounded-lg bg-muc px-4 py-3 text-nen shadow-lg lg:bottom-8">
      {chu}
    </div>
  );
}

export const TU_LOAI: Record<string, string> = {
  n: 'Danh từ', v: 'Động từ', a: 'Tính từ', d: 'Phó từ', r: 'Đại từ', m: 'Số từ', q: 'Lượng từ', p: 'Giới từ', c: 'Liên từ',
  u: 'Trợ từ', t: 'Từ chỉ thời gian', f: 'Từ chỉ phương hướng', s: 'Từ chỉ nơi chốn', i: 'Thành ngữ', nr: 'Tên người', ns: 'Địa danh',
  nt: 'Tên tổ chức', nz: 'Tên riêng', b: 'Từ khu biệt', z: 'Từ chỉ trạng thái', o: 'Từ tượng thanh', y: 'Trợ từ ngữ khí', e: 'Thán từ',
};
