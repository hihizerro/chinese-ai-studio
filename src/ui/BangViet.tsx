import { useCallback, useEffect, useRef, useState } from 'react';
import { napNet, nhanDien, soBut } from '../lib/khach';
import { vuaKhung, type Net } from '../lib/net';
import { useBut } from './but';
import { Hinh, Nut, useApp, useManHinh } from './chung';
import { dienNet, khungVe, mauCua, veNet, veSo } from './ve-net';

/** Dừng tay chừng này rồi mới nhắc bút thuận, để không ngắt lúc đang viết dở */
const CHO_NHAC = 900;

export function BangViet({ chu, onChon }: { chu: string; onChon: (chu: string) => void }) {
  const { cd } = useApp();
  const cv = useRef<HTMLCanvasElement>(null);
  const net = useRef<Net[]>([]);
  const luot = useRef(0); // tăng mỗi khi nét đổi, để bỏ kết quả nhận diện đã cũ
  const hen = useRef(0);
  const dien = useRef<{ mau: Net[]; i: number; phan: number } | null>(null); // đang diễn lại bút thuận
  const dungDien = useRef<() => void>(() => {});
  const [soNet, datSoNet] = useState(0);
  const [ungVien, datUngVien] = useState<string[]>([]);
  const [nhac, datNhac] = useState<{ c: string; loi: string; them: number; mau: Net[] } | null>(null);
  const [xem, datXem] = useState<'khong' | 'dang' | 'xong'>('khong'); // diễn lại bút thuận ngay trên bảng
  const [tt, datTT] = useState<'dang-nap' | 'xong' | 'loi'>('dang-nap');
  const [to, datTo] = useState(false);
  const [xoay, datXoay] = useState(false);
  const manNgang = useManHinh('(orientation: landscape)');
  // Máy khóa xoay màn hình vẫn viết ngang được: xoay chính cái bảng. Máy đã tự xoay thì thôi.
  const quay = to && xoay && !manNgang;
  // Mở rộng theo chiều ngang: nhường chỗ cho ô viết, cột bên phải hẹp và nút chỉ còn biểu tượng
  const hep = to && (quay || manNgang);
  const nutTo = useRef<HTMLButtonElement>(null);
  const moi = useRef({ chu, cd });
  moi.current = { chu, cd };

  const ve = useCallback(() => {
    if (!cv.current) return;
    const k = khungVe(cv.current), d = dien.current;
    if (d) {
      const m = mauCua('ngoc');
      for (const s of d.mau) veNet(k, s, mauCua('muc'), { cong: true, day: 0.045, mo: 0.1 });
      d.mau.forEach((s, i) => { if (i <= d.i) veNet(k, s, m, { cong: true, day: 0.045, phan: i < d.i ? 1 : d.phan }); });
      veSo(k, d.mau.slice(0, d.i + 1));
      return;
    }
    for (const s of [...net.current, ...(dang.current ? [dang.current.diem] : [])]) veNet(k, s, mauCua('muc'));
  }, []); // eslint-disable-line -- dang là ref ổn định, khai báo bên dưới

  const xetBut = useCallback((n: Net[], c: string, l: number) => {
    if (moi.current.cd.nhacBut) void soBut(n, c).then((r) => { if (r && l === luot.current && !dang.current) datNhac({ c, ...r }); }, () => {});
  }, []);

  /** Nét vừa đổi: vẽ lại và nhận diện lại */
  const capNhat = useCallback(() => {
    const l = ++luot.current, n = [...net.current];
    clearTimeout(hen.current);
    datSoNet(n.length);
    ve();
    if (!n.length) { datUngVien([]); return; }
    nhanDien(n, moi.current.chu, moi.current.cd.chu).then((r) => {
      if (l !== luot.current) return;
      datUngVien(r.chu);
      if (r.chac > 0.9) hen.current = window.setTimeout(() => xetBut(n, r.chu[0], l), CHO_NHAC);
    }, () => {});
  }, [ve, xetBut]);

  const tatDien = useCallback(() => { dungDien.current(); dien.current = null; datXem('khong'); }, []);
  const { dang, su } = useBut(cv, {
    bat: true, quay, ve,
    batDau: () => {
      clearTimeout(hen.current);
      datNhac(null);
      if (dien.current) { tatDien(); net.current = []; } // vừa xem mẫu xong thì viết lại từ đầu
    },
    xong: (s) => { net.current.push(s); capNhat(); },
  });

  const nap = useCallback(() => {
    datTT('dang-nap');
    napNet().then(() => { datTT('xong'); if (net.current.length) capNhat(); }, () => datTT('loi'));
  }, [capNhat]);
  useEffect(nap, [nap]);
  useEffect(() => {
    const c = cv.current!;
    const o = new ResizeObserver(() => {
      const w = c.offsetWidth, h = c.offsetHeight, canh = Math.min(w, h);
      if (canh) net.current = vuaKhung(net.current, w / 2 / canh, h / 2 / canh);
      ve();
    });
    o.observe(c);
    return () => { o.disconnect(); clearTimeout(hen.current); dungDien.current(); };
  }, [ve]);

  useEffect(() => {
    if (!to) return;
    const goc = document.documentElement;
    const phim = (e: KeyboardEvent) => { if (e.key === 'Escape') datTo(false); };
    goc.style.overflow = 'hidden';
    addEventListener('keydown', phim);
    nutTo.current?.focus();
    return () => { goc.style.overflow = ''; removeEventListener('keydown', phim); nutTo.current?.focus(); };
  }, [to]);

  const xoa = () => { tatDien(); datNhac(null); net.current = []; capNhat(); };
  const chon = (c: string) => {
    const n = net.current;
    onChon(c);
    xoa();
    xetBut(n, c, luot.current); // đã biết chắc chữ nào thì nhắc ngay, vẫn hiện khi viết chữ kế tiếp chưa bắt đầu
  };
  const xemMau = () => {
    const { mau } = nhac!;
    clearTimeout(hen.current);
    dungDien.current();
    datXem('dang');
    dungDien.current = dienNet(mau, (i, phan) => { dien.current = { mau, i, phan }; ve(); }, () => { dien.current = { mau, i: mau.length - 1, phan: 1 }; ve(); datXem('xong'); });
  };

  const nhan = (ten: string) => (hep ? { 'aria-label': ten, title: ten, className: 'min-w-0 px-0' } : {});
  const nutDoiCo = <Nut ref={nutTo} {...nhan('Thu nhỏ')} {...(hep && { className: 'w-11 shrink-0 px-0' })} onClick={() => { datXoay(false); datTo(!to); }}><Hinh ten={to ? 'thu' : 'mo'} />{!hep && (to ? 'Thu nhỏ' : 'Mở rộng')}</Nut>;
  const nutXoay = to && !manNgang && (
    <Nut {...nhan('Xoay dọc')} aria-label={quay ? 'Xoay dọc' : 'Xoay ngang'} title={quay ? 'Xoay dọc' : 'Xoay ngang'} onClick={() => datXoay(!xoay)}>
      <Hinh ten="xoay" />{!hep && 'Ngang'}
    </Nut>
  );

  return (
    <section aria-label="Bảng viết tay" className={`hien grid gap-3 ${to
      ? `fixed z-50 bg-nen ${quay
        ? 'top-0 left-full h-[100dvw] w-[100dvh] origin-top-left rotate-90 pt-[max(.75rem,env(safe-area-inset-right))] pr-[max(.75rem,env(safe-area-inset-bottom))] pb-[max(.75rem,env(safe-area-inset-left))] pl-[max(.75rem,env(safe-area-inset-top))]'
        : 'inset-0 pt-[max(.75rem,env(safe-area-inset-top))] pr-[max(.75rem,env(safe-area-inset-right))] pb-[max(.75rem,env(safe-area-inset-bottom))] pl-[max(.75rem,env(safe-area-inset-left))]'
      } ${hep ? 'grid-cols-[minmax(0,1fr)_9rem] grid-rows-[minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto]'}`
      : 'rounded-xl border border-vien bg-mat p-3 sm:grid-cols-[minmax(0,17rem)_1fr]'}`}>
      <div className={`relative w-full ${to ? 'min-h-0' : 'mx-auto aspect-square max-w-[19rem]'}`}>
        <canvas ref={cv} aria-label="Vùng viết chữ Hán" {...su} className="o-luoi absolute inset-0 size-full cursor-crosshair touch-none select-none rounded-lg" />
        {nhac && xem !== 'khong' && ( // đang xem mẫu thì chỉ để lại một nút nhỏ, không che nét
          <button type="button" onClick={xemMau} disabled={xem === 'dang'} className="absolute right-1.5 bottom-1.5 min-h-11 rounded-lg border border-vien bg-mat px-3 text-sm font-medium text-ngoc disabled:opacity-0">Xem lại</button>
        )}
        {nhac && xem === 'khong' && (
          <div aria-label="Nhắc bút thuận" className="hien absolute inset-x-1.5 bottom-1.5 mx-auto flex w-fit max-w-md items-center gap-2 rounded-lg border border-canh/60 bg-mat py-1 pr-1 pl-3 text-sm shadow-md" aria-live="polite">
            <p className="min-w-0 leading-snug"><span lang="zh-Hans" className="text-lg">{nhac.c}</span> {nhac.loi}{nhac.them > 0 && ` Còn ${nhac.them} lỗi khác.`}</p>
            <button type="button" onClick={xemMau} className="min-h-11 shrink-0 rounded-lg px-3 font-medium text-ngoc underline underline-offset-3">Xem mẫu</button>
          </div>
        )}
      </div>
      <div className={`flex min-h-0 min-w-0 flex-col ${hep ? 'gap-2' : 'gap-3'}`}>
        {to && (
          <div className={`flex items-center ${hep ? 'gap-1.5' : 'gap-3'}`}>
            {/* Chữ dài thì cắt phần đầu, luôn thấy chữ vừa chọn */}
            <output aria-label="Ô tra" className="flex min-w-0 flex-1 justify-end overflow-hidden text-2xl whitespace-nowrap"><span lang="zh-Hans" className="min-w-full shrink-0">{chu}</span></output>
            {!hep && nutXoay}
            {nutDoiCo}
          </div>
        )}
        {/* Khi mở rộng, chiều cao cố định để bảng không đổi cỡ giữa lúc viết */}
        <div className={`grid content-start ${hep ? 'min-h-0 flex-1 grid-cols-3 gap-1 overflow-y-auto' : `grid-cols-6 gap-1.5 ${to ? 'h-[6.375rem]' : 'min-h-24'}`}`} aria-live="polite">
          {ungVien.map((c, i) => (
            <button key={c + i} type="button" lang="zh-Hans" onClick={() => chon(c)}
              className={`khai ${hep ? 'h-10' : to ? 'h-12' : 'aspect-square min-h-11'} rounded-lg border text-2xl ${i ? 'border-vien hover:bg-chon' : 'border-ngoc bg-chon'}`}>{c}</button>
          ))}
          {!ungVien.length && (
            <p className="col-span-full text-sm text-phu">
              {tt === 'loi' ? 'Không tải được bộ nhận diện chữ viết tay.' : soNet && tt === 'dang-nap' ? 'Đang tải bộ nhận diện…'
                : soNet ? 'Chưa nhận ra chữ nào. Hãy viết thêm nét hoặc viết lại rõ hơn.'
                : 'Viết một chữ vào ô. Chạm vào chữ gợi ý để đưa vào ô tra, rồi viết chữ tiếp theo.'}
            </p>
          )}
        </div>
        <div className={hep ? 'grid auto-cols-fr grid-flow-col gap-1.5' : 'mt-auto flex flex-wrap gap-2'}>
          {tt === 'loi' && <Nut onClick={nap}>Tải lại</Nut>}
          <Nut {...nhan('Bỏ nét cuối')} disabled={!soNet} onClick={() => { tatDien(); datNhac(null); net.current = net.current.slice(0, -1); capNhat(); }}><Hinh ten="hoan" />{!hep && 'Bỏ nét cuối'}</Nut>
          <Nut {...nhan('Xóa bảng')} disabled={!soNet} onClick={xoa}><Hinh ten="thung" />{!hep && 'Xóa bảng'}</Nut>
          {hep && nutXoay}
          {!to && nutDoiCo}
          {!to && !manNgang && <Nut onClick={() => { datXoay(true); datTo(true); }}><Hinh ten="xoay" />Viết ngang</Nut>}
        </div>
      </div>
    </section>
  );
}
