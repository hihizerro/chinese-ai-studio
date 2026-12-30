import { useEffect, useState } from 'react';
import { chiTiet } from '../lib/khach';
import { hienPinyin } from '../lib/pinyin';
import { khiDoi, layTu, luuTu, xoaTu, type TuLuu } from '../lib/kho';
import type { ChiTiet, Muc } from '../lib/kieu';
import { duong, Hinh, Nut, NutNghe, Pinyin, TEN_HSK, TU_LOAI, useApp } from './chung';
import { nghiaGon, VanBanNghia } from './Nghia';
import { ButThuan } from './TapViet';

/** Chuỗi chỉ toàn "?" nghĩa là nguồn không có âm Hán Việt nào. */
const coHV = (hv: string) => /[^?\s]/.test(hv);
export const tenCap = (c: string) => (c === '7' ? '7–9' : c);
export const NhanMay = () => (
  <span className="inline-block rounded border border-canh/50 px-1.5 py-0.5 text-xs text-canh" title="Nghĩa lấy từ CVDICT, phần lớn do AI dịch từ CC-CEDICT">Dịch máy, chưa xác minh</span>
);

const NhanNguon = ({ m }: { m: Muc }) => (m.wiki
  ? <span className="inline-block rounded border border-vien px-1.5 py-0.5 text-xs text-phu">Tên bài Wikipedia, Pinyin do máy suy ra</span> : <NhanMay />);

