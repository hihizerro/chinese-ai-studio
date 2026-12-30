import { phanTichPinyin, phatThanh } from './pinyin';
import { boDau, chuanTruyVan, khoaNghia } from './viet';
import type { CauViDu, ChiTiet, GoiY, KetQuaTra, LoaiNhom, Muc, Nhom, ThongTinChu, TuRieng, TuTrongCau } from './kieu';

const TONG_TAN_SUAT = 60_101_967; // tổng tần suất của jieba
const GIOI_HAN = 60;
const RE_HAN = /\p{Script=Han}/u;
export const laHan = (c: string) => RE_HAN.test(c);

const enum C { phon, gian, py, hv, f, loai, hsk, co, nghia }

export class TuDien {
  private d: string[][];
  private f: number[];
  private pyV: string[] = [];
  private pyU: string[] = [];
  private hvBo: string[] = [];
  private viBo: string[] = [];
  private mat = new Map<string, number[]>();
  private chu = new Map<string, string[]>();
  private amHV = new Map<string, [string, string][]>();
  private cau: string[][];
  private tuCau: Set<string>[] | null = null;
  private daiNhat = 1;
  private soGoc: number;
  /** Mục gốc bị thêm nghĩa riêng -> dòng ban đầu */
  private banDau = new Map<number, string[]>();
  private soThem = new Map<number, number>();
  private gioiHan = GIOI_HAN;
  private tiep: { khoa: string; chu: Map<string, number> } | null = null;

  constructor(tuDien: string, chu: string, viDu: string) {
    this.d = tuDien.split('\n').map((l) => l.split('\t'));
    this.f = this.d.map((p) => Number(p[C.f]));
    this.soGoc = this.d.length;
    this.d.forEach((_, i) => this.chiMuc(i));
    for (const l of chu.split('\n')) {
      const p = l.split('\t');
      this.chu.set(p[0], p);
      for (const { py, hv } of tachAm(p[4])) for (const a of hv) {
        const k = boDau(a);
        const ds = this.amHV.get(k);
        if (ds) ds.push([p[0], py]); else this.amHV.set(k, [[p[0], py]]);
      }
    }
    this.cau = viDu.split('\n').map((l) => l.split('\t'));
  }

  get soMuc() { return this.d.length; }

  private chiMuc(i: number) {
    const p = this.d[i];
    const v = p[C.py].toLowerCase().replace(/ü/g, 'v').replace(/[^a-z]/g, '');
    this.pyV[i] = v;
    this.pyU[i] = v.replace(/v/g, 'u');
    this.hvBo[i] = boDau(p[C.hv]);
    this.viBo[i] = boDau(khoaNghia(p[C.nghia].split('/')));
    for (const m of p[C.gian] ? [p[C.phon], p[C.gian]] : [p[C.phon]]) {
      const ds = this.mat.get(m);
      if (ds) ds.push(i); else this.mat.set(m, [i]);
      if (m.length > this.daiNhat) this.daiNhat = Math.min(m.length, 16);
    }
  }

  /** Nạp toàn bộ từ người dùng tự thêm (thay cho lần nạp trước). Từ đã có thì nghĩa của họ đứng đầu, chưa có thì thành mục mới. */
  datRieng(ds: TuRieng[]) {
    for (const [i, p] of this.banDau) { this.d[i] = p; this.viBo[i] = boDau(khoaNghia(p[C.nghia].split('/'))); }
    this.banDau.clear();
    this.soThem.clear();
    while (this.d.length > this.soGoc) {
      const p = this.d.pop()!;
      for (const m of p[C.gian] ? [p[C.phon], p[C.gian]] : [p[C.phon]]) { const v = this.mat.get(m)!; v.pop(); if (!v.length) this.mat.delete(m); }
      for (const x of [this.f, this.pyV, this.pyU, this.hvBo, this.viBo]) x.pop();
    }
    this.tuCau = null;
    this.tiep = null;
    for (const t of ds) {
      const nghia = t.nghia.join('/');
      let i = this.timKhoa(t.khoa);
      if (i >= 0) {
        const p = this.d[i];
        this.banDau.set(i, p);
        this.d[i] = p.with(C.nghia, `${nghia}/${p[C.nghia]}`);
        this.viBo[i] = boDau(khoaNghia(this.d[i][C.nghia].split('/')));
      } else {
        // Tần suất vừa đủ để được tách thành một từ trong câu, nhưng không lấn cách đọc có sẵn của cùng chữ
        const co = Math.max(0, ...(this.mat.get(t.gian) ?? []).map((j) => this.f[j]));
        const f = this.mat.has(t.gian) ? co / 2 : 3000;
        i = this.d.push([t.phon, t.gian === t.phon ? '' : t.gian, t.py, t.hv, String(f), '', '', '', nghia]) - 1;
        this.f.push(f);
        this.chiMuc(i);
      }
      this.soThem.set(i, t.nghia.length);
    }
  }

