/** Tính theo ô vuông lớn nhất nằm giữa bảng: 0..1 là trong ô, ngoài khoảng đó là phần bảng hai bên ô. */
export type Diem = [number, number];

interface BoNhanDien {
  init(ten: string, url: string, xong: (ok: boolean) => void): void;
  AnalyzedCharacter: new (net: Diem[][]) => unknown;
  Matcher: new (ten: string) => { match(c: unknown, n: number, kq: (m: { character: string; score: number }[]) => void): void };
}
declare const HanziLookup: BoNhanDien;

let san: Promise<void> | null = null;

/** Nạp HanziLookupJS khi cần. Nạp lỗi thì lần sau được thử lại. */
export function napNhanDien(): Promise<void> {
  san ??= new Promise<void>((xong, hong) => {
    const goc = new URL('vendor/hanzilookup/', document.baseURI).href;
    const loi = () => { san = null; hong(new Error('Không tải được bộ nhận diện chữ viết tay.')); };
    const s = document.createElement('script');
    s.src = goc + 'hanzilookup.min.js';
    s.onerror = loi;
    s.onload = () => HanziLookup.init('mmah', goc + 'mmah.json', (ok) => (ok ? xong() : loi()));
    document.head.append(s);
  });
  return san;
}

/** Khung nhỏ lại (thu bảng, xoay máy) thì co cả chữ quanh tâm để không nét nào bị cắt. `nx`, `ny` là nửa bề ngang, nửa bề cao của khung. */
export function vuaKhung(net: Diem[][], nx: number, ny: number): Diem[][] {
  let t = 1;
  for (const [x, y] of net.flat()) t = Math.min(t, nx / Math.abs(x - 0.5), ny / Math.abs(y - 0.5));
  t *= 0.96; // chừa lề cho bề dày nét
  return t < 0.96 ? net.map((s) => s.map(([x, y]): Diem => [0.5 + (x - 0.5) * t, 0.5 + (y - 0.5) * t])) : net;
}

/** Đưa chữ về cùng một cỡ trong khung 256 của thư viện, vì thư viện bỏ qua đoạn ngắn hơn 12,5: chữ viết nhỏ trên bảng lớn sẽ mất nét. */
export function chuanHoa(net: Diem[][]): Diem[][] {
  const xs = net.flat().map((d) => d[0]), ys = net.flat().map((d) => d[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const t = 208 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 0.1);
  return net.map((s) => s.map(([x, y]): Diem => [Math.round((x - x0) * t) + 24, Math.round((y - y0) * t) + 24]));
}

export function nhanDien(net: Diem[][], n = 12): string[] {
  const chuan = chuanHoa(net).map((s) => {
    const p = s
      .filter((d, i, a) => !i || d[0] !== a[i - 1][0] || d[1] !== a[i - 1][1]);
    return p.length > 1 ? p : [p[0], [p[0][0] + 3, p[0][1] + 3] as Diem]; // chấm một điểm
  });
  let ra: string[] = [];
  new HanziLookup.Matcher('mmah').match(new HanziLookup.AnalyzedCharacter(chuan), n, (m) => { ra = m.map((x) => x.character); });
  return ra;
}
