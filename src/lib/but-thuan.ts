import { chuanHoa, goiNet, khopChu, muot, SO_DIEM, soHaiNet, type Diem, type Net } from './net';

// --- Tên nét ---

const goc = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI;
const lechGoc = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Các đoạn chính của nét; chỗ cong nhẹ (dưới 40°) được gộp vào một đoạn. Góc: 0 là sang phải, 90 là xuống dưới. */
function cacDoan(s: Net): { x: number; y: number; l: number }[] {
  const q = muot([s], 1)[0], ra: { x: number; y: number; l: number }[] = [];
  for (let i = 1; i < q.length; i++) {
    const x = q[i][0] - q[i - 1][0], y = q[i][1] - q[i - 1][1], c = ra[ra.length - 1];
    if (c && lechGoc(goc(c.x, c.y), goc(x, y)) < 40) { c.x += x; c.y += y; c.l += Math.hypot(x, y); } else ra.push({ x, y, l: Math.hypot(x, y) });
  }
  return ra;
}

/** Tên gọi thông dụng của nét, suy từ hình dáng. */
export function tenNet(s: Net): string {
  let d = cacDoan(s);
  const tong = d.reduce((t, x) => t + x.l, 0), g = (i: number) => goc(d[i].x, d[i].y);
  // Đuôi ngắn quặt gắt: móc (ngược lên, sang trái) hoặc hất (từ nét sổ chéo lên phải)
  let duoi = '';
  for (let c = d.length - 1, l = 0; c > 0; c--) {
    l += d[c].l;
    if (l > Math.max(0.2, tong * 0.36)) break;
    const a = g(d.length - 1), t = g(c - 1);
    if (lechGoc(a, t) < 60 || d[c - 1].l < 0.1) continue;
    if (l < 0.065 || l > d[c - 1].l) break;
    if (Math.abs(t) < 30 && a > 80 && a < 150) { if (c === 1 && l < 0.17 && l < d[0].l * 0.55) duoi = ' móc'; } // 冖
    else if (a > -65 && a < -15 && t > 70 && t < 118) duoi = ' hất'; // 讠, 长
    else if (a < -40 || a > 140) duoi = ' móc';
    if (duoi) d = d.slice(0, c);
    break;
  }
  const chinh = d.filter((x) => x.l > Math.max(0.04, tong * 0.15));
  if (chinh.length) d = chinh;
  const h = d.map((_, i) => {
    const a = g(i), duoiN = d.length > 1 ? (i ? -25 : -40) : -15;
    return a > duoiN && a <= 28 ? 'n' : a > 28 && a <= 70 ? 'm' : a > 70 && a <= 118 ? 's' : a > 118 && a <= 180 ? 'p' : 'h';
  }).join('').replace(/(.)\1+/g, '$1').replace(/nm(?=[sp])/g, 'n'); // "nm" trước nét xuống chỉ là góc bo tròn
  if (h.length === 1) {
    const a = g(0), nghieng = Math.max(...cacDoan(s).map((x) => goc(x.x, x.y)));
    if (h === 'n') return duoi ? 'ngang' + duoi : a > 4 && nghieng > 8 && tong > 0.3 && s.length > 2 ? 'mác' : a > 15 && tong < 0.3 ? 'chấm' : 'ngang';
    if (h === 'm') return duoi ? 'xiên' + duoi : tong < 0.34 ? 'chấm' : 'mác';
    if (h === 's') return duoi ? 'sổ' + duoi : a > 97 ? (tong < 0.24 ? 'chấm' : a > 104 ? 'phẩy' : 'sổ') : tong < 0.1 ? 'chấm' : 'sổ';
    if (h === 'p') return duoi ? 'phẩy' + duoi : tong < 0.13 ? 'chấm' : 'phẩy';
    return 'hất';
  }
  if (h[0] === 'n') {
    // 阝: phẩy rồi uốn lại ngay giữa nét
    const q = cacDoan(s), r = muot([s], 1)[0].slice(1).map((p, i, m) => { const o = i ? m[i - 1] : s[0]; return { a: goc(p[0] - o[0], p[1] - o[1]), l: Math.hypot(p[0] - o[0], p[1] - o[1]) }; });
    if (duoi && q.length > 2 && r.some((x, i) => i && r[i - 1].a > 88 && r[i - 1].a < 150 && r[i - 1].l > tong * 0.12 && x.a > 25 && x.a < 72 && x.l > tong * 0.12)) return 'ngang phẩy cong móc';
    if (/^n[sp]*p$/.test(h)) return 'ngang phẩy' + (duoi && ' cong' + duoi);
    if (h === 'ns') return 'ngang gập' + duoi;
    if (/^n[sp]*[mn]+$/.test(h)) return 'ngang gập' + (duoi && ' cong' + duoi);
    return `ngang gập gập${duoi ? ' gập' + duoi : h.endsWith('p') ? ' phẩy' : ''}`;
  }
  if (/^m?[sp]m$/.test(h)) return duoi ? 'xiên' + duoi : 'phẩy chấm';
  if (/^m?sh$/.test(h)) return 'sổ hất';
  if (/^(m?sp|ms|mp)$/.test(h)) return duoi ? 'cong' + duoi : 'phẩy';
  if (/^m[nh]+$/.test(h)) return duoi ? 'cong' + duoi : 'mác';
  if (/^pn$|^p[mh]$/.test(h)) return 'phẩy gập' + duoi;
  if (/^s[mn]+$/.test(h)) return duoi ? 'sổ cong' + duoi : g(0) > 100 ? 'phẩy gập' : 'sổ gập';
  if (/^s[mn]+[sp]$/.test(h)) return 'sổ gập gập' + duoi;
  return 'gập' + duoi;
}