  coChu(c: string) { return this.mat.has(c) || this.chu.has(c); }

  /** Những chữ hay đi ngay sau phần `truoc` trong các từ của từ điển, kèm tần suất. Dùng để đoán chữ đang viết tay. */
  chuTiep(truoc: string): Map<string, number> {
    const t = [...(truoc.match(/\p{Script=Han}+$/u)?.[0] ?? '')].slice(-4), khoa = t.join('');
    if (this.tiep?.khoa === khoa) return this.tiep.chu;
    const chu = new Map<string, number>();
    for (let k = 1; k <= t.length; k++) {
      const p = t.slice(-k).join('');
      this.d.forEach((d, i) => {
        for (const m of d[C.gian] ? [d[C.phon], d[C.gian]] : [d[C.phon]]) {
          if (m.length <= p.length || !m.startsWith(p)) continue;
          const c = String.fromCodePoint(m.codePointAt(p.length)!);
          chu.set(c, (chu.get(c) ?? 0) + (this.f[i] + 1) * (k > 1 ? 30 : 1)); // khớp nhiều chữ thì chắc hơn
        }
      });
    }
    this.tiep = { khoa, chu };
    return chu;
  }

  /** Đoán Pinyin, Hán Việt, phồn thể cho một từ sắp thêm. */
  goiY(chu: string): GoiY {
    const ds = this.tachCau(chu.trim()).filter((t) => t.chu.trim());
    const lay = (f: (m: Muc) => string, thay: (c: string) => string) => ds.map((t) => (t.muc[0] ? f(t.muc[0]) : thay(t.chu)));
    return {
      gian: lay((m) => m.gian, (c) => c).join(''), phon: lay((m) => m.phon, (c) => c).join(''),
      py: lay((m) => m.py.toLowerCase(), (c) => (laHan(c) ? '?' : c)).join(' '),
      hv: lay((m) => m.hv, () => '').filter((h) => /[^?\s]/.test(h)).join(' '),
      daCo: (this.mat.get(chu.trim()) ?? []).map((i) => this.muc(i)),
    };
  }

  muc(i: number): Muc {
    const p = this.d[i];
    return {
      khoa: `${p[C.phon]}|${p[C.py].toLowerCase()}`,
      phon: p[C.phon], gian: p[C.gian] || p[C.phon], py: p[C.py], hv: p[C.hv],
      hvSuy: p[C.co].includes('s'), rieng: p[C.co].includes('r'), bienThe: p[C.co].includes('b'),
      wiki: p[C.co].includes('w'), them: this.soThem.get(i) ?? 0,
      tanSuat: this.f[i], loai: p[C.loai] ? p[C.loai].split(',') : [], hsk: p[C.hsk] ? p[C.hsk].split(',') : [],
      nghia: p[C.nghia].split('/'),
    };
  }

  /** Điểm cộng theo độ phổ biến, dùng chung cho mọi kiểu tra. */
  private phoBien(i: number) {
    const co = this.d[i][C.co];
    return Math.log10(1 + this.f[i]) * 6 - (co.includes('b') ? 40 : 0) - (co.includes('r') ? 8 : 0) - (co.includes('w') ? 6 : 0);
  }

