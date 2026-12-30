// Ghép các nguồn trong data/raw thành dữ liệu nén cho app (public/data).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import bzip from 'seek-bzip';

const goc = new URL('../', import.meta.url);
const doc = (p) => readFileSync(new URL(p, goc));
const chu = (p) => doc(p).toString('utf8').replace(/^\uFEFF/, '');
const dong = (s) => s.split(/\r?\n/).filter(Boolean);
const laHan = (c) => /\p{Script=Han}/u.test(c);
const them = (m, k, v) => (m.has(k) ? m.get(k).push(v) : m.set(k, [v]));

const DAU = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };
const sangSo = (s) => {
  let t = 5;
  const c = s.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g, (d) => ((t = DAU[d]), ''));
  return c.normalize('NFC').toLowerCase() + t;
};

// --- Unihan ---
const zip = unzipSync(new Uint8Array(doc('data/raw/Unihan.zip')));
const unihan = new Map();
let phienBanUnihan = '';
for (const [ten, b] of Object.entries(zip)) {
  if (!/Readings|IRGSources|RadicalStroke/.test(ten)) continue;
  const t = Buffer.from(b).toString('utf8');
  phienBanUnihan ||= t.match(/Unicode Version (\S+)/)?.[1] ?? '';
  for (const l of dong(t)) {
    if (l[0] === '#') continue;
    const [u, k, v] = l.split('\t');
    if (!/^(kRSUnicode|kTotalStrokes|kHanyuPinlu|kMandarin)$/.test(k ?? '')) continue;
    const c = String.fromCodePoint(parseInt(u.slice(2), 16));
    if (!unihan.has(c)) unihan.set(c, {});
    unihan.get(c)[k] = v;
  }
}
const tiLeDoc = (c, py) => {
  const u = unihan.get(c);
  if (u?.kHanyuPinlu) {
    const ds = u.kHanyuPinlu.split(' ').map((x) => x.match(/(.+)\((\d+)\)/)).map((m) => [sangSo(m[1]), +m[2]]);
    const tong = ds.reduce((a, x) => a + x[1], 0);
    return Math.max(ds.filter((x) => x[0] === py).reduce((a, x) => a + x[1], 0) / tong, 0.001);
  }
  if (u?.kMandarin) return sangSo(u.kMandarin.split(' ')[0]) === py ? 1 : 0.05;
  return 1;
};

// --- Hán Việt ---
const hv = new Map(); // chữ -> Map(pinyin | '*' -> [âm])
for (const l of dong(chu('data/raw/hanviet.csv')).slice(1)) {
  const c = [...l][0];
  const am = [...l.matchAll(/'([^']+)'/g)].map((m) => m[1].normalize('NFC').toLowerCase());
  const py = l.slice(l.lastIndexOf(',') + 1).trim().replace('u:', 'ü').toLowerCase();
  if (!hv.has(c)) hv.set(c, new Map());
  const m = hv.get(c);
  m.set(py, [...new Set([...(m.get(py) ?? []), ...am])]);
}
const hvTu = new Map(); // âm Hán Việt riêng cho cả từ
let soHieuChinh = 0;
for (const l of dong(chu('data/hieu-chinh.csv')).slice(1)) {
  const [c, py, am] = l.split(',');
  if ([...c].length > 1) hvTu.set(`${c}|${py}`, am);
  else {
    if (!hv.has(c)) hv.set(c, new Map());
    hv.get(c).set(py, am.split('|'));
  }
  soHieuChinh++;
}
/** Trả [danh sách âm, chắc chắn?]. "Chắc chắn" = nguồn có đúng cách đọc này. */
const traHV = (c, py) => {
  const m = hv.get(c);
  if (!m) return [[], false];
  if (m.has(py)) return [m.get(py), true];
  if (m.has('*')) return [m.get('*'), true];
  const goc = py?.replace(/\d/, '');
  for (const [k, v] of m) if (k.replace(/\d/, '') === goc) return [v, py?.endsWith('5')];
  return [[...m.values()][0], false];
};

// --- jieba, HSK ---
const jieba = new Map(dong(chu('data/raw/jieba.txt')).map((l) => l.split(' ')).map((p) => [p[0], [+p[1], p[2]]]));
const hsk = new Map(JSON.parse(chu('data/raw/hsk.json')).map((h) => [h.simplified, h]));
const GOP = { vn: 'v', an: 'a', ad: 'a', Mg: 'm', mq: 'q', qv: 'q', qt: 'q', cc: 'c', Rg: 'r', tg: 't' };
const NHAN = new Set('n v a d r m q p c u t f s i nr ns nt nz b z o e y'.split(' '));
const tuLoai = (w) => {
  const ds = hsk.get(w)?.pos ?? (jieba.has(w) ? [jieba.get(w)[1]] : []);
  return [...new Set(ds.map((x) => GOP[x] ?? x))].filter((x) => NHAN.has(x)).join(',');
};
const capHSK = (w) => (hsk.get(w)?.level ?? []).map((l) => l.replace('newest-', 'w').replace('new-', 'n').replace('old-', 'o')).join(',');

