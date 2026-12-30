// Tạo public/data/net.bin: nét chuẩn của từng chữ (bút thuận) và tham số nhận diện chữ viết tay.
// Cách học: bóp méo nét chuẩn theo các lỗi viết hay gặp để biết khác biệt nào chỉ là do tay viết (LDA),
// rồi học trọng số xếp hạng trên một nửa bộ mẫu người viết Tomoe; nửa còn lại chỉ dùng để chấm điểm.
// Cần data/raw (npm run tai-du-lieu). Chạy khoảng một phút.
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { gunzipSync, gzipSync } from 'node:zlib';
import bzip from 'seek-bzip';
import { chuanHoa, dacTrung, goiNet, khopChu, muot, NhanDien, SO_CHIEU as KY, SO_YEU_TO, yeuTo } from '../src/lib/net.ts';

const D = 64, BIEN_THE = 30, UNG_VIEN = 25;
const goc = new URL('../', import.meta.url);
const doc = (p) => readFileSync(new URL(p, goc));

// --- Dữ liệu ---
function rutGon(p, e) {
  if (p.length < 3) return p;
  const a = p[0], b = p.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let xa = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = l ? Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / l : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]);
    if (d > xa) { xa = d; k = i; }
  }
  return xa <= e ? [a, b] : [...rutGon(p.slice(0, k + 1), e).slice(0, -1), ...rutGon(p.slice(k), e)];
}
/**
 * Bỏ phần nhấn bút lông ở đầu và cuối nét (nét sổ của 十 hơi lệch trái ở đỉnh): viết bút thường không có.
 * Nét ngang thì nối thẳng tới điểm mút cũ, vì người viết thật kéo ngang phẳng chứ không dốc như chữ bút lông;
 * nét khác thì kéo dài đoạn chính cho thẳng. Móc và nét gập quặt gắt hơn 70° nên không bị đụng tới.
 */
function gotNhan(p) {
  let q = p;
  for (const lat of [false, true]) {
    if (lat) q = [...q].reverse();
    for (let lan = 0; lan < 2 && q.length > 2; lan++) {
      const [a, b, c] = q, l0 = Math.hypot(b[0] - a[0], b[1] - a[1]), l1 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const tong = q.reduce((t, x, i) => (i ? t + Math.hypot(x[0] - q[i - 1][0], x[1] - q[i - 1][1]) : 0), 0);
      const cos = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (l0 * l1 || 1);
      if (l0 > 105 || l0 > tong * 0.3 || l1 < l0 * 0.8 || tong < 180 || cos > 0.96 || cos < 0.34) break;
      const k = (l0 * cos) / l1, ngang = Math.abs(c[0] - b[0]) > Math.abs(c[1] - b[1]) * 2;
      q = [ngang ? a : [b[0] - (c[0] - b[0]) * k, b[1] - (c[1] - b[1]) * k], ...q.slice(2)];
    }
    if (lat) q.reverse();
  }
  return q;
}
const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
/** Make Me a Hanzi: đường giữa của từng nét, trục y hướng lên từ -124 tới 900 */
const docMau = () => doc('data/raw/graphics.txt').toString('utf8').split('\n').filter(Boolean).map((l) => {
  const o = JSON.parse(l);
  return { c: o.character, net: o.medians.map((s) => rutGon(gotNhan(rutGon(s, 6)), 6).map(([x, y]) => [byte(x / 1024) / 255, byte((900 - y) / 1024) / 255])) };
});
/** Bộ mẫu Tomoe: 6.763 chữ giản thể do người viết */
function docNguoiViet() {
  const tar = bzip.decode(doc('data/raw/tomoe.tar.bz2'));
  for (let o = 0; o < tar.length;) {
    const ten = tar.toString('utf8', o, o + 100).replace(/\0.*$/s, ''), n = parseInt(tar.toString('utf8', o + 124, o + 136), 8) || 0;
    if (ten.endsWith('handwriting-zh_CN.s')) return tar.toString('utf8', o + 512, o + 512 + n).split('\n').flatMap((l) => {
      const m = l.match(/\(value (.+?)\)\(width (\d+)\)\(height (\d+)\)\(strokes (.+)\)\)\s*$/);
      return m ? [{ c: m[1], net: [...m[4].matchAll(/\((\(-?\d+ -?\d+\)(?:\(-?\d+ -?\d+\))*)\)/g)].map((s) => [...s[1].matchAll(/\((-?\d+) (-?\d+)\)/g)].map((p) => [p[1] / m[2], p[2] / m[3]])) }] : [];
    });
    o += 512 + Math.ceil(n / 512) * 512;
  }
  throw new Error('Không thấy handwriting-zh_CN.s trong tomoe.tar.bz2');
}
const bam = (c) => (Math.imul(c.codePointAt(0), 2654435761) >>> 0) / 2 ** 32;
const laHoc = (c) => bam(c) < 0.5;