/** "từ trái sang phải", dùng để nhắc chiều viết */
export function chieuNet(s: Net): string {
  const a = s[0], b = s[s.length - 1], dx = b[0] - a[0], dy = b[1] - a[1];
  if (Math.abs(dx) > Math.abs(dy) * 1.2) return dx > 0 ? 'từ trái sang phải' : 'từ phải sang trái';
  return dy > 0 ? 'từ trên xuống dưới' : 'từ dưới lên trên';
}

// --- So cả chữ (viết xong rồi mới xét) ---

export type LoiBut =
  | { kieu: 'thu-tu'; /** nét chuẩn đáng lẽ phải viết */ net: number; /** nét chuẩn đã viết thay vào đó */ la: number }
  | { kieu: 'nguoc'; net: number }
  | { kieu: 'dinh'; net: number; den: number }
  | { kieu: 'tach'; net: number }
  | { kieu: 'so-net'; viet: number; chuan: number };

/**
 * Tìm lỗi bút thuận của một chữ đã viết xong. Trả null nếu nét viết khác chữ mẫu quá nên không xét được.
 * Chỉ báo khi chắc: hai nét gần giống nhau bị ghép lẫn thì coi như viết đúng.
 */
export function soBut(net: Net[], mau: Net[]): LoiBut[] | null {
  if (!net.length || net.length > 40) return null;
  const k = khopChu(goiNet(chuanHoa(muot(net))), goiNet(chuanHoa(mau)), true);
  if (k.lech > 0.17) return null;
  const loi: LoiBut[] = [];
  // Nhóm nét mẫu sau khi gộp: nhóm nhiều nét nghĩa là người viết không nhấc bút
  const nhom = mau.map((_, i) => [i]);
  if (!k.tach) for (const i of k.buocGop) nhom.splice(i, 2, [...nhom[i], ...nhom[i + 1]]);
  for (const g of nhom) if (g.length > 1) loi.push({ kieu: 'dinh', net: g[0], den: g[g.length - 1] });
  if (k.tach) {
    const vet = net.map((_, i) => [i]);
    for (const i of k.buocGop) vet.splice(i, 2, [...vet[i], ...vet[i + 1]]);
    vet.forEach((g, i) => { if (g.length > 1 && k.cap[i] >= 0) loi.push({ kieu: 'tach', net: k.cap[i] }); });
  }
  if (k.cap.some((j) => j < 0) || k.cap.length < nhom.length) { // còn nét không ghép được với nhau
    if (net.length === mau.length) return null;
    loi.push({ kieu: 'so-net', viet: net.length, chuan: mau.length });
  } else {
    if (k.lechThuTu > 0.01) {
      const i = k.cap.findIndex((j, i) => j !== i);
      if (i >= 0) loi.push({ kieu: 'thu-tu', net: nhom[i][0], la: nhom[k.cap[i]][0] });
    }
    for (const i of k.nguoc) loi.push({ kieu: 'nguoc', net: nhom[k.cap[i]][0] });
  }
  return loi;
}

