// Tải các bộ dữ liệu gốc về data/raw. Chạy lại khi muốn cập nhật.
import { writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const GH = 'https://raw.githubusercontent.com';
const TT = 'https://downloads.tatoeba.org/exports/per_language';
const NGUON = {
  'CVDICT.u8': `${GH}/ph0ngp/CVDICT/master/CVDICT.u8`,
  'hanviet.csv': `${GH}/ph0ngp/hanviet-pinyin-wordlist/master/hanviet.csv`,
  'jieba.txt': `${GH}/fxsjy/jieba/master/jieba/dict.txt`,
  'hsk.json': `${GH}/drkameleon/complete-hsk-vocabulary/main/complete.json`,
  'Unihan.zip': 'https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip',
  'cmn_sentences.tsv.bz2': `${TT}/cmn/cmn_sentences.tsv.bz2`,
  'vie_sentences.tsv.bz2': `${TT}/vie/vie_sentences.tsv.bz2`,
  'cmn-vie_links.tsv.bz2': `${TT}/cmn/cmn-vie_links.tsv.bz2`,
  'graphics.txt': `${GH}/skishore/makemeahanzi/master/graphics.txt`,
  'arphic.txt': `${GH}/skishore/makemeahanzi/master/APL/english/ARPHICPL.TXT`,
  // Chỉ dùng để huấn luyện nhận diện chữ viết tay (npm run hoc-nhan-dien)
  'tomoe.tar.bz2': 'https://downloads.sourceforge.net/project/zinnia/zinnia-tomoe/0.6.0-20080911/zinnia-tomoe-0.6.0-20080911.tar.bz2',
};

const thuMuc = new URL('../data/raw/', import.meta.url);
await mkdir(thuMuc, { recursive: true });
const ketQua = await Promise.allSettled(
  Object.entries(NGUON).map(async ([ten, url]) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!r.ok) throw new Error(`${ten}: HTTP ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer());
    await writeFile(new URL(ten, thuMuc), b);
    return [ten, { url, bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') }];
  }),
);
const loi = ketQua.filter((k) => k.status === 'rejected');
const tot = ketQua.filter((k) => k.status === 'fulfilled').map((k) => k.value);
await writeFile(
  new URL('phien-ban.json', thuMuc),
  JSON.stringify({ ngayTai: new Date().toISOString().slice(0, 10), tep: Object.fromEntries(tot) }, null, 2),
);
for (const [ten, t] of tot) console.log('OK ', ten, (t.bytes / 1e6).toFixed(2), 'MB');
for (const l of loi) console.error('LỖI', l.reason.message);
process.exitCode = loi.length ? 1 : 0;