// --- Các lỗi viết hay gặp ---
const ngauNhien = (h) => () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const chiaDay = (s, b) => { const r = [s[0]]; for (let i = 1; i < s.length; i++) { const [a, c] = s[i - 1], [x, y] = s[i], n = Math.max(1, Math.ceil(Math.hypot(x - a, y - c) / b)); for (let k = 1; k <= n; k++) r.push([a + (x - a) * k / n, c + (y - c) * k / n]); } return r; };
const chuan01 = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** Thói quen riêng của từng người, khác với chữ mẫu dù viết cẩn thận */
const thoiQuen = (net, r) => {
  const ph = r() < 0.7 ? r() * 1.15 : 0, boMoc = r() < 0.4 ? 0.7 : 0.1;
  let n = net.map((s) => {
    const l = s.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);
    // Không viết móc
    if (s.length > 2 && r() < boMoc) {
      const [a, b, c] = s.slice(-3), u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lv = Math.hypot(...v);
      if (lv < 0.16 && lv < l * 0.35 && (u[0] * v[0] + u[1] * v[1]) / (lv * Math.hypot(...u) || 1) < 0.4) s = s.slice(0, -1);
    }
    // Chấm và nét ngắn: mỗi người nghiêng một kiểu
    if (l < 0.24) {
      const g = chuan01(r) * 0.4, k = Math.exp(chuan01(r) * 0.25), cx = (s[0][0] + s.at(-1)[0]) / 2, cy = (s[0][1] + s.at(-1)[1]) / 2, C = Math.cos(g) * k, S = Math.sin(g) * k;
      s = s.map(([x, y]) => [cx + (x - cx) * C - (y - cy) * S, cy + (x - cx) * S + (y - cy) * C]);
    }
    // Ngang phẳng, sổ thẳng đứng; thỉnh thoảng viết ngược chiều
    const a = s[0], dx = s.at(-1)[0] - a[0], dy = s.at(-1)[1] - a[1];
    const q = Math.abs(dy) < Math.abs(dx) * 0.35 ? s.map(([x, y]) => [x, y - ph * dy * (x - a[0]) / (dx || 1)]) : Math.abs(dx) < Math.abs(dy) * 0.3 ? s.map(([x, y]) => [x - ph * dx * (y - a[1]) / (dy || 1), y]) : s;
    return r() < 0.03 ? [...q].reverse() : q;
  });
  // Bố cục: chia chữ ở một chỗ, hai phần rộng hẹp cao thấp khác mẫu
  for (const t of [0, 1]) if (r() < 0.6) {
    const p = 0.3 + r() * 0.4, m = p + chuan01(r) * 0.06, h = [1 + chuan01(r) * 0.09, 1 + chuan01(r) * 0.09], d = [chuan01(r) * 0.03, chuan01(r) * 0.03];
    n = n.map((s) => { const g = s.reduce((x, q) => x + q[t], 0) / s.length < p ? 0 : 1; return s.map((q) => { const v = q[t] < p ? q[t] * m / p : m + (q[t] - p) * (1 - m) / (1 - p), o = 0.5 + (q[1 - t] - 0.5) * h[g] + d[g]; return t ? [o, v] : [v, o]; }); });
  }
  return n;
};
/** Nhấc bút ở chỗ gập */
const tachNet = (net, r, lan) => {
  const n = [...net];
  for (; lan > 0; lan--) {
    const cho = n.flatMap((s, i) => s.flatMap((p, k) => {
      if (!k || k === s.length - 1) return [];
      const a = [p[0] - s[k - 1][0], p[1] - s[k - 1][1]], b = [s[k + 1][0] - p[0], s[k + 1][1] - p[1]], la = Math.hypot(...a), lb = Math.hypot(...b);
      return la > 0.06 && lb > 0.06 && (a[0] * b[0] + a[1] * b[1]) / la / lb < 0.55 ? [[i, k]] : [];
    }));
    if (!cho.length) break;
    const [i, k] = cho[Math.floor(r() * cho.length)], s = n[i], g = () => (r() - 0.5) * 0.03;
    n.splice(i, 1, s.slice(0, k + 1), [[s[k][0] + g(), s[k][1] + g()], ...s.slice(k + 1)]);
  }
  return n;
};
function meo(net, r, m) {
  const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const a = 1 + g() * 0.1 * m, d = 1 + g() * 0.1 * m, b = g() * 0.08 * m, c = g() * 0.08 * m, p1 = r() * 6, p2 = r() * 6, q = 0.02 * m, kx = 4 + r() * 6, ky = 4 + r() * 6;
  return net.map((s) => {
    const dx = g() * 0.02 * m, dy = g() * 0.02 * m, k = 1 + g() * 0.08 * m, xo = g() * 0.07 * m, C = Math.cos(xo), S = Math.sin(xo);
    const cx = s.reduce((t, e) => t + e[0], 0) / s.length, cy = s.reduce((t, e) => t + e[1], 0) / s.length;
    let ex = 0, ey = 0;
    return s.map(([x, y]) => {
      ex = ex * 0.8 + g() * 0.002 * m; ey = ey * 0.8 + g() * 0.002 * m;
      const u = (x - cx) * k, v = (y - cy) * k, X0 = cx + u * C - v * S + dx - 0.5, Y0 = cy + u * S + v * C + dy - 0.5, X = 0.5 + X0 * a + Y0 * b, Y = 0.5 + X0 * c + Y0 * d;
      return [X + q * Math.sin(ky * Y + p1) + ex, Y + q * Math.sin(kx * X + p2) + ey];
    });
  });
}
const daoNet = (net, r, lan) => { const n = [...net]; for (; lan > 0 && n.length > 1; lan--) { const a = Math.floor(r() * n.length), b = Math.min(n.length - 1, Math.max(0, a + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2)))); [n[a], n[b]] = [n[b], n[a]]; } return n; };
const dinhNet = (net, r, lan) => { const n = [...net]; for (; lan > 0 && n.length > 1; lan--) { const a = Math.floor(r() * (n.length - 1)); n.splice(a, 2, chiaDay([...n[a], ...n[a + 1]], 0.015)); } return n; };
const nguyen = (r, n) => 1 + Math.floor(r() * n);
const LOI = {
  chuan: (n) => n,
  'sai thứ tự': (n, r) => daoNet(n, r, nguyen(r, 3)),
  'dính nét': (n, r) => dinhNet(n, r, n.length > 6 ? nguyen(r, 3) : 1),
  'tách nét': (n, r) => meo(tachNet(n, r, nguyen(r, 2)), r, 0.9),
  méo: (n, r) => meo(n, r, 1.3),
  'gộp mọi lỗi': (n, r) => { n = meo(n, r, 1); if (r() < 0.5) n = daoNet(n, r, nguyen(r, 2)); return r() < 0.5 ? dinhNet(n, r, n.length > 7 ? 2 : 1) : n; },
  'ẩu nặng': (n, r) => { n = meo(n, r, 1.9); if (r() < 0.6) n = daoNet(n, r, nguyen(r, 3)); return r() < 0.6 ? dinhNet(n, r, n.length > 6 ? nguyen(r, 3) : 1) : n; },
};
/** Viết kèm lỗi, tọa độ nhảy theo pixel như màn hình thật */
export const viet = (net, loi, r) => LOI[loi](net.map((s) => chiaDay(s, 0.015)), r).map((s) => chiaDay(s, 0.004).map(([x, y]) => [Math.round(x * 330) / 330, Math.round(y * 330) / 330]));