const goi = (mau: Net[], i: number) => `nét ${i + 1} (${tenNet(mau[i])})`;
const hoa = (s: string) => s[0].toUpperCase() + s.slice(1);

export function loiThanhChu(l: LoiBut, mau: Net[]): string {
  switch (l.kieu) {
    case 'thu-tu': return `Sai thứ tự: ${goi(mau, l.net)} viết trước ${goi(mau, l.la)}.`;
    case 'nguoc': return `${hoa(goi(mau, l.net))} viết ngược chiều, phải kéo ${chieuNet(mau[l.net])}.`;
    case 'dinh': return l.den === l.net + 1 ? `Nhấc bút giữa nét ${l.net + 1} và nét ${l.den + 1}.` : `Nét ${l.net + 1} đến nét ${l.den + 1} phải nhấc bút tách ra.`;
    case 'tach': return `${hoa(goi(mau, l.net))} viết liền một nét, không nhấc bút.`;
    case 'so-net': return `Chữ này có ${l.chuan} nét, bạn viết ${l.viet} nét.`;
  }
}

// --- Tập viết: xét từng nét ngay khi vừa viết ---

export type KetQuaNet =
  | { dung: true }
  | { dung: false; vi: 'thu-tu'; /** nét chuẩn mà người học vừa viết */ la: number }
  | { dung: false; vi: 'nguoc' | 'dinh' | 'tach' | 'sai' };

const lech = (a: Net, b: Net) => { const x = goiNet([a]), y = goiNet([b]), k = soHaiNet(x.p, 0, y.p, 0); return { ...k, xuoiTong: k.tam + 1.2 * k.xuoi, nguocTong: k.tam + 1.2 * k.nguoc, la: x.l[0], lb: y.l[0] }; };

/** Phần đầu của nét, dài `l` */
function dauNet(s: Net, l: number): Net {
  const ra: Net = [s[0]];
  for (let i = 1; i < s.length; i++) {
    const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    if (d >= l) { const t = l / (d || 1); ra.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t]); break; }
    l -= d; ra.push(s[i]);
  }
  return ra;
}

/** Đưa nét vừa viết về khung mẫu: bù phần người học viết lệch hoặc viết to nhỏ khác mẫu, đo trên các nét đã đúng. */
function vaoKhung(daViet: Net[], mau: Net[]): (d: Diem) => Diem {
  if (!daViet.length) return (d) => d;
  const n = daViet.length * SO_DIEM, a = goiNet(daViet).p, b = goiNet(mau.slice(0, daViet.length)).p;
  let ax = 0, ay = 0, bx = 0, by = 0;
  for (let k = 0; k < a.length; k += 2) { ax += a[k] / n; ay += a[k + 1] / n; bx += b[k] / n; by += b[k + 1] / n; }
  let ab = 0, bb = 0;
  for (let k = 0; k < a.length; k += 2) { ab += (a[k] - ax) * (b[k] - bx) + (a[k + 1] - ay) * (b[k + 1] - by); bb += (b[k] - bx) ** 2 + (b[k + 1] - by) ** 2; }
  const r = n * 0.02, co = Math.min(1.4, Math.max(0.6, (ab + r) / (bb + r))), tin = daViet.length / (daViet.length + 0.3); // mới có ít nét thì chưa tin hẳn
  const tx = bx + (ax - bx) * tin, ty = by + (ay - by) * tin;
  return ([x, y]) => [bx + (x - tx) / co, by + (y - ty) / co];
}

