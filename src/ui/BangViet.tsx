import { useCallback, useEffect, useRef, useState } from 'react';
import { napNhanDien, nhanDien, vuaKhung, type Diem } from '../lib/viet-tay';
import { Hinh, Nut, useManHinh } from './chung';

export function BangViet({ chu, onChon }: { chu: string; onChon: (chu: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const net = useRef<Diem[][]>([]);
  const dang = useRef<{ id: number; diem: Diem[] } | null>(null);
  const lucBut = useRef(0);
  const [soNet, datSoNet] = useState(0);
  const [ungVien, datUngVien] = useState<string[]>([]);
  const [tt, datTT] = useState<'dang-nap' | 'xong' | 'loi'>('dang-nap');
  const [to, datTo] = useState(false);
  const [xoay, datXoay] = useState(false);
  const manNgang = useManHinh('(orientation: landscape)');
  // Máy khóa xoay màn hình vẫn viết ngang được: xoay chính cái bảng. Máy đã tự xoay thì thôi.
  const quay = to && xoay && !manNgang;
  // Mở rộng theo chiều ngang: nhường chỗ cho ô viết, cột bên phải hẹp và nút chỉ còn biểu tượng
  const hep = to && (quay || manNgang);
  const nutTo = useRef<HTMLButtonElement>(null);

  const ve = useCallback(() => {
    const c = cv.current;
    if (!c) return;
    const tl = window.devicePixelRatio || 1;
    const w = Math.round(c.offsetWidth * tl), h = Math.round(c.offsetHeight * tl), o = Math.min(w, h);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const px = (a: number) => w / 2 + (a - 0.5) * o, py = (b: number) => h / 2 + (b - 0.5) * o;
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, w, h);
    x.strokeStyle = getComputedStyle(c).color;
    x.lineWidth = o * 0.03;
    x.lineCap = x.lineJoin = 'round';
    for (const s of [...net.current, ...(dang.current ? [dang.current.diem] : [])]) {
      x.beginPath();
      s.forEach(([a, b], i) => (i ? x.lineTo(px(a), py(b)) : x.moveTo(px(a), py(b))));
      if (s.length === 1) x.lineTo(px(s[0][0]) + 0.1, py(s[0][1]));
      x.stroke();
    }
  }, []);

  const nap = useCallback(() => {
    datTT('dang-nap');
    napNhanDien().then(() => { datTT('xong'); if (net.current.length) datUngVien(nhanDien(net.current)); }, () => datTT('loi'));
  }, []);
  useEffect(nap, [nap]);
  useEffect(() => {
    const c = cv.current!;
    const o = new ResizeObserver(() => {
      const w = c.offsetWidth, h = c.offsetHeight, canh = Math.min(w, h);
      if (canh) net.current = vuaKhung(net.current, w / 2 / canh, h / 2 / canh);
      ve();
    });
    o.observe(c);
    // Không chặn thì trình duyệt coi nét viết nhanh là vuốt trang và nuốt cú chạm chọn chữ ngay sau đó
    const chan = (e: Event) => e.preventDefault();
    for (const t of ['touchstart', 'touchmove', 'touchend']) c.addEventListener(t, chan, { passive: false });
    return () => { o.disconnect(); for (const t of ['touchstart', 'touchmove', 'touchend']) c.removeEventListener(t, chan); };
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

  const capNhat = () => {
    ve();
    datSoNet(net.current.length);
    datUngVien(tt === 'xong' && net.current.length ? nhanDien(net.current) : []);
  };
  const toaDo = (e: PointerEvent): Diem => {
    const r = cv.current!.getBoundingClientRect();
    const canh = Math.min(r.width, r.height);
    const k = (v: number, dai: number) => Math.min(dai, Math.max(0, v)) / canh + 0.5 - dai / 2 / canh;
    // Bảng xoay 90° theo chiều kim đồng hồ: trục ngang của bảng chạy từ trên xuống, trục dọc chạy từ phải sang trái
    return quay ? [k(e.clientY - r.top, r.height), k(r.right - e.clientX, r.width)] : [k(e.clientX - r.left, r.width), k(e.clientY - r.top, r.height)];
  };
  const xuong = (e: React.PointerEvent) => {
    if (e.button !== 0 || dang.current) return;
    if (e.pointerType === 'pen') lucBut.current = Date.now();
    // Vừa dùng bút thì bỏ qua lòng bàn tay chạm vào bảng
    else if (e.pointerType === 'touch' && Date.now() - lucBut.current < 4000) return;
    cv.current!.setPointerCapture(e.pointerId);
    dang.current = { id: e.pointerId, diem: [toaDo(e.nativeEvent)] };
    ve();
  };
  const di = (e: React.PointerEvent) => {
    if (dang.current?.id !== e.pointerId) return;
    const ds = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const x of ds.length ? ds : [e.nativeEvent]) dang.current.diem.push(toaDo(x));
    ve();
  };
  const len = (e: React.PointerEvent) => {
    if (dang.current?.id !== e.pointerId) return;
    net.current.push(dang.current.diem);
    dang.current = null;
    capNhat();
  };
  const xoa = () => { net.current = []; dang.current = null; capNhat(); };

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
      <canvas ref={cv} aria-label="Vùng viết chữ Hán" onPointerDown={xuong} onPointerMove={di} onPointerUp={len} onPointerCancel={len}
        onContextMenu={(e) => e.preventDefault()}
        className={`o-luoi w-full cursor-crosshair touch-none select-none rounded-lg text-muc ${to ? 'h-full' : 'mx-auto aspect-square max-w-[19rem]'}`} />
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
            <button key={c + i} type="button" lang="zh-Hans" onClick={() => { onChon(c); xoa(); }}
              className={`khai ${hep ? 'h-10' : to ? 'h-12' : 'aspect-square min-h-11'} rounded-lg border text-2xl ${i ? 'border-vien hover:bg-chon' : 'border-ngoc bg-chon'}`}>{c}</button>
          ))}
          {!ungVien.length && (
            <p className="col-span-full text-sm text-phu">
              {tt === 'loi' ? 'Không tải được bộ nhận diện chữ viết tay.' : soNet && tt === 'dang-nap' ? 'Đang tải bộ nhận diện…'
                : soNet ? 'Chưa nhận ra chữ nào. Hãy viết thêm nét hoặc viết lại rõ hơn.'
                : 'Viết một chữ vào ô, rõ từng nét và đúng thứ tự. Chạm vào chữ gợi ý để đưa vào ô tra, rồi viết chữ tiếp theo.'}
            </p>
          )}
        </div>
        <div className={hep ? 'grid auto-cols-fr grid-flow-col gap-1.5' : 'mt-auto flex flex-wrap gap-2'}>
          {tt === 'loi' && <Nut onClick={nap}>Tải lại</Nut>}
          <Nut {...nhan('Bỏ nét cuối')} disabled={!soNet} onClick={() => { net.current.pop(); capNhat(); }}><Hinh ten="hoan" />{!hep && 'Bỏ nét cuối'}</Nut>
          <Nut {...nhan('Xóa bảng')} disabled={!soNet} onClick={xoa}><Hinh ten="thung" />{!hep && 'Xóa bảng'}</Nut>
          {hep && nutXoay}
          {!to && nutDoiCo}
          {!to && !manNgang && <Nut onClick={() => { datXoay(true); datTo(true); }}><Hinh ten="xoay" />Viết ngang</Nut>}
        </div>
      </div>
    </section>
  );
}
