const BANG: Record<string, string> = {
  a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ',
  A: 'ĀÁǍÀ', E: 'ĒÉĚÈ', I: 'ĪÍǏÌ', O: 'ŌÓǑÒ', U: 'ŪÚǓÙ', Ü: 'ǕǗǙǛ',
};

/** "ni3" -> "nǐ". Âm tiết không có số thanh được giữ nguyên. */
export function amTietCoDau(s: string): string {
  const m = s.match(/^(.*?)([1-5])$/);
  if (!m) return s;
  const [, am, so] = m;
  const t = Number(so);
  if (t === 5) return am;
  const thuong = am.toLowerCase();
  let vt = thuong.search(/[ae]/);
  if (vt < 0) vt = thuong.indexOf('ou');
  if (vt < 0) vt = Math.max(...[...'iouü'].map((c) => thuong.lastIndexOf(c)));
  if (vt < 0) return am;
  return am.slice(0, vt) + (BANG[am[vt]]?.[t - 1] ?? am[vt]) + am.slice(vt + 1);
}

export interface AmTiet { chu: string; thanh: number }

/** Tách chuỗi pinyin dạng số thành các âm tiết để hiển thị (thanh 0 = không phải âm tiết). */
export function tachAmTiet(py: string): AmTiet[] {
  return py.split(' ').filter(Boolean).map((s) => ({
    chu: amTietCoDau(s),
    thanh: /[1-5]$/.test(s) ? Number(s.at(-1)) : 0,
  }));
}

export const hienPinyin = (py: string) => tachAmTiet(py).map((a) => a.chu).join(' ');

/** Đưa "nǐ hǎo" hoặc "ni3 hao3" về dạng số "ni3 hao3". Trả null nếu có phần không phải Pinyin. */
export function pinyinSo(s: string): string | null {
  const am = s.normalize('NFC').replace(/([0-5])(?=\p{L})/gu, '$1 ').replace(/[’'\-·]/g, ' ').split(/\s+/).filter(Boolean).map((x) => {
    let t = 0;
    const c = x.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g, (d) => { t = DAU[d]; return ''; })
      .normalize('NFC').replace(/u:|v/g, 'ü').replace(/U:|V/g, 'Ü');
    const m = c.match(/^([a-zü]+)([0-5]?)$/i);
    return m && m[1] + (Number(m[2]) || t || 5);
  });
  return am.length && am.every(Boolean) ? am.join(' ') : null;
}

export interface TruyVanPinyin {
  /** Chỉ gồm a-z, ü viết là v. */
  chu: string;
  /** vị trí chữ cái -> thanh 1..5 */
  dau: Map<number, number>;
  /** vị trí bắt buộc là đầu âm tiết (người dùng gõ dấu cách, dấu nháy hoặc số thanh) */
  ranh: Set<number>;
}

const DAU: Record<string, number> = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };

/** Trả null nếu chuỗi không thể là pinyin (ví dụ có dấu riêng của tiếng Việt). */
export function phanTichPinyin(q: string): TruyVanPinyin | null {
  let chu = '';
  const dau = new Map<number, number>();
  const ranh = new Set<number>();
  for (const c of q.toLowerCase().normalize('NFD')) {
    if (c >= 'a' && c <= 'z') chu += c;
    else if (DAU[c] && chu) dau.set(chu.length - 1, DAU[c]);
    else if ((c === '\u0308' || c === ':') && chu.endsWith('u')) chu = chu.slice(0, -1) + 'v';
    else if (c >= '0' && c <= '5' && chu) {
      dau.set(chu.length - 1, Number(c) || 5);
      ranh.add(chu.length);
    } else if (/[\s'’\-·,]/.test(c)) ranh.add(chu.length);
    else return null;
  }
  if (!chu) return null;
  ranh.delete(0);
  ranh.delete(chu.length);
  return { chu, dau, ranh };
}

/**
 * So truy vấn với pinyin dạng số của một mục từ (đã biết phần chữ cái khớp đầu).
 * Trả điểm phạt, hoặc -1 nếu sai thanh hay sai chỗ ngắt âm tiết.
 */
export function phatThanh(q: TruyVanPinyin, py: string): number {
  let p = 0;
  let phat = 0;
  for (const am of py.toLowerCase().split(' ')) {
    if (p >= q.chu.length) break;
    const dai = am.replace(/[^a-zü]/g, '').length;
    if (!dai) continue;
    const thanh = Number(am.at(-1)) || 0;
    for (let i = p; i < p + dai; i++) {
      if (i > p && q.ranh.has(i)) return -1;
      const t = q.dau.get(i);
      if (t === undefined || !thanh || t === thanh) continue;
      if (thanh !== 5) return -1;
      phat += 10; // từ điển ghi thanh nhẹ, người dùng gõ thanh gốc
    }
    p += dai;
  }
  return phat;
}

/** Ghi chú biến điệu cho một dãy âm tiết dạng số kèm chữ Hán tương ứng. */
export function bienDieu(chu: string[], py: string[]): string[] {
  const t = py.map((s) => Number(s.at(-1)) || 0);
  const ghi = new Set<string>();
  for (let i = 0; i + 1 < t.length; i++) {
    if (t[i] === 3 && t[i + 1] === 3) ghi.add(`${chu[i]}${chu[i + 1]}: hai thanh 3 liền nhau, chữ đầu đọc thành thanh 2 (${amTietCoDau(py[i].replace('3', '2'))} ${amTietCoDau(py[i + 1])}).`);
    if (chu[i] === '不' && t[i] === 4 && t[i + 1] === 4) ghi.add(`不${chu[i + 1]}: 不 đứng trước thanh 4 đọc là bú.`);
    if (chu[i] === '一' && t[i] === 1 && t[i + 1] === 4) ghi.add(`一${chu[i + 1]}: 一 đứng trước thanh 4 thường đọc là yí.`);
    if (chu[i] === '一' && t[i] === 1 && t[i + 1] >= 1 && t[i + 1] <= 3 && chu[i - 1] !== '第') ghi.add(`一${chu[i + 1]}: 一 đứng trước thanh ${t[i + 1]} thường đọc là yì (trừ khi là số thứ tự).`);
  }
  return [...ghi];
}