export function ChiTietTu({ khoa, q, onLui }: { khoa: string; q: string; onLui?: () => void }) {
  const { cd, bao } = useApp();
  const [ct, dat] = useState<ChiTiet | null | undefined>(undefined);
  const [luu, datLuu] = useState<TuLuu>();
  const onLuiCo = !!onLui;

  useEffect(() => {
    let con = true;
    dat(undefined);
    chiTiet(khoa).then((c) => { if (con) dat(c); }, (e: Error) => { if (con) { dat(null); bao(e.message); } });
    if (onLuiCo) scrollTo(0, 0); // chỉ khi trang chi tiết thay chỗ danh sách (điện thoại)
    return () => { con = false; };
  }, [khoa, bao, onLuiCo]);
  useEffect(() => {
    const doc = () => void layTu(khoa).then(datLuu);
    doc();
    return khiDoi(doc);
  }, [khoa]);

  if (ct === undefined) return <article className="min-h-96" aria-busy="true" />;
  if (!ct) return <p className="py-10 text-phu">Không tìm thấy mục từ này. Có thể từ điển đã được cập nhật; hãy tra lại bằng ô tìm kiếm.</p>;

  const m = ct.muc;
  const chuChinh = cd.chu === 'gian' ? m.gian : m.phon, chuPhu = cd.chu === 'gian' ? m.phon : m.gian;
  const lang = cd.chu === 'gian' ? 'zh-Hans' : 'zh-Hant', langPhu = cd.chu === 'gian' ? 'zh-Hant' : 'zh-Hans';
  const k = [...chuChinh];
  const rieng = m.nghia.slice(0, m.them), nghia = m.nghia.slice(m.them).filter((n) => !n.startsWith('LT:')), lt = m.nghia.filter((n) => n.startsWith('LT:'));
  const to = k.length <= 2 ? 'w-28 text-[5rem]' : k.length <= 4 ? 'w-18 text-[3.2rem]' : 'w-13 text-[2.3rem]';

  const doiLuu = async () => {
    if (luu) {
      if ((luu.ghiChu || luu.viDu) && !confirm('Từ này có ghi chú. Bỏ lưu sẽ xóa cả ghi chú. Tiếp tục?')) return;
      await xoaTu(khoa); bao('Đã bỏ lưu.');
    } else {
      await luuTu({ khoa, phon: m.phon, gian: m.gian, py: m.py, hv: m.hv, nghia: nghiaGon(m.nghia).slice(0, 6).join('; '), ghiChu: '', viDu: '', nhan: [], tao: Date.now(), sua: Date.now() });
      bao('Đã lưu vào sổ tay.');
    }
  };
  const chep = () => navigator.clipboard.writeText(`${m.gian}${m.phon !== m.gian ? ` (${m.phon})` : ''} | ${hienPinyin(m.py)} | ${m.hv} | ${nghiaGon(m.nghia).slice(0, 3).join('; ')}`)
    .then(() => bao('Đã chép.'), () => bao('Trình duyệt không cho chép.'));

  return (
    <article className="hien grid min-w-0 gap-7" aria-label={`Chi tiết ${chuChinh}`}>
      <header className="grid gap-4">
        {onLui && <button type="button" onClick={onLui} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 font-medium text-ngoc"><Hinh ten="lui" />Kết quả</button>}
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <h1 lang={lang} aria-label={chuChinh} className="flex flex-wrap gap-1.5">
            {k.map((c, i) => <span key={i} aria-hidden="true" className={`khai o-luoi grid aspect-square place-items-center rounded-md leading-none ${to}`} style={{ fontFamily: 'var(--font-khai)' }}>{c}</span>)}
          </h1>
          <div className="min-w-0">
            <p className="text-2xl font-semibold"><Pinyin py={m.py} /></p>
            {coHV(m.hv) && <p className="mt-1 text-lg"><span className="text-phu">Hán Việt: </span>{m.hv}{m.hvSuy && <span className="text-sm text-canh"> (suy từ cách đọc khác)</span>}</p>}
            {chuPhu !== chuChinh && <p className="mt-1 text-phu">{cd.chu === 'gian' ? 'Phồn thể' : 'Giản thể'}: <span lang={langPhu} className="text-lg text-muc">{chuPhu}</span></p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <NutNghe chu={m.gian} />
          <NutNghe chu={m.gian} nhan="Nghe chậm" cham />
          <Nut chinh={!luu} aria-pressed={!!luu} onClick={doiLuu}><Hinh ten="so" dam={!!luu} />{luu ? 'Đã lưu' : 'Lưu từ'}</Nut>
          <Nut onClick={chep}><Hinh ten="chep" />Chép</Nut>
        </div>
      </header>

      <section>
        {rieng.length > 0 && (
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Nghĩa bạn thêm</h2>
            <ol className="mt-2 grid list-decimal gap-1 pl-6 marker:text-phu">{rieng.map((n, i) => <li key={i} className="pl-1 text-[1.05rem] leading-relaxed break-words">{n}</li>)}</ol>
          </div>
        )}
        {nghia.length > 0 && <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-lg font-semibold">Nghĩa</h2><NhanNguon m={m} /></div>}
        <ol className="mt-2 grid list-decimal gap-1 pl-6 marker:text-phu">
          {nghia.map((n, i) => <li key={i} className="pl-1 text-[1.05rem] leading-relaxed break-words"><VanBanNghia s={n} /></li>)}
        </ol>
        {lt.map((n, i) => <p key={i} className="mt-2"><span className="text-phu">Lượng từ đi kèm: </span><VanBanNghia s={n.slice(3).replace(/,/g, ', ')} /></p>)}
        <a href={duong('them', { k: khoa })} className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-medium text-ngoc underline underline-offset-3">{rieng.length ? 'Sửa nghĩa bạn thêm' : 'Thêm nghĩa của bạn'}</a>
        <dl className="mt-2 grid gap-1 text-[.95rem]">
          {m.loai.length > 0 && <div><dt className="inline text-phu">Từ loại: </dt><dd className="inline">{m.loai.map((l) => TU_LOAI[l] ?? l).join(', ')}{ct.cachDocKhac.some((x) => !x.bienThe) && <span className="text-phu"> (chung cho mọi cách đọc)</span>}</dd></div>}
          <div><dt className="inline text-phu">Cấp độ: </dt><dd className="inline">
            {m.hsk.length ? (['w', 'n', 'o'] as const).flatMap((p) => m.hsk.filter((h) => h[0] === p).map((h) => `cấp ${tenCap(h[1])} (${TEN_HSK[p]})`)).join('; ') : 'không có trong danh sách HSK'}
          </dd></div>
        </dl>
      </section>

      {ct.cachDocKhac.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Cách đọc và dạng chữ khác</h2>
          <ul className="mt-2 divide-y divide-vien border-y border-vien">
            {ct.cachDocKhac.map((x) => <li key={x.khoa + x.gian}><HangTu m={x} q={q} /></li>)}
          </ul>
        </section>
      )}

      <ButThuan key={chuChinh} chu={chuChinh} />

      <section>
        <h2 className="text-lg font-semibold">{ct.chu.length > 1 ? 'Từng chữ' : 'Cấu tạo chữ'}</h2>
        <ul className="mt-2 divide-y divide-vien border-y border-vien">
          {ct.chu.map((c, i) => (
            <li key={i} className="flex items-start gap-4 py-3">
              <a href={duong('tra', { q: c.chu })} lang={lang} className="khai text-4xl leading-tight text-ngoc" aria-label={`Tra chữ ${c.chu}`}>{cd.chu === 'gian' ? c.chu : c.phon}</a>
              <div className="min-w-0 text-[.95rem] leading-relaxed">
                <p>
                  {c.bo ? <>Bộ <span lang="zh-Hans">{c.bo}</span>{c.boHV && ` (${c.boHV})`}</> : 'Chưa có dữ liệu bộ thủ'}{c.net && `, ${c.net} nét`}
                  {c.phon !== c.chu && <span className="text-phu">. Phồn thể <span lang="zh-Hant">{c.phon}</span>{c.boPhon && c.boPhon !== c.bo && <>, bộ <span lang="zh-Hant">{c.boPhon}</span></>}{c.netPhon && `, ${c.netPhon} nét`}</span>}
                </p>
                <p><span className="text-phu">Âm Hán Việt: </span>
                  {c.am.length ? c.am.map((a, j) => <span key={j}>{j ? '; ' : ''}{a.hv.join(', ')}{a.py !== '*' && <span className="text-phu"> (<Pinyin py={a.py} />)</span>}</span>) : 'chưa có dữ liệu'}
                </p>
                {ct.chu.length > 1 && c.muc && <p className="line-clamp-2 text-phu">{nghiaGon(c.muc.nghia).slice(0, 4).join('; ')}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Câu ví dụ</h2>
        {ct.viDu.length ? (
          <ul className="mt-2 grid gap-3">
            {ct.viDu.map((v) => (
              <li key={v.id} className="flex items-start gap-3">
                <NutNghe chu={v.trung} gon nhan="Nghe câu" />
                <div className="min-w-0">
                  <a href={duong('cau', { v: v.trung })} lang="zh-Hans" className="text-xl decoration-1 underline-offset-4 hover:underline">{v.trung}</a>
                  <p>{v.viet[0]}</p>
                  <a className="text-sm text-phu underline" href={`https://tatoeba.org/vi/sentences/show/${v.id}`} target="_blank" rel="noreferrer">Tatoeba #{v.id}</a>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-phu">Chưa có ví dụ cho từ này trong nguồn dữ liệu.{!luu && ' Lưu từ để tự thêm ví dụ của bạn.'}</p>}
      </section>

      {luu && <GhiChu key={khoa} luu={luu} />}

      {ct.ghep.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Từ có chứa <span lang={lang}>{chuChinh}</span></h2>
          <ul className="mt-2 divide-y divide-vien border-y border-vien">{ct.ghep.map((x) => <li key={x.khoa + x.gian}><HangTu m={x} q={q} /></li>)}</ul>
          {ct.tongGhep > ct.ghep.length && <a href={duong('tra', { q: m.gian })} className="inline-flex min-h-11 items-center font-medium text-ngoc underline underline-offset-3">Xem tất cả {ct.tongGhep.toLocaleString('vi-VN')} từ</a>}
        </section>
      )}
    </article>
  );
}

function GhiChu({ luu }: { luu: TuLuu }) {
  const { bao } = useApp();
  const [ghiChu, datGC] = useState(luu.ghiChu);
  const [viDu, datVD] = useState(luu.viDu);
  const [nhan, datN] = useState(luu.nhan.join(', '));
  const o = 'mt-1 w-full rounded-lg border border-vien bg-mat p-3';
  return (
    <form className="grid gap-3" onSubmit={async (e) => {
      e.preventDefault();
      await luuTu({ ...luu, ghiChu, viDu, nhan: [...new Set(nhan.split(',').map((x) => x.trim()).filter(Boolean))] });
      bao('Đã lưu ghi chú.');
    }}>
      <h2 className="text-lg font-semibold">Ghi chú của bạn</h2>
      <label>Ghi chú<textarea rows={2} className={o} value={ghiChu} onChange={(e) => datGC(e.target.value)} /></label>
      <label>Ví dụ tự thêm<textarea rows={2} className={o} value={viDu} onChange={(e) => datVD(e.target.value)} /></label>
      <label>Nhãn, cách nhau bằng dấu phẩy<input className={o} value={nhan} onChange={(e) => datN(e.target.value)} placeholder="du lịch, công việc" /></label>
      <Nut type="submit" chinh className="w-fit">Lưu ghi chú</Nut>
    </form>
  );
}

export function HangTu({ m, q, chon = false }: { m: Muc; q: string; chon?: boolean }) {
  const { cd } = useApp();
  const cap = m.hsk.find((h) => h[0] === cd.hsk);
  const phu = m.gian !== m.phon ? (cd.chu === 'gian' ? m.phon : m.gian) : '';
  return (
    <a href={duong('tra', { q, k: m.khoa })} aria-current={chon || undefined}
      className={`grid min-h-14 grid-cols-[minmax(3.2rem,auto)_1fr] items-baseline gap-x-4 px-2 py-2.5 ${chon ? 'bg-chon' : 'hover:bg-chon'}`}>
      <span lang={cd.chu === 'gian' ? 'zh-Hans' : 'zh-Hant'} className="max-w-[9rem] text-2xl leading-snug">{cd.chu === 'gian' ? m.gian : m.phon}</span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2.5">
          <Pinyin py={m.py} className="font-medium" />
          {coHV(m.hv) && <span className="text-phu">{m.hv}</span>}
          {phu && <span lang={cd.chu === 'gian' ? 'zh-Hant' : 'zh-Hans'} className="text-phu">{phu}</span>}
          {m.them > 0 && <span className="text-xs font-medium text-ngoc">Bạn thêm</span>}
          {cap && <span className="text-xs text-phu">HSK {tenCap(cap[1])}</span>}
        </span>
        <span className="line-clamp-2 text-[.95rem] leading-snug">{nghiaGon(m.nghia).slice(0, 5).join('; ')}</span>
      </span>
    </a>
  );
}
