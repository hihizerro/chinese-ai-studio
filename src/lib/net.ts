// Nét chữ viết tay: làm mượt, chuẩn hóa, so khớp và nhận diện.
// Tệp này không phụ thuộc trình duyệt hay tệp khác vì scripts/hoc-nhan-dien.mjs cũng dùng chính nó khi huấn luyện.

/** Tính theo ô vuông lớn nhất nằm giữa bảng: 0..1 là trong ô, ngoài khoảng đó là phần bảng hai bên ô. */
export type Diem = [number, number];
export type Net = Diem[];

const LUOI = 8, HUONG = 8;
/** Số chiều của véc-tơ đặc trưng: lưới 8×8, mỗi ô 8 hướng */
export const SO_CHIEU = LUOI * LUOI * HUONG;
/** Mỗi nét được chia thành số điểm cách đều này để so khớp */
export const SO_DIEM = 8;
const BUOC = SO_DIEM * 2;
const TOI_DA = 64;

const dai = (dx: number, dy: number) => Math.sqrt(dx * dx + dy * dy);

// --- Chuẩn bị nét ---

function rutGon(p: Net, a: number, b: number, e: number, giu: number[]) {
  const [x0, y0] = p[a], dx = p[b][0] - x0, dy = p[b][1] - y0, l = dai(dx, dy);
  let xa = 0, k = -1;
  for (let i = a + 1; i < b; i++) {
    const d = l > 1e-6 ? Math.abs(dx * (y0 - p[i][1]) - (x0 - p[i][0]) * dy) / l : dai(p[i][0] - x0, p[i][1] - y0);
    if (d > xa) { xa = d; k = i; }
  }
  if (xa > e) { rutGon(p, a, k, e, giu); giu.push(k); rutGon(p, k, b, e, giu); }
}

/** Bề lớn nhất của khung bao chữ */
export function coChu(net: Net[]): number {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const s of net) for (const [x, y] of s) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return Math.max(x1 - x0, y1 - y0, 0.05);
}

/**
 * Bỏ răng cưa do tay run và tọa độ nhảy theo pixel, chỉ giữ chỗ gập thật.
 * Thiếu bước này thì nét viết chậm trên màn hình có hàng trăm chỗ "gập" giả.
 */
