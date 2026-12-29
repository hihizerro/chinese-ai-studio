const CU = ['oà', 'oá', 'oả', 'oã', 'oạ', 'oè', 'oé', 'oẻ', 'oẽ', 'oẹ', 'uỳ', 'uý', 'uỷ', 'uỹ', 'uỵ'];
const MOI = ['òa', 'óa', 'ỏa', 'õa', 'ọa', 'òe', 'óe', 'ỏe', 'õe', 'ọe', 'ùy', 'úy', 'ủy', 'ũy', 'ụy'];
const RE_CU = new RegExp(`(^|[^q])(${CU.join('|')})(?!\\p{L})`, 'gu');

/** Đưa hai kiểu bỏ dấu (hoà / hòa) về một để so khớp. */
export const chuanDau = (s: string) =>
  s.normalize('NFC').toLowerCase().replace(RE_CU, (_, t: string, v: string) => t + MOI[CU.indexOf(v)]);

export const boDau = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/** Chuẩn hóa truy vấn tiếng Việt: chữ thường, chỉ còn chữ cái, số và một dấu cách. */
export const chuanTruyVan = (s: string) =>
  chuanDau(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Biến danh sách nghĩa thành chuỗi so khớp dạng "| xin chào |( lịch sự |".
 * Phần trong ngoặc bắt đầu bằng "(" nên không được tính là khớp trọn nghĩa.
 */
export function khoaNghia(nghia: string[]): string {
  const doan: string[] = [];
  for (const g of nghia) {
    if (g.startsWith('LT:')) continue;
    const s = chuanDau(g)
      .replace(/^tên riêng: /, '')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\(([^)]*)\)/g, (_, t: string) => `|(${t.replace(/[;,|]/g, ' ')}|`);
    for (const d of s.split(/[|;,]/)) {
      const ngoac = d.startsWith('(');
      const sach = d.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (sach) doan.push(`${ngoac ? '(' : ''} ${sach} `);
      // "Tôi xin lỗi" cũng là một nghĩa trọn vẹn cho "xin lỗi"
      if (!ngoac && sach.startsWith('tôi ')) doan.push(` ${sach.slice(4)} `);
    }
  }
  return `|${doan.join('|')}|`;
}