  /** Người học tra theo nghĩa thường cần từ cơ bản: cộng điểm cho cấp HSK 1-5 (đề cương 2026). */
  private coBan(i: number) {
    const cap = Number(this.d[i][C.hsk].match(/w(\d)/)?.[1] ?? 9);
    return Math.max(0, 6 - cap) * 2.5;
  }

  private nhom(loai: LoaiNhom, diem: Map<number, number>): Nhom & { cao: number } {
    const ds = [...diem].sort((a, b) => b[1] - a[1]);
    return { loai, tong: ds.length, muc: ds.slice(0, this.gioiHan).map(([i]) => this.muc(i)), cao: ds[0]?.[1] ?? -Infinity };
  }

  tra(qGoc: string, gioiHan = GIOI_HAN): KetQuaTra {
    this.gioiHan = gioiHan;
    const q = qGoc.normalize('NFC').trim();
    if (!q) return { nhom: [], cau: null };
    if (laHan(q)) return this.traHan(q);
    const nhom = [this.nhom('pinyin', this.traPinyin(q)), this.nhom('han-viet', this.traHanViet(q)), this.nhom('nghia', this.traNghia(q))];
    return { nhom: nhom.filter((n) => n.tong).sort((a, b) => b.cao - a.cao).map(({ cao: _, ...n }) => n), cau: null };
  }

  private traHan(q: string): KetQuaTra {
    const w = [...q].filter((c) => laHan(c) || /[\p{L}\p{N}]/u.test(c)).join('');
    const dung = new Map(this.ungVien(this.mat.has(w) ? w : q).map((i, n) => [i, 1000 - n]));
    const ghep = new Map<number, number>();
    if ([...w].length <= 8) this.d.forEach((p, i) => {
      if (dung.has(i)) return;
      const a = p[C.gian] || p[C.phon];
      if (a.includes(w) || p[C.phon].includes(w)) ghep.set(i, (a.startsWith(w) || p[C.phon].startsWith(w) ? 8 : 0) + this.phoBien(i) - a.length);
    });
    const nhom = [this.nhom('chinh-xac', dung), this.nhom('ghep', ghep)].filter((n) => n.tong).map(({ cao: _, ...n }) => n);
    return { nhom, cau: dung.size || [...w].length < 2 ? null : this.tachCau(q) };
  }

  private traPinyin(q: string) {
    const kq = new Map<number, number>();
    const t = phanTichPinyin(q);
    if (!t) return kq;
    const chat = t.chu.includes('v');
    const u = t.chu.replace(/v/g, 'u');
    for (let i = 0; i < this.d.length; i++) {
      if (!this.pyU[i].startsWith(u)) continue;
      const dungU = this.pyV[i].startsWith(t.chu);
      if (chat && !dungU) continue;
      const phat = phatThanh(t, this.d[i][C.py]);
      if (phat < 0) continue;
      const du = this.pyU[i].length - u.length;
      kq.set(i, (du ? 45 - du : 100) - phat - (dungU ? 0 : 5) + this.phoBien(i));
    }
    return kq;
  }

  private traHanViet(q: string) {
    const kq = new Map<number, number>();
    const day = chuanTruyVan(q);
    const k = boDau(day);
    if (!k) return kq;
    const coDau = k !== day;
    const lech = new Map<number, number>();
    const cong = (i: number, diem: number, dung: boolean) => {
      const m = dung ? kq : lech;
      m.set(i, Math.max(m.get(i) ?? -Infinity, diem + this.phoBien(i) + (dung ? 6 : 0)));
    };
    for (let i = 0; i < this.d.length; i++) {
      const h = this.hvBo[i];
      if (!h.startsWith(k) || (h.length > k.length && h[k.length] !== ' ')) continue;
      const that = chuanTruyVan(this.d[i][C.hv]);
      const am = h.split(' ').length - k.split(' ').length;
      cong(i, h.length === k.length ? 95 : 45 - am * 4, that === day || that.startsWith(day + ' '));
    }
    // Chữ đơn: tìm cả các âm Hán Việt phụ, ví dụ 你 = nhĩ, nễ
    for (const [c, py] of this.amHV.get(k) ?? []) {
      const am = tachAm(this.chu.get(c)![4]).find((a) => a.py === py)!.hv;
      for (const i of this.mat.get(c) ?? []) {
        if (this.d[i][C.phon] !== c || (py !== '*' && this.d[i][C.py].toLowerCase() !== py)) continue;
        cong(i, 80, am.some((a) => chuanTruyVan(a) === day));
      }
    }
    // Có gõ dấu thì chỉ lấy kết quả đúng dấu; không có kết quả nào mới nới lỏng
    if (!coDau || !kq.size) for (const [i, d] of lech) if (!kq.has(i)) kq.set(i, d);
    return kq;
  }

