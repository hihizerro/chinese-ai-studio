import { useEffect, useMemo, useState } from 'react';
import { tachCau } from '../lib/khach';
import { bienDieu, hienPinyin } from '../lib/pinyin';
import { dungDoc } from '../lib/giong';
import type { TuTrongCau } from '../lib/kieu';
import { duong, Hinh, Nut, NutNghe, Pinyin, thayDuong, useApp } from './chung';
import { nghiaGon } from './Nghia';
import { NhanMay } from './ChiTietTu';

/** Câu đã tách từ: Pinyin trên, chữ giữa, Hán Việt dưới; bấm từ để xem nghĩa và đổi cách đọc. */
export function CauTachTu({ cau }: { cau: TuTrongCau[] }) {
  const { cd } = useApp();
  const [chon, datChon] = useState<number | null>(null);
  const [doi, datDoi] = useState<Record<number, number>>({});
  useEffect(() => { datChon(null); datDoi({}); }, [cau]);
  const muc = (i: number) => cau[i].muc[doi[i] ?? 0];
  const ghiChu = useMemo(() => {
    const chu: string[] = [], py: string[] = [];
    cau.forEach((t, i) => {
      const am = t.laHan ? (t.muc[doi[i] ?? 0]?.py.split(' ') ?? []) : [];
      const k = [...t.chu];
      if (t.laHan && am.length === k.length) { chu.push(...k); py.push(...am); } else { chu.push(''); py.push(''); }
    });
    return bienDieu(chu, py);
  }, [cau, doi]);
  const t = chon === null ? null : cau[chon];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-x-1 gap-y-3">
        {cau.map((w, i) => {
          if (!w.laHan) return <span key={i} className="self-center text-2xl whitespace-pre-wrap">{w.chu}</span>;
          const m = muc(i);
          return (
            <button key={i} type="button" aria-expanded={chon === i} onClick={() => datChon(chon === i ? null : i)}
              className={`grid min-w-11 justify-items-center rounded-lg px-1.5 py-1 ${chon === i ? 'bg-chon' : 'hover:bg-chon'}`}>
              <span className={w.nhieuCachDoc ? 'border-b border-dashed border-phu' : ''}>{m ? <Pinyin py={m.py} /> : <span className="text-phu">?</span>}</span>
              <span lang="zh-Hans" className="text-3xl leading-snug">{w.chu}</span>
              <span className="text-sm text-phu">{m?.hv || '·'}</span>
            </button>
          );
        })}
      </div>
      {t && (
        <div className="hien grid gap-2 rounded-lg border border-vien bg-mat p-3">
          {t.muc.length === 0 ? <p>Từ điển chưa có chữ này.</p> : <p><NhanMay /></p>}
          {t.muc.map((m, j) => (
            <div key={m.khoa + m.gian} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {t.muc.length > 1 && <input type="radio" name="cach-doc" aria-label={`Chọn cách đọc ${hienPinyin(m.py)}`} checked={(doi[chon!] ?? 0) === j} onChange={() => datDoi({ ...doi, [chon!]: j })} />}
              <Pinyin py={m.py} className="font-medium" /><span className="text-phu">{m.hv}</span>
              <span className="min-w-0 flex-1 basis-52">{nghiaGon(m.nghia).slice(0, 5).join('; ')}</span>
              <a className="py-1 font-medium text-ngoc underline underline-offset-3" href={duong('tra', { q: t.chu, k: m.khoa })}>Chi tiết</a>
            </div>
          ))}
        </div>
      )}
      <p className="text-sm text-phu">
        Dòng dưới là âm Hán Việt của từng từ, không phải bản dịch câu.
        {cau.some((w) => w.nhieuCachDoc) && ' Pinyin gạch chân đứt có nhiều cách đọc; bấm vào từ để chọn.'}
      </p>
      {cd.mauThanh && ghiChu.length > 0 && (
        <details className="text-[.95rem]"><summary className="py-2 font-medium">Biến điệu khi đọc ({ghiChu.length})</summary>
          <ul className="grid gap-1 pl-4">{ghiChu.map((g) => <li key={g} className="list-disc">{g}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

export function TrangCau({ v }: { v: string }) {
  const { bao } = useApp();
  const [chu, datChu] = useState(v);
  const [cau, datCau] = useState<TuTrongCau[]>([]);
  useEffect(() => { datChu(v); }, [v]);
  useEffect(() => {
    let con = true;
    const t = setTimeout(() => {
      if (chu !== v) thayDuong(duong('cau', { v: chu }));
      if (!chu.trim()) { datCau([]); return; }
      tachCau(chu.slice(0, 3000)).then((k) => { if (con) datCau(k); }, (e: Error) => bao(e.message));
    }, 200);
    return () => { con = false; clearTimeout(t); };
  }, [chu, v, bao]);
  useEffect(() => dungDoc, []);
  const coHan = cau.some((t) => t.laHan);
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      <h1 className="text-2xl font-semibold">Đọc câu tiếng Trung</h1>
      <label className="grid gap-1.5">Dán câu hoặc đoạn văn
        <textarea lang="zh-Hans" rows={3} maxLength={3000} value={chu} onChange={(e) => datChu(e.target.value)} placeholder="我在银行工作。" className="w-full rounded-lg border border-vien bg-mat p-3 text-xl" />
      </label>
      {coHan && <div className="flex flex-wrap gap-2"><NutNghe chu={chu} nhan="Nghe cả đoạn" /><NutNghe chu={chu} nhan="Nghe chậm" cham /><Nut onClick={dungDoc}>Dừng</Nut><Nut onClick={() => datChu('')}><Hinh ten="xoa" />Xóa</Nut></div>}
      {coHan ? <CauTachTu cau={cau} /> : chu.trim() ? <p className="text-phu">Đoạn này không có chữ Hán.</p>
        : <p className="text-phu">Mỗi từ sẽ có Pinyin, âm Hán Việt và nghĩa. App chưa dịch cả câu sang tiếng Việt.</p>}
    </div>
  );
}
