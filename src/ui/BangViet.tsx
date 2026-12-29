import { useCallback, useEffect, useRef, useState } from 'react';
import { napNhanDien, nhanDien, type Diem } from '../lib/viet-tay';
import { Hinh, Nut } from './chung';

export function BangViet({ onChon }: { onChon: (chu: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const net = useRef<Diem[][]>([]);
  const dang = useRef<{ id: number; diem: Diem[] } | null>(null);
  const lucBut = useRef(0);
  const [soNet, datSoNet] = useState(0);
  const [ungVien, datUngVien] = useState<string[]>([]);
  const [tt, datTT] = useState<'dang-nap' | 'xong' | 'loi'>('dang-nap');

  const ve = useCallback(() => {
    const c = cv.current;
    if (!c) return;
    const tl = window.devicePixelRatio || 1;
    const r = c.getBoundingClientRect();
    const w = Math.round(r.width * tl);
    if (c.width !== w) { c.width = w; c.height = w; }
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, w, w);
    x.strokeStyle = getComputedStyle(c).color;
    x.lineWidth = w * 0.03;
    x.lineCap = x.lineJoin = 'round';
    for (const s of [...net.current, ...(dang.current ? [dang.current.diem] : [])]) {
      x.beginPath();
      s.forEach(([a, b], i) => (i ? x.lineTo(a * w, b * w) : x.moveTo(a * w, b * w)));
      if (s.length === 1) x.lineTo(s[0][0] * w + 0.1, s[0][1] * w);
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
    const o = new ResizeObserver(ve);
    o.observe(c);
    // Không chặn thì trình duyệt coi nét viết nhanh là vuốt trang và nuốt cú chạm chọn chữ ngay sau đó
    const chan = (e: Event) => e.preventDefault();
    for (const t of ['touchstart', 'touchmove', 'touchend']) c.addEventListener(t, chan, { passive: false });
    return () => { o.disconnect(); for (const t of ['touchstart', 'touchmove', 'touchend']) c.removeEventListener(t, chan); };
  }, [ve]);

  const capNhat = () => {
    ve();
    datSoNet(net.current.length);
    datUngVien(tt === 'xong' && net.current.length ? nhanDien(net.current) : []);
  };
  const toaDo = (e: PointerEvent): Diem => {
    const r = cv.current!.getBoundingClientRect();
    const k = (v: number) => Math.min(1, Math.max(0, v));
    return [k((e.clientX - r.left) / r.width), k((e.clientY - r.top) / r.height)];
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

  return (
    <section aria-label="Bảng viết tay" className="hien grid gap-3 rounded-xl border border-vien bg-mat p-3 sm:grid-cols-[minmax(0,17rem)_1fr]">
      <canvas ref={cv} aria-label="Vùng viết chữ Hán" onPointerDown={xuong} onPointerMove={di} onPointerUp={len} onPointerCancel={len}
        onContextMenu={(e) => e.preventDefault()}
        className="o-luoi mx-auto aspect-square w-full max-w-[19rem] cursor-crosshair touch-none select-none rounded-lg text-muc" />
      <div className="flex min-w-0 flex-col gap-3">
        <div className="grid min-h-24 grid-cols-6 content-start gap-1.5" aria-live="polite">
          {ungVien.map((c, i) => (
            <button key={c + i} type="button" lang="zh-Hans" onClick={() => { onChon(c); xoa(); }}
              className={`khai aspect-square min-h-11 rounded-lg border text-2xl ${i ? 'border-vien hover:bg-chon' : 'border-ngoc bg-chon'}`}>{c}</button>
          ))}
          {!ungVien.length && (
            <p className="col-span-6 text-sm text-phu">
              {tt === 'loi' ? 'Không tải được bộ nhận diện chữ viết tay.' : soNet && tt === 'dang-nap' ? 'Đang tải bộ nhận diện…'
                : soNet ? 'Chưa nhận ra chữ nào. Hãy viết thêm nét hoặc viết lại rõ hơn.'
                : 'Viết một chữ vào ô, rõ từng nét và đúng thứ tự. Chạm vào chữ gợi ý để đưa vào ô tra, rồi viết chữ tiếp theo.'}
            </p>
          )}
        </div>
        <div className="mt-auto flex flex-wrap gap-2">
          {tt === 'loi' && <Nut onClick={nap}>Tải lại</Nut>}
          <Nut disabled={!soNet} onClick={() => { net.current.pop(); capNhat(); }}><Hinh ten="hoan" />Bỏ nét cuối</Nut>
          <Nut disabled={!soNet} onClick={xoa}><Hinh ten="xoa" />Xóa bảng</Nut>
        </div>
      </div>
    </section>
  );
}
