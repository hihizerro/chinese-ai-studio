// Lọc cặp tên bài Trung–Việt của Wikipedia thành data/wikipedia.tsv (chữ Hán, tên tiếng Việt).
// Đọc thẳng từ dumps.wikimedia.org (khoảng 350 MB, không lưu lại), hoặc từ thư mục đã tải sẵn:
//   node scripts/loc-wikipedia.mjs [thư mục chứa page.sql.gz và langlinks.sql.gz]
// Cần data/raw (chạy npm run tai-du-lieu trước).
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';

const goc = new URL('../', import.meta.url);
const doc = (p) => readFileSync(new URL(p, goc), 'utf8');
const dong = async (ten) => {
  const tho = process.argv[2] ? createReadStream(`${process.argv[2]}/${ten}.sql.gz`)
    : Readable.fromWeb((await fetch(`https://dumps.wikimedia.org/viwiki/latest/viwiki-latest-${ten}.sql.gz`)).body);
  return createInterface({ input: tho.pipe(createGunzip()), crlfDelay: Infinity });
};
const bo = (s) => s.replace(/\\(.)/g, '$1').replace(/_/g, ' ');

// mã bài -> [tên tiếng Việt, độ dài bài]
const bai = new Map();
const lienKet = [];
await Promise.all([
  (async () => {
    const re = /^\((\d+),0,'((?:[^'\\]|\\.)*)',0,\d,[\d.]+,'\d+',(?:'\d+'|NULL),\d+,(\d+),/;
    for await (const l of await dong('page')) { const m = re.exec(l); if (m) bai.set(m[1], [bo(m[2]), +m[3]]); }
  })(),
  (async () => {
    const re = /^\((\d+),'zh','((?:[^'\\]|\\.)*)'\)/;
    for await (const l of await dong('langlinks')) { const m = re.exec(l); if (m) lienKet.push([m[1], bo(m[2])]); }
  })(),
]);

const co = new Set();
for (const l of doc('data/raw/CVDICT.u8').split('\n')) { const m = /^([^#\s]\S*) (\S+) \[/.exec(l); if (m) { co.add(m[1]); co.add(m[2]); } }
const jieba = new Map(doc('data/raw/jieba.txt').split('\n').map((l) => l.split(' ')).map((p) => [p[0], +p[1]]));

const RE_HAN = /^\p{Script=Han}[\p{Script=Han}·]*\p{Script=Han}$/u;
// Danh sách, tàu chiến, đội bóng, giải đấu, bậc phân loại sinh vật: nhiều vô kể mà ít ai tra
const RE_BO = /列表$|年表$|各[国國]|[舰艦艇]$|[属屬科目纲綱門门]$|[亚亞][种種]$|[选選][区區]$|[镇鎮][区區]$|[车車]站$|[机機][场場]$|小行星|星[团團]$/;
const RE_THE_THAO = /[队隊]$|俱[乐樂]部$|足球[会會]$|[赛賽]$|[杯盃]$/;
const RE_LOAI = /^[A-Z][a-z]+ [a-z]{3,}( [a-z]+)?$/; // tên khoa học kiểu Latin
const giu = (c, vi, dai) => {
  const f = jieba.get(c) ?? 0, n = [...c].length;
  if (!RE_HAN.test(c) || n > 12 || co.has(c) || /^Danh sách|, |^\d+$/.test(vi) || RE_LOAI.test(vi)) return false;
  if (RE_BO.test(c) && !f) return false;
  if (c.includes('·')) return dai >= 40_000; // tên người nước ngoài: chỉ lấy người có bài dài
  if (RE_THE_THAO.test(c)) return dai >= 40_000;
  const laTinh = !/[^\x00-\x7f]/.test(vi); // tên không có dấu tiếng Việt: thường là địa danh, tác phẩm nước ngoài
  return dai >= (f >= 3 ? (laTinh ? 6000 : 1500) : laTinh ? 25_000 : 7000);
};
const ra = new Map();
for (const [ma, c] of lienKet) {
  const b = bai.get(ma);
  if (b && giu(c, b[0], b[1]) && (ra.get(c)?.[1] ?? 0) < b[1]) ra.set(c, b);
}
const ds = [...ra].map(([c, [vi]]) => `${c}\t${vi.replace(/\t/g, ' ')}`).sort();
writeFileSync(new URL('data/wikipedia.tsv', goc), ds.join('\n') + '\n');
console.log(`${bai.size} bài, ${lienKet.length} liên kết, giữ ${ds.length} mục`);