// --- Đại số ---
/** S = L·Lᵀ */
const cholesky = (S, n) => { const L = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = S[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(s) : s / L[j * n + j]; } return L; };
const giai = (H, g) => { const n = g.length, A = H.map((h, i) => [...h, g[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } } return A.map((a, i) => a[n] / a[i]); };
/** D hướng phân biệt chữ tốt nhất so với nhiễu tay viết `S`; trả ma trận D×KY */
function lda(S, M, n) {
  const L = cholesky(S, KY), B = new Float64Array(KY * KY), X = new Float64Array(n * KY);
  for (let i = 0; i < n; i++) for (let a = 0; a < KY; a++) { let s = M[i * KY + a]; for (let k = 0; k < a; k++) s -= L[a * KY + k] * X[i * KY + k]; X[i * KY + a] = s / L[a * KY + a]; }
  for (let i = 0; i < n; i++) for (let a = 0; a < KY; a++) { const v = X[i * KY + a] / n; for (let b = a; b < KY; b++) B[a * KY + b] += v * X[i * KY + b]; }
  for (let a = 0; a < KY; a++) for (let b = 0; b < a; b++) B[a * KY + b] = B[b * KY + a];
  const r = ngauNhien(1), E = D + 16; // lặp trên không gian rộng hơn một chút cho mau hội tụ
  let Q = Array.from({ length: E }, () => Float64Array.from({ length: KY }, () => r() - 0.5));
  const trucGiao = () => Q.forEach((q, i) => { for (let j = 0; j < i; j++) { let s = 0; for (let k = 0; k < KY; k++) s += q[k] * Q[j][k]; for (let k = 0; k < KY; k++) q[k] -= s * Q[j][k]; } const l = Math.hypot(...q); for (let k = 0; k < KY; k++) q[k] /= l; });
  trucGiao();
  for (let v = 0; v < 60; v++) { Q = Q.map((q) => { const y = new Float64Array(KY); for (let a = 0; a < KY; a++) { let s = 0; for (let b = 0; b < KY; b++) s += B[a * KY + b] * q[b]; y[a] = s; } return y; }); trucGiao(); }
  const W = new Float64Array(D * KY);
  for (let i = 0; i < D; i++) for (let a = KY - 1; a >= 0; a--) { let s = Q[i][a]; for (let k = a + 1; k < KY; k++) s -= L[k * KY + a] * W[i * KY + k]; W[i * KY + a] = s / L[a * KY + a]; }
  return W;
}
/** Hồi quy logistic chọn 1 trong nhiều ứng viên, giải bằng Newton */
function hocTrongSo(ds) {
  const F = SO_YEU_TO, sd = Array(F).fill(0), tb = Array(F).fill(0);
  let dem = 0;
  for (const x of ds) for (const y of x.yt) { dem++; for (let k = 0; k < F; k++) { tb[k] += y[k]; sd[k] += y[k] ** 2; } }
  for (let k = 0; k < F; k++) sd[k] = Math.sqrt(sd[k] / dem - (tb[k] / dem) ** 2) || 1;
  const A = ds.map((x) => x.yt.map((y) => y.map((v, k) => v / sd[k]))), tw = ds.reduce((s, x) => s + x.w, 0);
  const tinh = (t, day) => {
    let L = 0; const g = Array(F).fill(0), H = Array.from({ length: F }, () => Array(F).fill(0));
    A.forEach((X, i) => {
      const s = X.map((y) => y.reduce((q, v, k) => q + v * t[k], 0)), m = Math.max(...s), e = s.map((v) => Math.exp(v - m)), z = e.reduce((a, b) => a + b), w = ds[i].w / tw;
      L -= w * Math.log(e[ds[i].dung] / z);
      if (!day) return;
      const E = Array(F).fill(0); X.forEach((y, j) => { const p = e[j] / z; for (let k = 0; k < F; k++) E[k] += p * y[k]; });
      for (let k = 0; k < F; k++) g[k] += w * (E[k] - X[ds[i].dung][k]);
      X.forEach((y, j) => { const p = w * e[j] / z; for (let a = 0; a < F; a++) { const v = p * (y[a] - E[a]); for (let b = 0; b < F; b++) H[a][b] += v * (y[b] - E[b]); } });
    });
    for (let k = 0; k < F; k++) { L += 5e-5 * t[k] ** 2; g[k] += 1e-4 * t[k]; H[k][k] += 1.01e-4; }
    return { L, g, H };
  };
  let t = Array(F).fill(0), h = tinh(t, true);
  for (let v = 0; v < 25; v++) {
    const b = giai(h.H, h.g); let k = 1, moi;
    for (;; k /= 2) { moi = t.map((x, i) => x - k * b[i]); if (tinh(moi).L < h.L || k < 1e-3) break; }
    const cu = h.L; t = moi; h = tinh(t, true); if (cu - h.L < 1e-8) break;
  }
  return t.map((v, k) => v / sd[k]);
}

// --- Chạy song song ---
const LUONG = Math.max(1, Math.min(22, availableParallelism() - 2));
const chay = (viec, du = {}) => Promise.all(Array.from({ length: LUONG }, (_, w) => new Promise((ok, hong) => {
  let kq; const k = new Worker(new URL(import.meta.url), { workerData: { viec, w, ...du } });
  k.on('message', (m) => { kq = m; }); k.on('error', hong); k.on('exit', () => ok(kq));
})));
const dt = (net) => dacTrung(chuanHoa(muot(net)));

if (!isMainThread) {
  const { viec, w } = workerData, mau = docMau(), vt = new Map(mau.map((x, i) => [x.c, i]));
  const nguoi = docNguoiViet().filter((x) => vt.has(x.c));
  if (viec === 'nhieu') { // hiệp phương sai nhiễu tay viết, và trung bình từng chữ
    const S = [new Float64Array(KY * KY), new Float64Array(KY * KY)], { TB } = workerData, KB = ['méo', 'ẩu nặng', 'gộp mọi lỗi', 'dính nét'];
    const cong = (S, X) => { for (const x of X) for (let a = 0; a < KY; a++) { const v = x[a]; if (v) for (let b = a; b < KY; b++) S[a * KY + b] += v * x[b]; } };
    let n1 = 0; const n2 = [];
    for (let i = w; i < mau.length; i += LUONG) {
      const X = Array.from({ length: BIEN_THE }, (_, k) => { const r = ngauNhien(i * 977 + k); return dt(viet(thoiQuen(mau[i].net, r), KB[k % 4], r)); }), tb = TB.subarray(i * KY, (i + 1) * KY);
      for (const x of X) for (let a = 0; a < KY; a++) tb[a] += x[a] / BIEN_THE;
      for (const x of X) for (let a = 0; a < KY; a++) x[a] -= tb[a];
      cong(S[0], X); n1 += X.length;
    }
    parentPort.postMessage({ S, n1, n2 });
  } else if (viec === 'nguoi') { // người viết thật lệch khỏi trung bình của chữ đó thế nào (nửa để học)
    const { TB } = workerData, S = new Float64Array(KY * KY); let n = 0;
    nguoi.filter((x) => laHoc(x.c)).forEach((x, i) => { if (i % LUONG !== w) return; const tb = TB.subarray(vt.get(x.c) * KY); ['chuan', 'méo', 'ẩu nặng', 'dính nét'].forEach((k, j) => { const r = ngauNhien(i * 131 + j), y = dt(viet(j ? thoiQuen(x.net, r) : x.net, k, r)); for (let a = 0; a < KY; a++) y[a] -= tb[a]; for (let a = 0; a < KY; a++) for (let b = a; b < KY; b++) S[a * KY + b] += y[a] * y[b]; n++; }); });
    parentPort.postMessage({ S, n });
  } else if (viec === 'yeuTo') { // yếu tố xếp hạng của các ứng viên
    const { W, P0, P, pho, hay } = workerData, san = [], ra = [], KK = ['chuan', 'dính nét', 'gộp mọi lỗi', 'ẩu nặng', 'tách nét', 'méo'];
    nguoi.filter((x) => laHoc(x.c)).forEach((x, i) => { if (i % LUONG !== w) return; KK.forEach((k, j) => {
      const r = ngauNhien(i * 389 + j * 17 + 11); if (!hay[vt.get(x.c)] && r() < 0.5) return;
      const u = chuanHoa(muot(viet(thoiQuen(x.net, r), k, r))), nd = goiNet(u), t = dacTrung(u), z = new Float64Array(D); let l = 0;
      for (let a = 0; a < D; a++) { let s = -P0[a]; for (let q = 0; q < KY; q++) s += W[a * KY + q] * t[q]; z[a] = s; l += s * s; } l = Math.sqrt(l);
      const xet = []; mau.forEach((m, q) => { const c = m.net.length; if (c < nd.n - 2 - nd.n * 0.15 || c > nd.n * 1.7 + 2) return; let s = 0; for (let a = 0; a < D; a++) s += P[q * D + a] * z[a]; xet.push([s / l, q]); });
      const c = xet.sort((a, b) => b[0] - a[0]).slice(0, 100).map(([g, q]) => { const m = san[q] ??= goiNet(chuanHoa(mau[q].net)), kq = khopChu(nd, m); return { q, tam: g - 2 * kq.lech, yt: yeuTo(g, kq, nd.n, m.n, pho[q] / 25) }; }).sort((a, b) => b.tam - a.tam).slice(0, UNG_VIEN), dung = c.findIndex((y) => mau[y.q].c === x.c);
      if (dung >= 0) ra.push({ yt: c.map((y) => y.yt), dung, w: hay[vt.get(x.c)] ? 1 : 0.5 });
    }); });
    parentPort.postMessage(ra);
  } else { // chấm điểm trên nửa chưa từng dùng để học
    const nd = new NhanDien(new Uint8Array(gunzipSync(doc('public/data/net.bin')))), kq = {};
    nguoi.filter((x) => !laHoc(x.c)).forEach((x, i) => { if (i % LUONG !== w) return; for (const k of Object.keys(LOI)) { const r = ngauNhien(i * 53 + k.length), h = nd.nhan(viet(k === 'chuan' ? x.net : thoiQuen(x.net, r), k, r)).findIndex((y) => y.c === x.c), o = kq[k] ??= [0, 0, 0, 0]; o[0]++; if (h === 0) o[1]++; if (h >= 0 && h < 3) o[2]++; if (h >= 0) o[3]++; } });
    parentPort.postMessage(kq);
  }
} else {
  const bat = Date.now(), noi = (s) => console.log(`[${((Date.now() - bat) / 1000).toFixed(0)}s] ${s}`), mau = docMau(), N = mau.length;
  const chung = (k) => new Float32Array(new SharedArrayBuffer(k * 4));
  noi(`${N} chữ có nét chuẩn, ${LUONG} luồng`);

  // Độ thông dụng, và chữ nào chỉ có ở giản thể hoặc chỉ có ở phồn thể
  const f = new Map(), laG = new Set(), laP = new Set(), sangG = new Map();
  for (const l of doc('data/raw/jieba.txt').toString('utf8').split('\n')) { const [t, n] = l.split(' '); if (n) for (const c of t) f.set(c, (f.get(c) ?? 0) + +n); }
  for (const l of doc('data/raw/CVDICT.u8').toString('utf8').split('\n')) { const m = /^([^#\s]\S*) (\S+) \[/.exec(l); if (!m) continue; const p = [...m[1]], g = [...m[2]]; p.forEach((c, i) => { laP.add(c); laG.add(g[i]); if (c !== g[i] && !sangG.has(c)) sangG.set(c, g[i]); }); }
  const loai = Uint8Array.from(mau, ({ c }) => (laG.has(c) === laP.has(c) ? 0 : laG.has(c) ? 1 : 2));
  const pho = Uint8Array.from(mau, ({ c }, i) => Math.min(255, Math.round(25 * Math.log10(1 + ((loai[i] === 2 ? f.get(sangG.get(c)) : f.get(c)) ?? 0)))));
  const hay = new Uint8Array(N); [...f].sort((a, b) => b[1] - a[1]).slice(0, 2500).forEach(([c]) => { const i = mau.findIndex((x) => x.c === c); if (i >= 0) hay[i] = 1; });

  // 1. Phép chiếu
  const TB = chung(N * KY), a = await chay('nhieu', { TB }), b = await chay('nguoi', { TB }), S = new Float64Array(KY * KY);
  const gop = (ds) => { const s = new Float64Array(KY * KY); for (const x of ds) for (let i = 0; i < s.length; i++) s[i] += x[i]; let v = 0; for (let i = 0; i < KY; i++) v += s[i * KY + i]; return s.map((x) => x / v); };
  const s1 = gop(a.map((x) => x.S[0])), s2 = gop(b.map((x) => x.S));
  for (let i = 0; i < KY; i++) for (let j = i; j < KY; j++) S[i * KY + j] = S[j * KY + i] = 0.5 * s1[i * KY + j] + 0.5 * s2[i * KY + j] + (i === j ? 0.02 / KY : 0);
  noi('đã đo nhiễu tay viết');
  const giua = new Float64Array(KY), M = new Float64Array(N * KY);
  for (let i = 0; i < N; i++) for (let k = 0; k < KY; k++) giua[k] += TB[i * KY + k] / N;
  for (let i = 0; i < N; i++) for (let k = 0; k < KY; k++) M[i * KY + k] = TB[i * KY + k] - giua[k];
  const Wt = lda(S, M, N), co = new Float32Array(D), W8 = new Int8Array(D * KY), P8 = new Int8Array(N * D), P0 = new Float32Array(D), W = chung(D * KY), P = chung(N * D);
  for (let i = 0; i < D; i++) { let x = 0; for (let k = 0; k < KY; k++) x = Math.max(x, Math.abs(Wt[i * KY + k])); co[i] = x / 127; for (let k = 0; k < KY; k++) { W8[i * KY + k] = Math.round(Wt[i * KY + k] / co[i]); W[i * KY + k] = W8[i * KY + k] * co[i]; P0[i] += W[i * KY + k] * giua[k]; } }
  for (let i = 0; i < N; i++) { const p = new Float64Array(D); for (let a = 0; a < D; a++) { let s = -P0[a]; for (let k = 0; k < KY; k++) s += W[a * KY + k] * TB[i * KY + k]; p[a] = s; } const x = Math.max(...p.map(Math.abs)); for (let a = 0; a < D; a++) P8[i * D + a] = Math.round(p[a] / x * 127); const l = Math.hypot(...P8.subarray(i * D, (i + 1) * D)); for (let a = 0; a < D; a++) P[i * D + a] = P8[i * D + a] / l; }
  noi('đã học phép chiếu');

  // 2. Trọng số xếp hạng
  const ds = (await chay('yeuTo', { W, P0, P, pho, hay })).flat();
  noi(`${ds.length} mẫu để học xếp hạng`);
  const ts = hocTrongSo(ds);
  noi('trọng số: ' + ts.map((x) => x.toFixed(3)).join(' '));

  // 3. Ghi tệp (định dạng: xem NhanDien trong src/lib/net.ts)
  const net = []; for (const { c, net: s } of mau) { const m = c.codePointAt(0); net.push(m >> 16, (m >> 8) & 255, m & 255, s.length); for (const x of s) { net.push(x.length); for (const [u, v] of x) net.push(byte(u), byte(v)); } }
  const so = (x) => Buffer.from(Float32Array.from(x).buffer), dau = Buffer.alloc(8); dau.writeUInt32LE(N, 0); dau.writeUInt32LE(D, 4);
  writeFileSync(new URL('public/data/net.bin', goc), gzipSync(Buffer.concat([dau, so(ts), so(P0), so(co), Buffer.from(W8.buffer), Buffer.from(P8.buffer), pho, loai, Buffer.from(net)]), { level: 9 }));

  // 4. Chấm điểm
  const kq = await chay('cham'), bang = {};
  for (const k of Object.keys(LOI)) { const t = [0, 1, 2, 3].map((j) => kq.reduce((s, x) => s + (x[k]?.[j] ?? 0), 0)); bang[k] = { 'đúng ngay chữ đầu': (100 * t[1] / t[0]).toFixed(1) + '%', 'trong 3 chữ': (100 * t[2] / t[0]).toFixed(1) + '%', 'trong 12 chữ': (100 * t[3] / t[0]).toFixed(1) + '%', 'số mẫu': t[0] }; }
  noi('chấm trên nửa bộ mẫu không dùng để học:'); console.table(bang);
}
