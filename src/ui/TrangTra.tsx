import { useEffect, useRef, useState } from 'react';
import { tra } from '../lib/khach';
import { ghiLichSu, khiDoi, lichSu, xoaLichSu, type LichSu } from '../lib/kho';
import type { KetQuaTra, LoaiNhom } from '../lib/kieu';
import { BangViet } from './BangViet';
import { CauTachTu } from './Cau';
import { ChiTietTu, HangTu, NhanMay } from './ChiTietTu';
import { duong, Hinh, thayDuong, useApp, useRong } from './chung';

const TEN: Record<LoaiNhom, string> = { 'chinh-xac': 'Khớp đúng', ghep: 'Từ có chứa', pinyin: 'Theo Pinyin', 'han-viet': 'Theo âm Hán Việt', nghia: 'Theo nghĩa tiếng Việt' };
const MAU = [['你好', 'chữ Hán'], ['ni3 hao3', 'Pinyin số'], ['xuexi', 'Pinyin không dấu'], ['ngân hàng', 'Hán Việt'], ['cảm ơn', 'tiếng Việt']];

const BUOC = 60;
const RE_HAN = /\p{Script=Han}/u;
/** Lối thêm từ mới, điền sẵn chữ đang tra nếu là chữ Hán. */
const ThemTu = ({ q }: { q: string }) => {
  const han = RE_HAN.test(q) && [...q].length <= 30 ? q : '';
  return <a href={duong('them', { q: han })} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ngoc underline underline-offset-3"><Hinh ten="them" />{han ? `Thêm “${han}” vào từ điển` : 'Thêm từ của bạn'}</a>;
};

