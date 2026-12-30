import type { Net } from '../lib/net';

/** Mặt vẽ đã xóa trắng, đúng độ nét màn hình. Ô chữ là hình vuông lớn nhất nằm giữa. */
export function khungVe(c: HTMLCanvasElement) {
  const tl = window.devicePixelRatio || 1, w = Math.round(c.offsetWidth * tl), h = Math.round(c.offsetHeight * tl), o = Math.min(w, h);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, w, h);
  x.lineCap = x.lineJoin = 'round';
  return { x, o, px: (a: number) => w / 2 + (a - 0.5) * o, py: (b: number) => h / 2 + (b - 0.5) * o };
}
export type Khung = ReturnType<typeof khungVe>;

/** Màu theo nền sáng/tối, ví dụ mauCua('ngoc') */
export const mauCua = (ten: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${ten}`).trim();

const daiNet = (s: Net) => s.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);

/** Vẽ một nét, `phan` là phần đã viết (0..1), `cong` để vẽ mềm nét mẫu */
export function veNet({ x, o, px, py }: Khung, s: Net, mau: string, { day = 0.03, phan = 1, mo = 1, cong = false } = {}) {
  x.globalAlpha = mo;
  x.strokeStyle = mau;
  x.lineWidth = o * day;
  x.beginPath();
  x.moveTo(px(s[0][0]), py(s[0][1]));
  if (s.length === 1) x.lineTo(px(s[0][0]) + 0.1, py(s[0][1]));
  // Phần nét đã viết tới
  let con = phan < 1 ? daiNet(s) * phan : Infinity;
  const p: Net = [s[0]];
  for (let i = 1; i < s.length && con > 0; i++) {
    const [a, b] = s[i - 1], [c, d] = s[i], l = Math.hypot(c - a, d - b), t = l > con ? con / l : 1;
    p.push([a + (c - a) * t, b + (d - b) * t]);
    con -= l;
  }
  for (let i = 1; i < p.length; i++) {
    const [a, b] = p[i - 1], [c, d] = p[i], sau = p[i + 1];
    // Nét mẫu chỉ có vài điểm: chỗ uốn nhẹ thì vẽ cong, chỗ gập gắt thì giữ góc
    if (cong && sau && (c - a) * (sau[0] - c) + (d - b) * (sau[1] - d) > 0.55 * Math.hypot(c - a, d - b) * Math.hypot(sau[0] - c, sau[1] - d)) {
      x.quadraticCurveTo(px(c), py(d), px((c + sau[0]) / 2), py((d + sau[1]) / 2));
    } else x.lineTo(px(c), py(d));
  }
  x.stroke();
  x.globalAlpha = 1;
}

/** Ghi số thứ tự ở đầu mỗi nét, hơi lùi về phía ngược chiều viết để không che nét */
export function veSo({ x, o, px, py }: Khung, mau: Net[]) {
  x.font = `600 ${Math.round(o * 0.062)}px system-ui, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  mau.forEach((s, i) => {
    const [a, b] = s[0], [c, d] = s[1] ?? s[0], l = Math.hypot(c - a, d - b) || 1;
    const u = Math.min(0.97, Math.max(0.03, a - ((c - a) / l) * 0.045)), v = Math.min(0.97, Math.max(0.03, b - ((d - b) / l) * 0.045));
    x.strokeStyle = mauCua('mat');
    x.lineWidth = o * 0.022;
    x.strokeText(String(i + 1), px(u), py(v));
    x.fillStyle = mauCua('canh');
    x.fillText(String(i + 1), px(u), py(v));
  });
}

/** Diễn lại cách viết từng nét: gọi `ve(i, phan)` khi đang viết nét i. Trả hàm dừng. */
export function dienNet(mau: Net[], ve: (i: number, phan: number) => void, xong: () => void): () => void {
  const giam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lau = mau.map((s) => 240 + daiNet(s) * 620);
  let bat = 0, id = requestAnimationFrame(function buoc(t) {
    bat ||= t;
    let d = t - bat;
    for (let i = 0; i < mau.length; i++) {
      if (d < lau[i] + 130) { ve(i, giam ? 1 : Math.min(1, d / lau[i])); id = requestAnimationFrame(buoc); return; }
      d -= lau[i] + 130;
    }
    xong();
  });
  return () => cancelAnimationFrame(id);
}
