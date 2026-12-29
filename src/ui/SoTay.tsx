import { useEffect, useMemo, useRef, useState } from 'react';
import { khiDoi, moiTu, nhap, xoaTu, xuat, type TuLuu } from '../lib/kho';
import { boDau } from '../lib/viet';
import { hienPinyin } from '../lib/pinyin';
import { NhanMay } from './ChiTietTu';
import { duong, Hinh, Nut, NutNghe, Pinyin, useApp } from './chung';

const KHOA_SL = 'cas-sao-luu';
const docSL = () => { try { return Number(localStorage.getItem(KHOA_SL)) || 0; } catch { return 0; } };

export function SoTay() {
  const { cd, bao } = useApp();
  const [ds, dat] = useState<TuLuu[] | null>(null);
  const [tim, datTim] = useState('');
  const [nhan, datNhan] = useState('');
  const [sl, datSL] = useState(docSL);
  const tep = useRef<HTMLInputElement>(null);
  useEffect(() => { const d = () => void moiTu().then(dat); d(); return khiDoi(d); }, []);

  const dsNhan = useMemo(() => [...new Set(ds?.flatMap((t) => t.nhan) ?? [])].sort((a, b) => a.localeCompare(b, 'vi')), [ds]);
  const hien = useMemo(() => {
    const k = boDau(tim.trim());
    return (ds ?? []).filter((t) => (!nhan || t.nhan.includes(nhan))
      && (!k || boDau([t.gian, t.phon, hienPinyin(t.py), hienPinyin(t.py).replace(/ /g, ''), t.hv, t.nghia, t.ghiChu].join(' ')).includes(k)));
  }, [ds, tim, nhan]);
  const chuaSL = ds?.filter((t) => t.sua > sl).length ?? 0;

  const taiVe = async () => {
    const b = await xuat();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' }));
    a.download = `so-tay-tieng-trung-${b.ngay.slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    const luc = Date.now();
    try { localStorage.setItem(KHOA_SL, String(luc)); } catch { /* bỏ qua */ }
    datSL(luc);
    bao(`Đã xuất ${b.tu.length} từ.`);
  };
  const nhapTep = async (f?: File) => {
    if (!f) return;
    try {
      const k = await nhap(await f.text());
      bao(`Đã nhập: ${k.them} từ mới, ${k.capNhat} từ cập nhật, ${k.giuNguyen} giữ nguyên.`);
    } catch (e) { bao((e as Error).message); }
    if (tep.current) tep.current.value = '';
  };

  if (!ds) return <div aria-busy="true" className="min-h-96" />;
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Sổ tay</h1>
        <p className="mt-1 text-phu">{ds.length} từ. {sl ? `Sao lưu gần nhất: ${new Date(sl).toLocaleDateString('vi-VN')}${chuaSL ? `, ${chuaSL} từ thay đổi sau đó` : ''}.` : ds.length ? 'Chưa sao lưu lần nào. Dữ liệu chỉ nằm trên thiết bị này, nên hãy xuất tệp để giữ an toàn.' : ''}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Nut chinh={chuaSL > 0} disabled={!ds.length} onClick={() => void taiVe()}>Xuất tệp sao lưu</Nut>
        <Nut onClick={() => tep.current?.click()}>Nhập từ tệp</Nut>
        <input ref={tep} type="file" accept="application/json,.json" hidden aria-label="Tệp sao lưu" onChange={(e) => void nhapTep(e.target.files?.[0])} />
      </div>
      {ds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <input type="search" aria-label="Tìm trong sổ tay" placeholder="Tìm trong sổ tay" value={tim} onChange={(e) => datTim(e.target.value)} className="min-h-11 min-w-0 flex-1 basis-52 rounded-lg border border-vien bg-mat px-3" />
          {dsNhan.length > 0 && <select aria-label="Lọc theo nhãn" value={nhan} onChange={(e) => datNhan(e.target.value)} className="min-h-11 max-w-full rounded-lg border border-vien bg-mat px-3"><option value="">Mọi nhãn</option>{dsNhan.map((n) => <option key={n}>{n}</option>)}</select>}
        </div>
      )}
      {hien.length > 0 && <p className="-mb-2 text-sm text-phu">Nghĩa tiếng Việt: <NhanMay /></p>}
      {hien.length > 0 ? (
        <ul className="divide-y divide-vien border-y border-vien">
          {hien.map((t) => (
            <li key={t.khoa} className="flex items-center gap-2 py-1">
              <a href={duong('tra', { q: t.gian, k: t.khoa })} className="grid min-h-14 min-w-0 flex-1 content-center rounded-lg px-2 py-2 hover:bg-chon">
                <span className="flex flex-wrap items-baseline gap-x-3"><span lang="zh-Hans" className="text-2xl">{cd.chu === 'gian' ? t.gian : t.phon}</span><Pinyin py={t.py} className="font-medium" /><span className="text-phu">{t.hv}</span></span>
                <span className="line-clamp-1">{t.nghia}</span>
                {t.ghiChu && <span className="line-clamp-2 text-[.95rem] text-phu">{t.ghiChu}</span>}
                {t.nhan.length > 0 && <span className="text-sm text-phu">{t.nhan.map((n) => `#${n}`).join(' ')}</span>}
              </a>
              <NutNghe chu={t.gian} gon />
              <button type="button" aria-label={`Xóa ${t.gian} khỏi sổ tay`} className="grid size-11 place-items-center rounded-lg text-phu hover:bg-chon"
                onClick={() => { if (confirm(`Xóa “${t.gian}”${t.ghiChu || t.viDu ? ' cùng ghi chú' : ''} khỏi sổ tay?`)) void xoaTu(t.khoa); }}><Hinh ten="xoa" /></button>
            </li>
          ))}
        </ul>
      ) : <p className="text-phu">{ds.length ? 'Không có từ nào khớp.' : 'Chưa có từ nào. Tra một từ rồi bấm “Lưu từ” để thêm vào đây.'}</p>}
    </div>
  );
}
