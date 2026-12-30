import { useEffect, useRef, type PointerEvent as SuKien, type RefObject } from 'react';
import type { Diem, Net } from '../lib/net';

interface XuLy {
  /** Chỉ nhận nét khi đang bật; tắt thì ngón tay cuộn trang như thường */
  bat: boolean;
  /** Bảng đang được xoay 90° theo chiều kim đồng hồ */
  quay?: boolean;
  /** Đặt bút xuống */
  batDau?: () => void;
  /** Nét đang viết có thêm điểm */
  ve: () => void;
  /** Nhấc bút */
  xong: (s: Net) => void;
}

/** Nhận nét viết bằng ngón tay, bút hoặc chuột trên canvas. `dang` là nét đang viết. */
export function useBut(cv: RefObject<HTMLCanvasElement | null>, { bat, quay = false, batDau, ve, xong }: XuLy) {
  const dang = useRef<{ id: number; diem: Net } | null>(null);
  const lucBut = useRef(0);

  useEffect(() => {
    const c = cv.current;
    if (!c || !bat) return;
    // Không chặn thì trình duyệt coi nét viết nhanh là vuốt trang và nuốt cú chạm chọn chữ ngay sau đó
    const chan = (e: Event) => e.preventDefault(), ds = ['touchstart', 'touchmove', 'touchend'];
    for (const t of ds) c.addEventListener(t, chan, { passive: false });
    return () => { for (const t of ds) c.removeEventListener(t, chan); };
  }, [cv, bat]);

  const toaDo = (e: PointerEvent): Diem => {
    const r = cv.current!.getBoundingClientRect(), canh = Math.min(r.width, r.height);
    const k = (v: number, dai: number) => Math.min(dai, Math.max(0, v)) / canh + 0.5 - dai / 2 / canh;
    // Bảng xoay: trục ngang của bảng chạy từ trên xuống, trục dọc chạy từ phải sang trái
    return quay ? [k(e.clientY - r.top, r.height), k(r.right - e.clientX, r.width)] : [k(e.clientX - r.left, r.width), k(e.clientY - r.top, r.height)];
  };
  const len = (e: SuKien) => {
    if (dang.current?.id !== e.pointerId) return;
    const s = dang.current.diem;
    dang.current = null;
    xong(s);
  };
  const su = {
    onPointerDown: (e: SuKien) => {
      if (!bat || e.button !== 0 || dang.current) return;
      if (e.pointerType === 'pen') lucBut.current = Date.now();
      // Vừa dùng bút thì bỏ qua lòng bàn tay chạm vào bảng
      else if (e.pointerType === 'touch' && Date.now() - lucBut.current < 4000) return;
      cv.current!.setPointerCapture(e.pointerId);
      batDau?.();
      dang.current = { id: e.pointerId, diem: [toaDo(e.nativeEvent)] };
      ve();
    },
    onPointerMove: (e: SuKien) => {
      if (dang.current?.id !== e.pointerId) return;
      const ds = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const x of ds.length ? ds : [e.nativeEvent]) dang.current.diem.push(toaDo(x));
      ve();
    },
    onPointerUp: len,
    onPointerCancel: len,
    onContextMenu: (e: SuKien | React.MouseEvent) => { if (bat) e.preventDefault(); },
  };
  return { dang, su };
}