// --- CVDICT ---
const muc = new Map();
let soDong = 0, boQua = 0;
for (const l of dong(chu('data/raw/CVDICT.u8'))) {
  if (l[0] === '#') continue;
  soDong++;
  const m = l.match(/^(\S+) (\S+) \[(.*?)\] \/(.*)\/\s*$/);
  if (!m) { boQua++; continue; }
  const [, phon, gian, pyGoc, nghia] = m;
  const py = pyGoc.replace(/u:/g, 'ü').replace(/U:/g, 'Ü').trim();
  const khoa = `${phon}|${gian}|${py.toLowerCase()}`;
  const rieng = /^\p{Lu}/u.test(py) && [...phon].some(laHan);
  if (!muc.has(khoa)) muc.set(khoa, { phon, gian, py, rieng: true, ds: [] });
  const e = muc.get(khoa);
  if (!rieng) { e.rieng = false; e.py = py; }
  e.ds.push({ rieng, nghia: nghia.split('/').filter(Boolean) });
}
// Cách đọc mặc định cho từ nhiều cách đọc (chỉ chọn trong các mục từ điển đã có)
const macDinh = new Set(dong(chu('data/cach-doc.csv')).slice(1).map((l) => l.replace(',', '|')));
const daDung = new Set();
// Mục nào có mục khác cùng chữ giản thể và cách đọc làm bản chính thì tính là biến thể
const reBT = /^(Tên riêng: )?(biến thể|dạng (cũ|cổ))/i;
const chinh = new Set();
for (const e of muc.values()) if (!e.ds.some((d) => d.nghia.some((n) => reBT.test(n)))) chinh.add(`${e.gian}|${e.py.toLowerCase()}`);

