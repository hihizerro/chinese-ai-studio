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

/** Nét vẽ có tọa độ 0..1; thư viện cần khung 256. */
export function nhanDien(net: Diem[][], n = 12): string[] {
  const chuan = net.map((s) => {
    const p = s.map(([x, y]): Diem => [Math.round(x * 256), Math.round(y * 256)])
      .filter((d, i, a) => !i || d[0] !== a[i - 1][0] || d[1] !== a[i - 1][1]);
    return p.length > 1 ? p : [p[0], [p[0][0] + 3, p[0][1] + 3] as Diem]; // chấm một điểm
  });
  let ra: string[] = [];
  new HanziLookup.Matcher('mmah').match(new HanziLookup.AnalyzedCharacter(chuan), n, (m) => { ra = m.map((x) => x.character); });
  return ra;
}
