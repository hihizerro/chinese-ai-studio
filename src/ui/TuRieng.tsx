import { useEffect, useRef, useState } from 'react';
import { chiTiet, dongBoRieng, goiY } from '../lib/khach';
import { khiDoi, layRieng, luuRieng, moiRieng, xoaRieng } from '../lib/kho';
import type { GoiY, TuRieng } from '../lib/kieu';
import { hienPinyin, pinyinSo } from '../lib/pinyin';
import { duong, Hinh, Nut, Pinyin, thayDuong, useApp } from './chung';

const TRONG = { chu: '', py: '', phon: '', hv: '', nghia: '' };
type O = typeof TRONG;
const RE_HAN = /\p{Script=Han}/u;

/** Thêm từ chưa có, hoặc thêm nghĩa cho từ đã có (`k` là khóa của mục từ). */
export function TrangTuRieng({ q, k }: { q: string; k: string }) {
  const { cd, bao } = useApp();
  const [ds, datDS] = useState<TuRieng[]>([]);
  const [o, datO] = useState<O>({ ...TRONG, chu: q });
  const [cu, datCu] = useState<TuRieng>();
  const [gy, datGY] = useState<GoiY | null>(null);
  const [loi, datLoi] = useState('');
  const tay = useRef(new Set<keyof O>()); // ô người dùng đã tự sửa thì không điền đè
  const oChu = useRef<HTMLInputElement>(null);

  useEffect(() => { const d = () => void moiRieng().then(datDS); d(); return khiDoi(d); }, []);
  useEffect(() => {
    let con = true;
    datLoi(''); datCu(undefined); tay.current.clear(); datO({ ...TRONG, chu: q });
    if (k) void (async () => {
      const t = await layRieng(k), m = t ?? (await chiTiet(k))?.muc;
      if (!con || !m) return;
      tay.current = new Set(['py', 'phon', 'hv']);
      datCu(t);
      datO({ chu: m.gian, phon: m.phon, py: hienPinyin(m.py), hv: m.hv, nghia: t ? t.nghia.join('\n') : '' });
    })().catch((e: Error) => bao(e.message));
    return () => { con = false; };
  }, [q, k, bao]);
  useEffect(() => {
    if (!RE_HAN.test(o.chu)) { datGY(null); return; }
    let con = true;
    const t = setTimeout(() => void goiY(o.chu.slice(0, 30)).then((r) => {
      if (!con) return;
      datGY(r);
      datO((x) => ({ ...x, ...(!tay.current.has('py') && { py: hienPinyin(r.py) }), ...(!tay.current.has('phon') && { phon: r.phon }), ...(!tay.current.has('hv') && { hv: r.hv }) }));
    }, (e: Error) => bao(e.message)), 120);
    return () => { con = false; clearTimeout(t); };
  }, [o.chu, bao]);

  const sua = (ten: keyof O) => (e: { target: { value: string } }) => {
    if (ten !== 'chu') { if (e.target.value) tay.current.add(ten); else tay.current.delete(ten); }
    datLoi(''); datO({ ...o, [ten]: e.target.value });
  };
  const luu = async () => {
    const chu = o.chu.replace(/\s+/g, ''), phon = o.phon.replace(/\s+/g, '') || chu, py = pinyinSo(o.py);
    const nghia = o.nghia.split(/[\n;/]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const kyTu = [...chu], toanHan = kyTu.every((c) => RE_HAN.test(c));
    if (!RE_HAN.test(chu) || kyTu.length > 30) return datLoi('Hãy nhập chữ Hán, tối đa 30 chữ.');
    if (!py) return datLoi('Pinyin chưa đúng. Viết cách từng âm tiết, ví dụ “nǐ hǎo” hoặc “ni3 hao3”.');
    if (toanHan && py.split(' ').length !== kyTu.length) return datLoi(`Có ${kyTu.length} chữ nhưng ${py.split(' ').length} âm tiết Pinyin. Mỗi chữ cần một âm tiết, cách nhau bằng dấu cách.`);
    if ([...phon].length !== kyTu.length) return datLoi('Dạng phồn thể phải có cùng số chữ.');
    if (!nghia.length) return datLoi('Hãy nhập ít nhất một nghĩa.');
    // Gõ chữ phồn thể thì lấy dạng giản thể từ gợi ý
    const gian = phon === chu && gy && [...gy.gian].length === kyTu.length ? gy.gian : chu;
    const khoa = `${phon}|${py.toLowerCase()}`;
    if (khoa !== cu?.khoa && await layRieng(khoa)) return datLoi('Bạn đã thêm từ này rồi. Bấm “Sửa” ở danh sách bên dưới để đổi nghĩa.');
    await luuRieng({ khoa, gian, phon, py, hv: o.hv.trim().replace(/\s+/g, ' '), nghia, tao: cu?.tao ?? Date.now(), sua: Date.now() }, cu?.khoa);
    await dongBoRieng();
    bao(cu ? `Đã sửa “${gian}”.` : `Đã thêm “${gian}” vào từ điển.`);
    if (k) { location.hash = duong('tra', { q: gian, k: khoa }); return; }
    tay.current.clear(); datO(TRONG); datGY(null);
    thayDuong(duong('them'));
    oChu.current?.focus();
  };
  const xoa = async (t: TuRieng) => {
    if (!confirm(`Xóa “${t.gian}” khỏi các từ bạn đã thêm?`)) return;
    await xoaRieng(t.khoa);
    await dongBoRieng();
    if (cu?.khoa === t.khoa) location.hash = duong('them');
  };

  const lop = 'mt-1 w-full rounded-lg border border-vien bg-mat px-3 py-2.5';
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{cu ? 'Sửa từ của bạn' : 'Thêm từ của bạn'}</h1>
        <p className="mt-1 text-phu">Từ bạn thêm tra được như mọi từ khác, kể cả khi mất mạng, và nằm trong tệp sao lưu của Sổ tay.</p>
      </div>
      <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); luu().catch((x: Error) => datLoi(x.message)); }}>
        <label>Chữ Hán<input ref={oChu} lang="zh-Hans" className={`${lop} text-2xl`} value={o.chu} onChange={sua('chu')} autoComplete="off" autoCapitalize="off" spellCheck={false} /></label>
        {!cu && !k && gy && gy.daCo.length > 0 && (
          <p className="-mt-2 text-[.95rem]">Từ điển đã có {gy.daCo.map((m, i) => <span key={m.khoa + m.gian}>{i ? ', ' : ''}<a className="text-ngoc underline underline-offset-3" href={duong('tra', { q: m.gian, k: m.khoa })}>{m.gian} (<Pinyin py={m.py} />)</a></span>)}. Bạn vẫn có thể thêm nghĩa của mình, nghĩa đó sẽ đứng đầu.</p>
        )}
        <label>Nghĩa tiếng Việt, mỗi nghĩa một dòng<textarea rows={3} className={lop} value={o.nghia} onChange={sua('nghia')} /></label>
        <label>Pinyin<input className={lop} value={o.py} onChange={sua('py')} placeholder="nǐ hǎo hoặc ni3 hao3" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>Âm Hán Việt (không bắt buộc)<input className={lop} value={o.hv} onChange={sua('hv')} autoComplete="off" /></label>
          <label>Phồn thể (không bắt buộc)<input lang="zh-Hant" className={lop} value={o.phon} onChange={sua('phon')} autoComplete="off" /></label>
        </div>
        <p className="-mt-1 text-sm text-phu">Pinyin, Hán Việt và phồn thể được đoán sẵn theo chữ. Hãy xem lại, nhất là chữ có nhiều cách đọc.</p>
        {loi && <p role="alert" className="text-canh">{loi}</p>}
        <div className="flex flex-wrap gap-2">
          <Nut type="submit" chinh>{cu ? 'Lưu thay đổi' : 'Thêm vào từ điển'}</Nut>
          {cu && <Nut onClick={() => void xoa(cu)}><Hinh ten="thung" />Xóa từ này</Nut>}
        </div>
      </form>
      <section>
        <h2 className="text-lg font-semibold">Từ bạn đã thêm ({ds.length})</h2>
        {ds.length ? (
          <ul className="mt-2 divide-y divide-vien border-y border-vien">
            {ds.map((t) => (
              <li key={t.khoa} className="flex items-center gap-2 py-1">
                <a href={duong('tra', { q: t.gian, k: t.khoa })} className="grid min-h-14 min-w-0 flex-1 content-center rounded-lg px-2 py-2 hover:bg-chon">
                  <span className="flex flex-wrap items-baseline gap-x-3"><span lang="zh-Hans" className="text-2xl">{cd.chu === 'gian' ? t.gian : t.phon}</span><Pinyin py={t.py} className="font-medium" /><span className="text-phu">{t.hv}</span></span>
                  <span className="line-clamp-2">{t.nghia.join('; ')}</span>
                </a>
                <a href={duong('them', { k: t.khoa })} aria-label={`Sửa ${t.gian}`} className="grid size-11 place-items-center rounded-lg text-phu hover:bg-chon"><Hinh ten="but" /></a>
                <button type="button" aria-label={`Xóa ${t.gian}`} onClick={() => void xoa(t)} className="grid size-11 place-items-center rounded-lg text-phu hover:bg-chon"><Hinh ten="thung" /></button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-phu">Chưa có từ nào.</p>}
      </section>
    </div>
  );
}