  private traNghia(q: string) {
    const kq = new Map<number, number>();
    const day = chuanTruyVan(q);
    const k = boDau(day);
    if (!k) return kq;
    const coDau = k !== day;
    const lech = new Map<number, number>();
    const tron = `| ${k} |`, dau = `| ${k} `, giua = ` ${k} `;
    for (let i = 0; i < this.d.length; i++) {
      const v = this.viBo[i];
      if (!v.includes(giua)) continue;
      const that = khoaNghia(this.d[i][C.nghia].split('/'));
      const dung = that.includes(` ${day} `);
      const cham = (s: string, x: string, y: string, z: string) => {
        let p = s.indexOf(x), goc = 100;
        if (p < 0) { p = s.indexOf(y); goc = 55; }
        if (p < 0) { p = s.indexOf(z); goc = 32; }
        let thu = -1;
        for (let j = 0; j <= p; j++) if (s[j] === '|') thu++;
        const het = s.indexOf('|', p + 1);
        return goc - Math.min(Math.max(thu, 0), 6) * 5 - (goc < 100 ? Math.min((het - p) / 6, 12) : 0);
      };
      const diem = dung ? cham(that, `| ${day} |`, `| ${day} `, ` ${day} `) + 6 : cham(v, tron, dau, giua);
      (dung ? kq : lech).set(i, diem + this.phoBien(i) + this.coBan(i));
    }
    if (!coDau || !kq.size) for (const [i, d] of lech) kq.set(i, d);
    return kq;
  }

  // --- Tách từ ---

  private logP(w: string): number {
    const ds = this.mat.get(w);
    let f = 0;
    for (const i of ds ?? []) if (this.f[i] > f) f = this.f[i];
    if (f > 0) return Math.log(f / TONG_TAN_SUAT);
    const k = [...w];
    if (k.length === 1) return Math.log(0.01 / TONG_TAN_SUAT);
    return k.reduce((a, c) => a + this.logP(c), 0) + 0.1;
  }

  private tach(doan: string): string[] {
    const k = [...doan];
    const tot: [number, number][] = Array(k.length + 1);
    tot[k.length] = [0, 0];
    for (let i = k.length - 1; i >= 0; i--) {
      tot[i] = [this.logP(k[i]) + tot[i + 1][0], i + 1];
      for (let j = i + 2; j <= Math.min(k.length, i + this.daiNhat); j++) {
        const w = k.slice(i, j).join('');
        if (!this.mat.has(w)) continue;
        const p = this.logP(w) + tot[j][0];
        if (p > tot[i][0]) tot[i] = [p, j];
      }
    }
    const ra: string[] = [];
    for (let i = 0; i < k.length; i = tot[i][1]) ra.push(k.slice(i, tot[i][1]).join(''));
    return ra;
  }

  /** Xếp cách đọc hợp lý nhất của một từ lên đầu. */
  private ungVien(w: string): number[] {
    // Từ ghép: bảng cach-doc.csv quyết định trước, sau đó ưu tiên dạng thanh nhẹ (东西 = đồ vật)
    const nhe = (i: number) => (this.d[i][C.co].includes('d') ? 2 : this.d[i][C.py].endsWith('5') ? 1 : 0);
    const dai = [...w].length > 1;
    return [...(this.mat.get(w) ?? [])].sort((a, b) =>
      this.f[b] - this.f[a] || (dai ? nhe(b) - nhe(a) : 0) || this.phoBien(b) - this.phoBien(a));
  }