export function muot(net: Net[], co = coChu(net)): Net[] {
  return net.map((s) => {
    const q: Net = [s[0]];
    for (const d of s) { const c = q[q.length - 1]; if (dai(d[0] - c[0], d[1] - c[1]) >= co * 0.015) q.push(d); }
    const cuoi = s[s.length - 1];
    if (q.length > 1) q[q.length - 1] = cuoi; else q.push(cuoi);
    if (q.length === 2) return dai(q[1][0] - q[0][0], q[1][1] - q[0][1]) > 1e-6 ? q : [q[0], [q[0][0] + co * 0.02, q[0][1] + co * 0.02]];
    const t = q.map((d, i): Diem => (i && i < q.length - 1 ? [(q[i - 1][0] + 2 * d[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * d[1] + q[i + 1][1]) / 4] : d));
    const giu = [0];
    rutGon(t, 0, t.length - 1, co * 0.02, giu);
    giu.push(t.length - 1);
    return giu.map((i) => t[i]);
  });
}

/** Đưa chữ về cùng vị trí và cỡ theo tâm và độ trải của mực: ít bị một nét dài lệch kéo sai như khi dùng khung bao. */
export function chuanHoa(net: Net[]): Net[] {
  let l = 0, mx = 0, my = 0, xx = 0, yy = 0;
  for (const s of net) for (let i = 0; i < s.length; i++) {
    const [x1, y1] = s[i], [x0, y0] = i ? s[i - 1] : s[i], d = i ? dai(x1 - x0, y1 - y0) : 1e-3, x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    l += d; mx += d * x; my += d * y;
    xx += d * (x * x + (x1 - x0) ** 2 / 12); yy += d * (y * y + (y1 - y0) ** 2 / 12);
  }
  mx /= l; my /= l;
  const sx = Math.sqrt(Math.max(xx / l - mx * mx, 1e-6)), sy = Math.sqrt(Math.max(yy / l - my * my, 1e-6)), m = Math.max(sx, sy, 0.02);
  const ax = Math.min(Math.sqrt(sx / m) / (sx * 4), 1 / (m * 1.2)), ay = Math.min(Math.sqrt(sy / m) / (sy * 4), 1 / (m * 1.2));
  return net.map((s) => s.map(([x, y]): Diem => [0.5 + (x - mx) * ax, 0.5 + (y - my) * ay]));
}

// Mỗi hướng nét rải ra các hướng lân cận; nét viết ngược chiều vẫn được tính một phần
const SO_GOC = 64;
const RAI = new Float32Array(SO_GOC * HUONG);
for (let a = 0; a < SO_GOC; a++) for (let h = 0; h < HUONG; h++) {
  const c = Math.cos((a / SO_GOC - h / HUONG) * 2 * Math.PI);
  RAI[a * HUONG + h] = Math.exp(6 * (c - 1)) + 0.2 * Math.exp(6 * (-c - 1));
}

/** Véc-tơ mô tả ở mỗi vùng của chữ có bao nhiêu mực theo hướng nào. Không phụ thuộc thứ tự và số nét. */
export function dacTrung(net: Net[], ra = new Float32Array(SO_CHIEU)): Float32Array {
  ra.fill(0);
  for (const s of net) for (let i = 1; i < s.length; i++) {
    const [x0, y0] = s[i - 1], dx = s[i][0] - x0, dy = s[i][1] - y0, l = dai(dx, dy);
    if (l < 1e-6) continue;
    const a = (Math.round((Math.atan2(dy, dx) / (2 * Math.PI) + 1) * SO_GOC) % SO_GOC) * HUONG, n = Math.ceil(l * LUOI * 2);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const gx = Math.min(LUOI - 1, Math.max(0, (x0 + dx * t) * LUOI - 0.5)), gy = Math.min(LUOI - 1, Math.max(0, (y0 + dy * t) * LUOI - 0.5));
      const cx = Math.round(gx), cy = Math.round(gy);
      for (let y = Math.max(0, cy - 1); y <= Math.min(LUOI - 1, cy + 1); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(LUOI - 1, cx + 1); x++) {
        const q = (l / n) * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / 0.98), o = (y * LUOI + x) * HUONG;
        for (let h = 0; h < HUONG; h++) ra[o + h] += q * RAI[a + h];
      }
    }
  }
  let t = 0;
  for (let i = 0; i < SO_CHIEU; i++) { t += ra[i]; ra[i] = Math.sqrt(ra[i]); }
  t = Math.sqrt(t) || 1;
  for (let i = 0; i < SO_CHIEU; i++) ra[i] /= t;
  return ra;
}

/** Khung nhỏ lại (thu bảng, xoay máy) thì co cả chữ quanh tâm để không nét nào bị cắt. `nx`, `ny` là nửa bề ngang, nửa bề cao của khung. */
export function vuaKhung(net: Net[], nx: number, ny: number): Net[] {
  let t = 1;
  for (const [x, y] of net.flat()) t = Math.min(t, nx / Math.abs(x - 0.5), ny / Math.abs(y - 0.5));
  t *= 0.96; // chừa lề cho bề dày nét
  return t < 0.96 ? net.map((s) => s.map(([x, y]): Diem => [0.5 + (x - 0.5) * t, 0.5 + (y - 0.5) * t])) : net;
}

// --- So khớp từng nét ---

/** Các nét đã chia điểm đều: `p` chứa SO_DIEM điểm mỗi nét, `l` là độ dài */
export interface Goi { n: number; p: Float32Array; l: Float32Array; gop?: Goi[]; vt?: number }