export function TrangTra({ q, k }: { q: string; k: string }) {
  const { bao } = useApp();
  const rong = useRong(1024);
  const [chu, datChu] = useState(q);
  const [kq, datKQ] = useState<{ q: string; kq: KetQuaTra } | null>(null);
  const [loc, datLoc] = useState<LoaiNhom | null>(null);
  const [sl, datSL] = useState(BUOC); // số kết quả mỗi nhóm
  const [viet, datViet] = useState(false);
  const [ls, datLS] = useState<LichSu[]>([]);
  const o = useRef<HTMLInputElement>(null);
  const cuoi = useRef(q);

  // Đường dẫn đổi từ bên ngoài (bấm liên kết, nút lui) thì cập nhật ô tìm
  useEffect(() => { if (q !== cuoi.current) { cuoi.current = q; datChu(q); } }, [q]);
  useEffect(() => {
    let con = true;
    const t = setTimeout(() => {
      if (chu !== cuoi.current) { cuoi.current = chu; thayDuong(duong('tra', { q: chu })); }
      if (!chu.trim()) { datKQ(null); return; }
      tra(chu.slice(0, 200), sl).then((r) => { if (con) datKQ({ q: chu, kq: r }); }, (e: Error) => bao(e.message));
    }, 110);
    return () => { con = false; clearTimeout(t); };
  }, [chu, sl, bao]);
  useEffect(() => { datLoc(null); datSL(BUOC); }, [chu]);
  useEffect(() => { if (k) void ghiLichSu(q); }, [k, q]);
  useEffect(() => {
    const doc = () => void lichSu().then(datLS);
    doc();
    return khiDoi(doc);
  }, [chu, k]);

  const nhom = kq?.kq.nhom ?? [];
  const hien = loc ? nhom.filter((n) => n.loai === loc) : nhom;
  const khoa = k || (rong ? nhom[0]?.muc[0]?.khoa ?? '' : '');
  const anDS = !rong && !!k;

  return (
    <div className="grid gap-5">
      {!anDS && (
        <div className="grid gap-3">
          <form role="search" className="flex items-stretch gap-2" onSubmit={(e) => {
            e.preventDefault(); void ghiLichSu(chu); o.current?.blur();
          }}>
            <div className="relative min-w-0 flex-1">
              <input ref={o} type="search" value={chu} onChange={(e) => datChu(e.target.value)} aria-label="Tra từ" enterKeyHint="search"
                autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="Chữ Hán, Pinyin, tiếng Việt"
                className="h-14 w-full appearance-none rounded-xl border-2 border-vien bg-mat pr-12 pl-4 text-xl outline-none placeholder:text-base placeholder:text-phu focus:border-ngoc [&::-webkit-search-cancel-button]:hidden" />
              {chu && <button type="button" aria-label="Xóa ô tìm" onClick={() => { datChu(''); o.current?.focus(); }} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-phu"><Hinh ten="xoa" /></button>}
            </div>
            <button type="button" aria-pressed={viet} aria-label="Viết tay" onClick={() => datViet(!viet)}
              className={`inline-flex min-w-14 items-center justify-center gap-2 rounded-xl border-2 px-3 font-medium ${viet ? 'border-ngoc bg-ngoc text-tren-ngoc' : 'border-vien bg-mat hover:bg-chon'}`}>
              <Hinh ten="but" /><span className="hidden sm:inline">Viết tay</span>
            </button>
          </form>
          {viet && <BangViet chu={chu} onChon={(c) => datChu((s) => s + c)} />}
        </div>
      )}

      {!chu.trim() && (
        <div className="grid max-w-2xl gap-7">
          <section>
            <h2 className="font-semibold">Thử tra bằng</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {MAU.map(([m, t]) => <li key={m}><button type="button" onClick={() => datChu(m)} className="min-h-11 rounded-lg border border-vien bg-mat px-3 hover:bg-chon">{m} <span className="text-sm text-phu">{t}</span></button></li>)}
            </ul>
            <div className="mt-2"><ThemTu q="" /></div>
          </section>
          {ls.length > 0 && (
            <section>
              <div className="flex items-center justify-between"><h2 className="font-semibold">Đã tra gần đây</h2><button type="button" className="min-h-11 px-2 text-phu underline underline-offset-3" onClick={() => void xoaLichSu()}>Xóa lịch sử</button></div>
              <ul className="flex flex-wrap gap-2">{ls.map((l) => <li key={l.q}><button type="button" onClick={() => datChu(l.q)} className="min-h-11 rounded-lg border border-vien bg-mat px-3 hover:bg-chon">{l.q}</button></li>)}</ul>
            </section>
          )}
        </div>
      )}

      {chu.trim() && kq && (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
          {!anDS && (
            <div className="grid min-w-0 gap-5" aria-label="Kết quả">
              {kq.kq.cau && (
                <section className="grid gap-2">
                  <h2 className="font-semibold">{kq.kq.cau.length > 1 ? 'Không có mục từ trọn vẹn, đã tách thành từng từ' : 'Tách từ'}</h2>
                  <CauTachTu cau={kq.kq.cau} />
                  {/^\p{Script=Han}{2,12}$/u.test(kq.q.trim()) && <div><ThemTu q={kq.q.trim()} /></div>}
                </section>
              )}
              {nhom.length > 1 && (
                <div role="group" aria-label="Lọc kết quả" className="flex flex-wrap gap-2">
                  {[null, ...nhom.map((n) => n.loai)].map((l) => (
                    <button key={l ?? 'tat-ca'} type="button" aria-pressed={loc === l} onClick={() => datLoc(l)}
                      className={`min-h-10 rounded-full border px-3.5 text-[.95rem] ${loc === l ? 'border-ngoc bg-ngoc text-tren-ngoc' : 'border-vien bg-mat hover:bg-chon'}`}>
                      {l ? `${TEN[l].replace('Theo ', '').replace(/^./, (c) => c.toUpperCase())} ${nhom.find((n) => n.loai === l)!.tong}` : 'Tất cả'}
                    </button>
                  ))}
                </div>
              )}
              {hien.length > 0 && <NhanMayDong />}
              {hien.map((n) => {
                const ds = loc || nhom.length === 1 ? n.muc : n.muc.slice(0, 6);
                return (
                  <section key={n.loai}>
                    <h2 className="font-semibold">{TEN[n.loai]}</h2>
                    <ul className="mt-1 divide-y divide-vien border-y border-vien">{ds.map((m) => <li key={m.khoa + m.gian}><HangTu m={m} q={chu} chon={m.khoa === khoa} /></li>)}</ul>
                    {ds.length < n.muc.length ? <button type="button" onClick={() => { datLoc(n.loai); scrollTo({ top: 0 }); }} className="min-h-11 font-medium text-ngoc underline underline-offset-3">Xem thêm ({n.tong} kết quả)</button>
                      : n.tong > ds.length && (
                        <div className="flex flex-wrap items-center gap-x-3">
                          <button type="button" onClick={() => datSL(sl + BUOC)} className="min-h-11 font-medium text-ngoc underline underline-offset-3">Xem thêm {Math.min(BUOC, n.tong - ds.length)} kết quả</button>
                          <span className="text-sm text-phu">Đang hiện {ds.length.toLocaleString('vi-VN')} trong {n.tong.toLocaleString('vi-VN')}</span>
                        </div>
                      )}
                  </section>
                );
              })}
              {!nhom.length && !kq.kq.cau && <div><p className="text-phu">Không tìm thấy “{kq.q.trim()}”. Thử bỏ dấu, viết cách từng âm tiết, hoặc dùng một từ ngắn hơn.</p><ThemTu q={kq.q.trim()} /></div>}
            </div>
          )}
          {khoa && <div className="min-w-0 lg:border-l lg:border-vien lg:pl-8"><ChiTietTu khoa={khoa} q={chu} onLui={rong ? undefined : () => { location.hash = duong('tra', { q }); }} /></div>}
        </div>
      )}
    </div>
  );
}
const NhanMayDong = () => <p className="text-sm text-phu">Nghĩa tiếng Việt: <NhanMay /></p>;