  tachCau(s: string): TuTrongCau[] {
    const ra: TuTrongCau[] = [];
    for (const doan of s.normalize('NFC').match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) ?? []) {
      if (!laHan(doan)) { ra.push({ chu: doan, laHan: false, muc: [], nhieuCachDoc: false }); continue; }
      for (const w of this.tach(doan)) {
        const ds = this.ungVien(w);
        const chinh = ds[0];
        const khac = ds.filter((i) => !/[rb]/.test(this.d[i][C.co]) && this.d[i][C.py] !== this.d[chinh][C.py]
          && ([...w].length > 1 || this.f[i] >= this.f[chinh] * 0.02));
        ra.push({ chu: w, laHan: true, muc: ds.map((i) => this.muc(i)), nhieuCachDoc: khac.length > 0 });
      }
    }
    return ra;
  }

  // --- Trang chi tiết ---

  timKhoa(khoa: string): number {
    const [phon, py] = khoa.split('|');
    return (this.mat.get(phon) ?? []).find((i) => this.d[i][C.phon] === phon && this.d[i][C.py].toLowerCase() === py) ?? -1;
  }

  chiTiet(khoa: string): ChiTiet | null {
    const i = this.timKhoa(khoa);
    if (i < 0) return null;
    const muc = this.muc(i);
    const kP = [...muc.phon], kG = [...muc.gian], am = muc.py.toLowerCase().split(' ');
    const deu = kP.length === am.length;
    const chu: ThongTinChu[] = kP.flatMap((p, j) => {
      if (!laHan(p)) return [];
      const g = kG[j] ?? p, tp = this.chu.get(p), tg = this.chu.get(g);
      const py = deu ? am[j] : '';
      const ung = this.ungVien(p).filter((x) => this.d[x][C.phon] === p);
      const hop = ung.find((x) => this.d[x][C.py].toLowerCase() === py)
        ?? ung.find((x) => this.d[x][C.py].toLowerCase().slice(0, -1) === py.slice(0, -1)) ?? ung[0];
      return [{
        chu: g, phon: p, py, bo: tg?.[1] ?? '', boPhon: tp?.[1] ?? '', net: tg?.[3] ?? '', netPhon: tp?.[3] ?? '',
        boHV: tachAm(this.chu.get(tg?.[1] ?? '')?.[4] ?? '')[0]?.hv[0] ?? '',
        am: tachAm(tp?.[4] ?? ''), muc: hop === undefined ? null : this.muc(hop),
      }];
    });
    const cachDocKhac = (this.mat.get(muc.gian) ?? []).filter((j) => j !== i)
      .sort((a, b) => this.phoBien(b) - this.phoBien(a)).map((j) => this.muc(j));
    const ghep = this.traHan(muc.gian).nhom.find((n) => n.loai === 'ghep');
    return { muc, cachDocKhac, chu, ghep: ghep?.muc.slice(0, 24) ?? [], tongGhep: ghep?.tong ?? 0, viDu: this.viDu(muc) };
  }

  private viDu(m: Muc): CauViDu[] {
    this.tuCau ??= this.cau.map((c) => new Set((c[1]?.match(/\p{Script=Han}+/gu) ?? []).flatMap((x) => this.tach(x))));
    const ra: CauViDu[] = [];
    this.tuCau.forEach((t, j) => {
      if (t.has(m.gian) || t.has(m.phon)) ra.push({ id: this.cau[j][0], trung: this.cau[j][1], viet: this.cau[j].slice(2) });
    });
    return ra.sort((a, b) => a.trung.length - b.trung.length).slice(0, 6);
  }
}

/** "hao3:hảo;hao4:hiếu" -> [{py, hv}] */
export function tachAm(s: string): { py: string; hv: string[] }[] {
  return s ? s.split(';').map((x) => { const [py, h] = x.split(':'); return { py, hv: h.split(',') }; }) : [];
}