/** Chia một nét thành SO_DIEM điểm cách đều, trả độ dài nét */
function chiaDeu(s: Net, ra: Float32Array, o: number): number {
  let tong = 0;
  for (let i = 1; i < s.length; i++) tong += dai(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  let i = 1, d = 0, l = s.length > 1 ? dai(s[1][0] - s[0][0], s[1][1] - s[0][1]) : 0;
  for (let k = 0; k < SO_DIEM; k++) {
    const m = (tong * k) / (SO_DIEM - 1);
    while (i < s.length - 1 && d + l < m) { d += l; i++; l = dai(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); }
    const t = l > 1e-9 ? Math.min(1, (m - d) / l) : 0, a = s[i - 1], b = s[i] ?? a;
    ra[o + 2 * k] = a[0] + (b[0] - a[0]) * t;
    ra[o + 2 * k + 1] = a[1] + (b[1] - a[1]) * t;
  }
  return tong;
}

export function goiNet(net: Net[]): Goi {
  const p = new Float32Array(net.length * BUOC), l = new Float32Array(net.length);
  net.forEach((s, i) => { l[i] = chiaDeu(s, p, i * BUOC); });
  return { n: net.length, p, l };
}

/** Lệch tâm và lệch dáng của hai nét; dáng tính cả chiều xuôi lẫn chiều ngược. */
export function soHaiNet(p: Float32Array, a: number, q: Float32Array, b: number) {
  let cx = 0, cy = 0;
  for (let k = 0; k < BUOC; k += 2) { cx += p[a + k] - q[b + k]; cy += p[a + k + 1] - q[b + k + 1]; }
  cx /= SO_DIEM; cy /= SO_DIEM;
  let xuoi = 0, nguoc = 0;
  for (let k = 0; k < BUOC; k += 2) {
    const u = p[a + k] - cx, v = p[a + k + 1] - cy, r = BUOC - 2 - k;
    xuoi += dai(u - q[b + k], v - q[b + k + 1]);
    nguoc += dai(u - q[b + r], v - q[b + r + 1]);
  }
  return { tam: dai(cx, cy), xuoi: xuoi / SO_DIEM, nguoc: nguoc / SO_DIEM };
}
// Bản trả một số của soHaiNet, chạy hàng trăm nghìn lần mỗi lượt nhận diện nên không tạo đối tượng
function lechNet(p: Float32Array, a: number, q: Float32Array, b: number): number {
  let cx = 0, cy = 0;
  for (let k = 0; k < BUOC; k += 2) { cx += p[a + k] - q[b + k]; cy += p[a + k + 1] - q[b + k + 1]; }
  cx /= SO_DIEM; cy /= SO_DIEM;
  let xuoi = 0, nguoc = 0;
  for (let k = 0; k < BUOC; k += 2) {
    const u = p[a + k] - cx, v = p[a + k + 1] - cy, r = BUOC - 2 - k;
    xuoi += dai(u - q[b + k], v - q[b + k + 1]);
    nguoc += dai(u - q[b + r], v - q[b + r + 1]);
  }
  return dai(cx, cy) + 1.2 * Math.min(xuoi / SO_DIEM, nguoc / SO_DIEM + 0.06);
}

// Ghép cặp tối ưu trên ma trận vuông n×n (thuật toán Hungary)
const hU = new Float64Array(TOI_DA + 1), hV = new Float64Array(TOI_DA + 1), hM = new Float64Array(TOI_DA + 1);
const hP = new Int32Array(TOI_DA + 1), hW = new Int32Array(TOI_DA + 1), hD = new Uint8Array(TOI_DA + 1);
function ghepCap(c: Float64Array, n: number, ra: Int32Array) {
  hU.fill(0, 0, n + 1); hV.fill(0, 0, n + 1); hP.fill(0, 0, n + 1);
  for (let i = 1; i <= n; i++) {
    hP[0] = i;
    let j0 = 0;
    hM.fill(1e9, 0, n + 1); hD.fill(0, 0, n + 1);
    do {
      hD[j0] = 1;
      const i0 = hP[j0];
      let d = 1e9, j1 = 0;
      for (let j = 1; j <= n; j++) if (!hD[j]) {
        const x = c[(i0 - 1) * n + j - 1] - hU[i0] - hV[j];
        if (x < hM[j]) { hM[j] = x; hW[j] = j0; }
        if (hM[j] < d) { d = hM[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (hD[j]) { hU[hP[j]] += d; hV[j] -= d; } else hM[j] -= d;
      j0 = j1;
    } while (hP[j0]);
    do { const j1 = hW[j0]; hP[j0] = hP[j1]; j0 = j1; } while (j0);
  }
  for (let j = 1; j <= n; j++) ra[hP[j] - 1] = j - 1;
}

const NEN = 0.12; // nét chấm rất ngắn vẫn có tiếng nói
const PHAT_THUA = 0.15; // nét không ghép được với nét nào
const chiPhi = new Float64Array(TOI_DA * TOI_DA);
const mauCo = new Float32Array(TOI_DA * BUOC);
const tamNet = new Float32Array(BUOC);

/**
 * Ghép n nét người viết với k nét mẫu, có co giãn mẫu theo bố cục người viết. Trả tổng chi phí;
 * `cap[i]` là nét mẫu ứng với nét i (>= k là không có), `mauCo` là mẫu sau khi co giãn.
 */
function ghepNet(nd: Goi, mp: Float32Array, ml: Float32Array, k: number, cap: Int32Array): number {
  const n = nd.n, m = Math.max(n, k), { p, l } = nd;
  let q = mp;
  for (let vong = 0; ; vong++) {
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
      chiPhi[i * m + j] = i < n
        ? (j < k ? lechNet(p, i * BUOC, q, j * BUOC) * ((l[i] + ml[j]) / 2 + NEN) : (l[i] + NEN) * PHAT_THUA)
        : (ml[j] + NEN) * PHAT_THUA;
    }
    ghepCap(chiPhi, m, cap);
    if (vong) break;
    let s = 0, x1 = 0, x2 = 0, xy = 0, xx = 0, y1 = 0, y2 = 0, yy = 0, yz = 0;
    for (let i = 0; i < n; i++) {
      const j = cap[i];
      if (j >= k) continue;
      for (let e = 0; e < BUOC; e += 2) {
        const a = p[i * BUOC + e], b = q[j * BUOC + e], c = p[i * BUOC + e + 1], d = q[j * BUOC + e + 1];
        s++; x1 += b; x2 += a; xy += a * b; xx += b * b; y1 += d; y2 += c; yy += d * d; yz += c * d;
      }
    }
    if (!s) break;
    x1 /= s; x2 /= s; y1 /= s; y2 /= s;
    const kep = (v: number) => Math.min(1.6, Math.max(0.6, v)), r = 0.015; // r kéo về nguyên trạng để không khớp gượng
    const ax = kep((xy / s - x1 * x2 + r) / (xx / s - x1 * x1 + r)), ay = kep((yz / s - y1 * y2 + r) / (yy / s - y1 * y1 + r));
    for (let j = 0; j < k * BUOC; j += 2) { mauCo[j] = (q[j] - x1) * ax + x2; mauCo[j + 1] = (q[j + 1] - y1) * ay + y2; }
    q = mauCo;
  }
  let tong = 0;
  for (let i = 0; i < m; i++) tong += chiPhi[i * m + cap[i]];
  return tong;
}

/** Nối nét a và b thành một, chia điểm lại vào `ra` */
function noiNet(p: Float32Array, a: number, b: number, ra: Float32Array): number {
  const s: Net = [];
  for (const z of [a, b]) for (let e = 0; e < BUOC; e += 2) s.push([p[z * BUOC + e], p[z * BUOC + e + 1]]);
  return chiaDeu(s, ra, 0);
}
function boNet(p: Float32Array, l: Float32Array, i: number, n: number) {
  p.copyWithin(i * BUOC, (i + 1) * BUOC, n * BUOC);
  l.copyWithin(i, i + 1, n);
}

const capA = new Int32Array(TOI_DA), capB = new Int32Array(TOI_DA);
const gopP = new Float32Array(TOI_DA * BUOC), gopL = new Float32Array(TOI_DA);

export interface KetQuaKhop {
  /** Độ lệch trung bình, 0 là trùng khít */
  lech: number;
  /** Tỉ lệ cặp nét bị đảo thứ tự */
  dao: number;
  /** Số nét mẫu bị người viết dính vào nét khác */
  gop: number;
  /** Số nét người viết tách thừa từ một nét gập */
  tach: number;
  /** Các bước gộp lần lượt áp dụng cho nét mẫu (hoặc nét người viết nếu tach > 0): gộp nét i với nét i + 1 */
  buocGop: number[];
  /** Nét mẫu ứng với từng nét người viết, tính sau khi gộp; -1 là không có */
  cap: number[];
  /** Viết đúng thứ tự mẫu thì lệch thêm bao nhiêu so với cách ghép tốt nhất; gần 0 là đúng thứ tự */
  lechThuTu: number;
  /** Các nét (theo số của người viết) bị viết ngược chiều */
  nguoc: number[];
}

function khopMot(nd: Goi, mau: Goi, ghiCap: boolean): KetQuaKhop {
  const n = nd.n;
  let k = mau.n, tong = ghepNet(nd, mau.p, mau.l, k, capA), l = 0, gop = 0;
  let buocGop: number[] = [], lechThuTu = Infinity, nguoc: number[] = [];
  // Đọc ngay sau mỗi lần ghép vì các bảng tạm sẽ bị ghi đè
  const ghi = (cap: Int32Array) => {
    if (!ghiCap) return;
    nguoc = [];
    lechThuTu = n === k ? -tong : Infinity;
    for (let i = 0; i < n; i++) {
      if (n === k) lechThuTu += chiPhi[i * n + i];
      if (cap[i] >= k || nd.l[i] < 0.12) continue;
      const x = soHaiNet(nd.p, i * BUOC, mauCo, cap[i] * BUOC);
      if (x.nguoc < x.xuoi * 0.45) nguoc.push(i);
    }
  };
  ghi(capA);
  for (let i = 0; i < n; i++) l += nd.l[i] + NEN;
  for (let j = 0; j < k; j++) l += mau.l[j] + NEN;
  if (n < k && (ghiCap || (tong * 2) / l < 0.12)) {
    // Người viết có thể đã dính các nét liền nhau: thử gộp nét mẫu cho tới khi bằng số nét
    gopP.set(mau.p); gopL.set(mau.l);
    const thu: number[] = [];
    for (let k2 = k; k2 > n;) {
      let tot = 1e9, tj = -1;
      for (let j = 0; j + 1 < k2; j++) {
        noiNet(gopP, j, j + 1, tamNet);
        for (let i = 0; i < n; i++) { const x = lechNet(nd.p, i * BUOC, tamNet, 0); if (x < tot) { tot = x; tj = j; } }
      }
      gopL[tj] = noiNet(gopP, tj, tj + 1, tamNet);
      gopP.set(tamNet, tj * BUOC);
      boNet(gopP, gopL, tj + 1, k2);
      k2--;
      thu.push(tj);
      const c = ghepNet(nd, gopP, gopL, k2, capB) + (mau.n - k2) * 0.01;
      if (c < tong) { tong = c; capA.set(capB); k = k2; gop = mau.n - k2; buocGop = thu.slice(); ghi(capA); }
    }
  }
  let cs = 0, dao = 0;
  for (let i = 0; i < n; i++) if (capA[i] < k) for (let j = i + 1; j < n; j++) if (capA[j] < k) { cs++; if (capA[j] < capA[i]) dao++; }
  return {
    lech: (tong * 2) / l, dao: cs ? dao / cs : 0, gop, tach: 0, buocGop, lechThuTu: (lechThuTu * 2) / l, nguoc,
    cap: ghiCap ? Array.from(capA.subarray(0, n), (j) => (j < k ? j : -1)) : [],
  };
}

/** Các bản gộp dần những nét người viết nhấc bút giữa chừng (điểm cuối nét này sát điểm đầu nét sau) */
function gopNguoiViet(nd: Goi): Goi[] {
  const ra: Goi[] = [];
  for (let c = nd; ra.length < 3 && c.n > 1;) {
    let gan = 0.14, vt = -1;
    for (let i = 0; i + 1 < c.n; i++) {
      const o = (i + 1) * BUOC, g = dai(c.p[o - 2] - c.p[o], c.p[o - 1] - c.p[o + 1]);
      if (g < gan) { gan = g; vt = i; }
    }
    if (vt < 0) break;
    const p = c.p.slice(), l = c.l.slice();
    l[vt] = noiNet(p, vt, vt + 1, tamNet);
    p.set(tamNet, vt * BUOC);
    boNet(p, l, vt + 1, c.n);
    ra.push(c = { n: c.n - 1, p, l, vt });
  }
  return ra;
}

/** So chữ người viết với một chữ mẫu (cả hai đã qua chuanHoa), không cần đúng thứ tự hay đúng số nét. */
export function khopChu(nd: Goi, mau: Goi, ghiCap = false): KetQuaKhop {
  const kq = khopMot(nd, mau, ghiCap);
  if (nd.n <= mau.n) return kq;
  nd.gop ??= gopNguoiViet(nd);
  const v = Math.min(nd.gop.length, nd.n - mau.n);
  if (!v) return kq;
  const kq2 = khopMot(nd.gop[v - 1], mau, ghiCap);
  return kq2.lech < kq.lech ? { ...kq2, tach: v, buocGop: nd.gop.slice(0, v).map((g) => g.vt!) } : kq;
}

/** Các yếu tố để xếp hạng một ứng viên; trọng số học ở scripts/hoc-nhan-dien.mjs */
export const SO_YEU_TO = 12;
export function yeuTo(giong: number, k: KetQuaKhop, n: number, m: number, thongDung: number): number[] {
  return [giong, k.lech, k.dao, Math.sqrt(k.dao), Math.max(0, m - n) / m, Math.max(0, n - k.tach - m) / n, thongDung,
    k.gop / m, k.tach / n, Math.min(k.lech, 0.06), giong * giong, giong * k.lech];
}

// --- Bộ nhận diện ---

export interface TuyChon {
  /** Dạng chữ người dùng ưu tiên: chỉ phân định khi hai chữ gần giống nhau */
  uuTien?: 'gian' | 'phon';
  /** Chữ thường đi tiếp sau phần đã viết -> tần suất */
  tiep?: Map<string, number>;
  /** Chỉ nhận những chữ này */
  nhan?: (c: string) => boolean;
  so?: number;
}
export interface UngVien { c: string; diem: number }

/** Đọc public/data/net.bin (do scripts/hoc-nhan-dien.mjs tạo) */
export class NhanDien {
  readonly chu: string[] = [];
  private viTri = new Map<string, number>();
  private dau: Uint32Array;
  private soNet: Uint8Array;
  private b: Uint8Array;
  private w: Float32Array;
  private goc: Float32Array;
  private trongSo: Float32Array;
  private mau: Int8Array;
  private chuanMau: Float32Array;
  private pho: Uint8Array;
  private loai: Uint8Array;
  private d: number;
  private san: (Goi | undefined)[] = [];
  private z: Float32Array;

  constructor(b: Uint8Array) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let o = 8;
    const n = v.getUint32(0, true), d = v.getUint32(4, true);
    const thuc = (k: number) => { const a = new Float32Array(k); for (let i = 0; i < k; i++, o += 4) a[i] = v.getFloat32(o, true); return a; };
    this.b = b;
    this.d = d;
    this.z = new Float32Array(d);
    this.trongSo = thuc(SO_YEU_TO);
    this.goc = thuc(d);
    const co = thuc(d);
    this.w = new Float32Array(d * SO_CHIEU);
    for (let i = 0; i < d; i++) for (let k = 0; k < SO_CHIEU; k++, o++) this.w[i * SO_CHIEU + k] = v.getInt8(o) * co[i];
    this.mau = new Int8Array(b.buffer, b.byteOffset + o, n * d); o += n * d;
    this.chuanMau = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = i * d; k < (i + 1) * d; k++) s += this.mau[k] ** 2; this.chuanMau[i] = Math.sqrt(s) || 1; }
    this.pho = b.subarray(o, o += n);
    this.loai = b.subarray(o, o += n);
    this.dau = new Uint32Array(n);
    this.soNet = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const c = String.fromCodePoint((b[o] << 16) | (b[o + 1] << 8) | b[o + 2]);
      this.chu.push(c);
      this.viTri.set(c, i);
      this.soNet[i] = b[o + 3];
      this.dau[i] = o += 4;
      for (let s = 0; s < this.soNet[i]; s++) o += 1 + b[o] * 2;
    }
  }

  /** Nét chuẩn của một chữ theo đúng bút thuận, tọa độ 0..1 */
  net(c: string): Net[] | null {
    const i = this.viTri.get(c);
    return i === undefined ? null : this.docNet(i);
  }
  private docNet(i: number): Net[] {
    const { b } = this;
    let o = this.dau[i];
    return Array.from({ length: this.soNet[i] }, () => {
      const s: Net = [];
      for (let k = b[o++]; k > 0; k--, o += 2) s.push([b[o] / 255, b[o + 1] / 255]);
      return s;
    });
  }

  /** Các chữ giống nhất, giống nhất đứng đầu. Hiệu hai điểm là log tỉ lệ khả năng đúng. */
  nhan(net: Net[], { uuTien = 'gian', tiep, nhan, so = 12 }: TuyChon = {}): UngVien[] {
    if (!net.length || net.length > 40) return [];
    const { d, w, z, mau } = this, N = this.chu.length;
    const u = chuanHoa(muot(net)), nd = goiNet(u), n = nd.n, t = dacTrung(u);
    let l = 0;
    for (let a = 0; a < d; a++) {
      let s = -this.goc[a];
      for (let k = 0, o = a * SO_CHIEU; k < SO_CHIEU; k++) s += w[o + k] * t[k];
      z[a] = s; l += s * s;
    }
    l = Math.sqrt(l) || 1;
    const giong = new Float32Array(N), xet: number[] = [];
    let cao = -1;
    for (let i = 0; i < N; i++) {
      const m = this.soNet[i];
      if (m < n - 2 - n * 0.15 || m > n * 1.7 + 2) continue;
      let s = 0;
      for (let k = 0, o = i * d; k < d; k++) s += mau[o + k] * z[k];
      giong[i] = s /= l * this.chuanMau[i];
      if (s > cao) cao = s;
      if (s > cao - 0.5) xet.push(i);
    }
    xet.sort((a, b) => giong[b] - giong[a]);
    const ra: UngVien[] = [];
    for (const i of xet) {
      if (ra.length >= 100 || giong[i] < cao - 0.5) break;
      if (nhan && !nhan(this.chu[i])) continue;
      const m = this.san[i] ??= goiNet(chuanHoa(this.docNet(i)));
      const yt = yeuTo(giong[i], khopChu(nd, m), n, m.n, this.pho[i] / 25);
      let s = 0;
      for (let k = 0; k < SO_YEU_TO; k++) s += yt[k] * this.trongSo[k];
      if (this.loai[i] === (uuTien === 'gian' ? 2 : 1)) s -= 0.8;
      const f = tiep?.get(this.chu[i]);
      if (f !== undefined) s += 0.55 * Math.log10(10 + f);
      ra.push({ c: this.chu[i], diem: s });
    }
    return ra.sort((a, b) => b.diem - a.diem).slice(0, so);
  }
}