/**
 * Nét `s` vừa viết có phải nét thứ `i` của chữ không? Tọa độ 0..1 theo ô chữ.
 * `daViet` là các nét đã đúng trước đó, để bù khi người học viết lệch sang một bên.
 */
export function xetNet(s: Net, mau: Net[], i: number, daViet: Net[] = []): KetQuaNet {
  const u = muot([s], 1)[0].map(vaoKhung(daViet, mau)), dung = lech(u, mau[i]);
  // Nét còn lại giống nhất
  let la = -1, tot = Infinity, giong = false;
  for (let j = i + 1; j < mau.length; j++) { const d = lech(u, mau[j]); if (d.xuoiTong < tot) { tot = d.xuoiTong; la = j; giong = d.xuoi < 0.07 + d.lb * 0.05 && d.la > d.lb * 0.5 - 0.03 && d.la < d.lb * 1.8 + 0.05; } }
  const nguong = daViet.length ? 0.27 : 0.33; // nét đầu chưa biết người học viết lệch bao nhiêu
  const vuaDai = dung.la > dung.lb * 0.45 - 0.05 && dung.la < dung.lb * 1.8 + 0.12;
  const dinh = i + 1 < mau.length ? lech(u, [...mau[i], ...mau[i + 1]]) : null;
  if (dinh && dinh.la > dinh.lb * 0.75 && dinh.xuoiTong < 0.17 && dinh.xuoiTong < tot && dinh.xuoi < dung.xuoi * 0.6) return { dung: false, vi: 'dinh' };
  if (dung.la < dung.lb * 0.78 && dung.lb > 0.3) {
    const d = lech(u, dauNet(mau[i], dung.la));
    if (d.xuoiTong < 0.14 && d.xuoi < dung.xuoi * 0.5 && d.xuoiTong < tot && dung.xuoi > 0.05) return { dung: false, vi: 'tach' };
  }
  if (dung.xuoiTong < nguong && vuaDai && dung.xuoi < 0.13 && dung.xuoiTong <= tot + 0.05 && !(dung.nguoc < dung.xuoi * 0.5 && dung.la > 0.1)) return { dung: true };
  if (dung.nguocTong < nguong && vuaDai && dung.nguoc < dung.xuoi * 0.6 && dung.nguocTong < tot + 0.05) return { dung: false, vi: 'nguoc' };
  if (giong && tot < 0.2 && tot < dung.xuoiTong - 0.05) return { dung: false, vi: 'thu-tu', la };
  return { dung: false, vi: 'sai' };
}

export function ketQuaThanhChu(k: KetQuaNet, mau: Net[], i: number): string {
  if (k.dung) return '';
  const ten = tenNet(mau[i]), can = `Nét ${i + 1} là nét ${ten}, viết ${chieuNet(mau[i])}.`;
  switch (k.vi) {
    case 'thu-tu': return `Sai thứ tự: đó là ${goi(mau, k.la)}. ${can}`;
    case 'nguoc': return `Ngược chiều. ${can}`;
    case 'dinh': return `Bạn viết dính hai nét. Nhấc bút sau nét ${i + 1} (${ten}).`;
    case 'tach': return `Chưa hết nét. Nét ${i + 1} (${ten}) viết liền, không nhấc bút.`;
    case 'sai': return `Chưa đúng. ${can}`;
  }
}