// --- Từ bổ sung: data/bo-sung.csv (soạn riêng) và data/wikipedia.tsv (scripts/loc-wikipedia.mjs) ---
// Pinyin và dạng phồn thể còn trống thì suy từ các từ đã có trong CVDICT
const tuCo = new Map(); // mặt chữ (giản hoặc phồn) -> mục có cách đọc hợp lý nhất
const doiChu = { phon: new Map(), gian: new Map() }; // chữ giản -> chữ phồn hay gặp nhất, và ngược lại
for (const e of muc.values()) {
  const kP = [...e.phon], kG = [...e.gian], bt = e.rieng || reBT.test(e.ds[0].nghia[0]);
  if (kP.length === kG.length) kP.forEach((p, i) => { for (const [m, a, b] of [[doiChu.phon, kG[i], p], [doiChu.gian, p, kG[i]]]) { if (!m.has(a)) m.set(a, new Map()); m.get(a).set(b, (m.get(a).get(b) ?? 0) + 1); } });
  if (e.py.split(' ').length !== kP.length) continue;
  const diem = (bt ? -10 : 0) + (kP.length === 1 ? tiLeDoc(e.gian, e.py.toLowerCase()) : macDinh.has(`${e.gian}|${e.py.toLowerCase()}`) ? 2 : e.py.endsWith('5') ? 1 : 0);
  for (const c of new Set([e.phon, e.gian])) if (!(tuCo.get(c)?.diem >= diem)) tuCo.set(c, { phon: e.phon, gian: e.gian, py: e.py.toLowerCase(), diem });
}
// Giữ nguyên chữ nếu bản thân nó cũng hay dùng ở dạng kia (里, 松, 谷), không thì lấy chữ gặp nhiều nhất (后 -> 後, 几 -> 幾)
const hayGap = (m, c) => {
  const x = m.get(c), ds = x ? [...x].sort((a, b) => b[1] - a[1]) : [];
  return !x || (x.get(c) ?? 0) >= 0.2 * ds.reduce((t, a) => t + a[1], 0) ? c : ds[0][0];
};
// Chữ đứng lẻ trong tên phiên âm không đọc như hư từ; vài họ có âm riêng
const LE = { 地: 'di4', 佛: 'fo2', 什: 'shi2', 塞: 'sai4', 伽: 'jia1', 伯: 'bo2', 柏: 'bo2', 泊: 'bo2', 得: 'de2', 了: 'liao3', 都: 'du1', 吗: 'ma3', 嗎: 'ma3', 行: 'xing2' };
const HO = { 朴: 'piao2', 曾: 'zeng1', 任: 'ren2', 单: 'shan4', 單: 'shan4', 查: 'zha1', 解: 'xie4', 仇: 'qiu2', 区: 'ou1', 區: 'ou1' };
const suy = (tu, laTen) => {
  const k = [...tu], coPhon = k.some((c) => hayGap(doiChu.gian, c) !== c), r = { phon: '', gian: '', py: [] };
  for (let i = 0; i < k.length;) {
    let j = Math.min(k.length, i + 8);
    while (j > i + 1 && !(tuCo.get(k.slice(i, j).join(''))?.diem > -5)) j--;
    const doan = k.slice(i, j).join(''), e = tuCo.get(doan);
    if (j > i + 1) { r.phon += coPhon ? doan : e.phon; r.gian += e.gian; r.py.push(e.py); } else {
      const py = doan === '·' ? '·' : (laTen && ((i === 0 && k.length <= 4 && HO[doan]) || LE[doan])) || e?.py;
      if (!py) return null;
      r.phon += coPhon ? doan : hayGap(doiChu.phon, doan); r.gian += hayGap(doiChu.gian, doan); r.py.push(py);
    }
    i = j;
  }
  return { ...r, py: r.py.join(' ') };
};
const matChu = new Set([...muc.values()].flatMap((e) => [e.phon, e.gian]));
const themMuc = (e, nghia, wiki, rieng) => {
  const khoa = `${e.phon}|${e.gian}|${e.py.toLowerCase()}`, cu = muc.get(khoa);
  // CVDICT chỉ có nghĩa tên riêng (山上 = họ Yamagami) thì thêm nghĩa thường
  if (cu?.rieng && !wiki) { cu.rieng = false; cu.py = e.py; cu.ds.push({ rieng: false, nghia }); return 1; }
  if (matChu.has(e.phon) || matChu.has(e.gian)) return 0;
  matChu.add(e.phon).add(e.gian);
  muc.set(khoa, { ...e, rieng, wiki, ds: [{ rieng, nghia }] });
  return 1;
};
let soBoSung = 0, soWiki = 0;
for (const l of dong(chu('data/bo-sung.csv')).slice(1)) {
  const m = l.match(/^([^,]+),([^,]*),([^,]*),(.+)$/);
  if (!m) throw new Error(`data/bo-sung.csv: dòng sai định dạng: ${l}`);
  const s = suy(m[1], false);
  const e = { gian: m[1], phon: m[2] || s?.phon, py: m[3] || s?.py };
  if (!e.phon || e.py?.split(' ').length !== [...m[1]].length) throw new Error(`data/bo-sung.csv: thiếu hoặc sai Pinyin: ${l}`);
  if (!themMuc(e, m[4].split('/').map((n) => n.trim()).filter(Boolean), false, false)) console.warn('bo-sung.csv: từ điển đã có', m[1]);
  else soBoSung++;
}
for (const l of dong(chu('data/wikipedia.tsv'))) {
  const [c, vi] = l.split('\t');
  const ten = vi.replace(/ \(.*$/, ''); // phần trong ngoặc chỉ là chú thích
  const rieng = /\s\p{Lu}/u.test(ten) || !ten.includes(' ');
  const s = suy(c, true);
  if (!s) continue;
  if (rieng) s.py = s.py[0].toUpperCase() + s.py.slice(1);
  soWiki += themMuc(s, [(rieng ? vi : vi[0].toLowerCase() + vi.slice(1)).replace(/\//g, ' ')], true, rieng);
}

const thongKe = { hvDu: 0, hvSuy: 0, hvThieu: 0, tanSuat: 0, tuLoai: 0, hsk: 0 };
const ra = [];
for (const e of muc.values()) {
  e.ds.sort((a, b) => a.rieng - b.rieng);
  const nghia = e.ds.flatMap((d) => (d.rieng && !e.rieng ? d.nghia.map((n) => 'Tên riêng: ' + n) : d.nghia));
  const kt = [...e.phon], am = e.py.toLowerCase().split(' ');
  let chac = true, thieu = false;
  const hanViet = hvTu.get(`${e.phon}|${e.py.toLowerCase()}`) ?? kt.map((c, i) => {
    if (!laHan(c)) return '';
    const [ds, ok] = traHV(c, kt.length === am.length ? am[i] : undefined);
    if (!ds.length) { thieu = true; return '?'; }
    if (!ok) chac = false;
    return ds[0];
  }).filter(Boolean).join(' ');
  let f = jieba.get(e.gian)?.[0] ?? 0;
  const bienThe = reBT.test(nghia[0]) || (nghia.some((n) => reBT.test(n)) && chinh.has(`${e.gian}|${e.py.toLowerCase()}`));
  if (kt.length === 1) f *= tiLeDoc(e.gian, am[0]);
  if (e.rieng) f *= kt.length === 1 ? 0.001 : 0.5;
  if (bienThe) f *= 0.001;
  const tl = tuLoai(e.gian), cap = capHSK(e.gian);
  if (thieu) thongKe.hvThieu++; else if (!chac) thongKe.hvSuy++; else thongKe.hvDu++;
  if (f) thongKe.tanSuat++; if (tl) thongKe.tuLoai++; if (cap) thongKe.hsk++;
  const kMD = `${e.gian}|${e.py.toLowerCase()}`, md = macDinh.has(kMD) && !e.rieng && !bienThe;
  if (md) daDung.add(kMD);
  const co = (e.rieng ? 'r' : '') + (bienThe ? 'b' : '') + (chac || thieu ? '' : 's') + (md ? 'd' : '') + (e.wiki ? 'w' : '');
  ra.push([e.phon, e.gian === e.phon ? '' : e.gian, e.py, hanViet, Math.round(f * 100) / 100, tl, cap, co, nghia.join('/').replace(/\t/g, ' ')].join('\t'));
}

for (const k of macDinh) if (!daDung.has(k)) throw new Error(`data/cach-doc.csv: từ điển không có mục ${k}`);

// --- Chữ đơn: bộ thủ, số nét, âm Hán Việt theo cách đọc ---
const tapChu = new Set([...muc.values()].flatMap((e) => [...e.phon, ...e.gian]).filter(laHan));
const dsChu = [];
let coNet = 0;
for (const c of tapChu) {
  const u = unihan.get(c) ?? {};
  const so = parseInt(u.kRSUnicode ?? '', 10);
  const bo = so >= 1 && so <= 214 ? String.fromCodePoint(0x2f00 + so - 1).normalize('NFKC') : '';
  if (u.kTotalStrokes && bo) coNet++;
  const doc = [...(hv.get(c) ?? [])].map(([k, v]) => `${k}:${v.join(',')}`).join(';');
  dsChu.push([c, bo, bo ? so : '', (u.kTotalStrokes ?? '').split(' ')[0], doc].join('\t'));
}
// Bộ thủ tự nó cũng cần âm Hán Việt để hiển thị tên bộ
for (let i = 0; i < 214; i++) {
  const c = String.fromCodePoint(0x2f00 + i).normalize('NFKC');
  if (!tapChu.has(c)) dsChu.push([c, c, i + 1, (unihan.get(c)?.kTotalStrokes ?? '').split(' ')[0], [...(hv.get(c) ?? [])].map(([k, v]) => `${k}:${v.join(',')}`).join(';')].join('\t'));
}

// --- Câu ví dụ Tatoeba ---
const bz = (f) => dong(bzip.decode(doc(`data/raw/${f}.tsv.bz2`)).toString('utf8')).map((l) => l.split('\t'));
const cmn = new Map(bz('cmn_sentences').map((p) => [p[0], p[2]]));
const vie = new Map(bz('vie_sentences').map((p) => [p[0], p[2]]));
const cau = new Map();
for (const [a, b] of bz('cmn-vie_links')) if (cmn.has(a) && vie.has(b)) them(cau, a, [b, vie.get(b)]);
const viDu = [...cau].map(([a, v]) => [a, cmn.get(a), ...v.map((x) => x[1])].join('\t'));

// --- Ghi ra ---
mkdirSync(new URL('public/data/', goc), { recursive: true });
const ghi = (f, ds) => {
  const b = gzipSync(ds.join('\n'), { level: 9 });
  writeFileSync(new URL(`public/data/${f}`, goc), b);
  console.log(f, ds.length, 'dòng', (b.length / 1e6).toFixed(2), 'MB');
};
ghi('tu-dien.bin', ra);
ghi('chu.bin', dsChu);
ghi('vi-du.bin', viDu);
copyFileSync(new URL('data/raw/arphic.txt', goc), new URL('public/data/giay-phep-arphic.txt', goc));

const { ngayTai } = JSON.parse(chu('data/raw/phien-ban.json'));
const nguon = {
  ngayTai, thongKe: { mucTu: ra.length, chu: dsChu.length, viDu: viDu.length, hieuChinh: soHieuChinh, boSung: soBoSung, wikipedia: soWiki, ...thongKe },
  ds: [
    { ten: 'CVDICT', dung: 'Từ, Pinyin, nghĩa tiếng Việt', gp: 'CC BY-SA 4.0', url: 'https://github.com/ph0ngp/CVDICT', ghi: 'Tác giả Phong Phan, dịch từ CC-CEDICT (MDBG). Phần lớn do AI dịch. App này gộp mục trùng và đổi ký hiệu ü.' },
    { ten: 'Wikipedia tiếng Việt', dung: `Thêm ${soWiki.toLocaleString('vi-VN')} tên riêng và thuật ngữ`, gp: 'CC BY-SA 4.0', url: 'https://vi.wikipedia.org', ghi: 'Lấy từ cặp tên bài Trung–Việt. Pinyin và một số chữ phồn thể do máy suy ra.' },
    { ten: 'Bảng bổ sung của app', dung: `Thêm ${soBoSung.toLocaleString('vi-VN')} từ thông dụng và từ mới`, gp: 'CC BY-SA 4.0', url: 'https://github.com/hihizerro/chinese-ai-studio/blob/main/data/bo-sung.csv', ghi: 'Nghĩa do AI soạn, chưa được người bản ngữ xác minh.' },
    { ten: 'hanviet-pinyin-wordlist', dung: 'Âm Hán Việt theo cách đọc', gp: 'MIT', url: 'https://github.com/ph0ngp/hanviet-pinyin-wordlist', ghi: `Tác giả Phong Phan. App áp thêm ${soHieuChinh} dòng hiệu chỉnh trong data/hieu-chinh.csv.` },
    { ten: 'jieba', dung: 'Tần suất, tách từ, từ loại dự phòng', gp: 'MIT', url: 'https://github.com/fxsjy/jieba', ghi: 'Tác giả Sun Junyi.' },
    { ten: 'complete-hsk-vocabulary', dung: 'Cấp HSK, từ loại', gp: 'MIT', url: 'https://github.com/drkameleon/complete-hsk-vocabulary', ghi: 'Danh sách do cộng đồng tổng hợp, không phải bản chính thức.' },
    { ten: `Unihan ${phienBanUnihan}`, dung: 'Bộ thủ, số nét, tần suất cách đọc', gp: 'Giấy phép Unicode', url: 'https://www.unicode.org/reports/tr38/', ghi: '© Unicode, Inc.' },
    { ten: 'Tatoeba', dung: 'Câu ví dụ Trung–Việt', gp: 'CC BY 2.0', url: 'https://tatoeba.org', ghi: 'Mỗi câu có liên kết về trang gốc ghi tên người đóng góp.' },
    { ten: 'Make Me a Hanzi', dung: 'Bút thuận và nét chuẩn để nhận diện chữ viết tay', gp: 'Arphic Public License (toàn văn ở public/data/giay-phep-arphic.txt)', url: 'https://github.com/skishore/makemeahanzi', ghi: 'Tác giả Shaunak Kishore, nét lấy từ phông chữ của Arphic Technology. App rút gọn số điểm trên mỗi nét.' },
    { ten: 'Tomoe', dung: 'Mẫu chữ người viết để huấn luyện bộ nhận diện', gp: 'GNU LGPL 2.1', url: 'https://sourceforge.net/projects/zinnia/', ghi: 'Chỉ dùng lúc huấn luyện. App không chứa bộ mẫu này.' },
  ],
};
writeFileSync(new URL('public/data/nguon.json', goc), JSON.stringify(nguon, null, 1));
writeFileSync(new URL('NOTICE.md', goc), `# Nguồn dữ liệu và giấy phép\n\nTệp này do \`npm run ghep-tu-dien\` tạo. Ngày tải dữ liệu: ${ngayTai}.\n\n` + nguon.ds.map((n) => `## ${n.ten}\n- Dùng cho: ${n.dung}\n- Giấy phép: ${n.gp}\n- Nguồn: ${n.url}\n- ${n.ghi}\n`).join('\n'));
console.log({ soDong, boQua, ...nguon.thongKe, coNet });
if (process.argv.includes('--soat')) {
  const don = ra.map((l) => l.split('\t')).filter((p) => [...p[0]].length === 1).sort((a, b) => b[4] - a[4]).slice(0, 700);
  console.log(don.map((p) => `${p[0]} ${p[2]} ${p[3]}${p[7].includes('s') ? '~' : ''}`).join(' · '));
}
