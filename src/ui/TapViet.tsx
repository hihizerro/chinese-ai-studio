import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ketQuaThanhChu, tenNet, xetNet } from '../lib/but-thuan';
import { layNet, napNet } from '../lib/khach';
import type { Net } from '../lib/net';
import { useBut } from './but';
import { Hinh, Nut } from './chung';
import { dienNet, khungVe, mauCua, veNet, veSo } from './ve-net';

/** Bút thuận của từng chữ trong từ: xem cách viết, hoặc tự viết và được nhắc ngay khi sai nét. */
export function ButThuan({ chu }: { chu: string }) {
  const ds = useMemo(() => [...new Set([...chu].filter((c) => /\p{Script=Han}/u.test(c)))], [chu]);
  const [vt, datVT] = useState(0);
  const c = ds[Math.min(vt, ds.length - 1)];
  if (!c) return null;
  return (
    <section aria-label="Bút thuận" className="@container min-w-0">
      <h2 className="text-lg font-semibold">Bút thuận</h2>
      {ds.length > 1 && (
        <div role="group" aria-label="Chọn chữ" className="mt-2 flex flex-wrap gap-2">
          {ds.map((x, i) => <button key={x} type="button" lang="zh-Hans" aria-pressed={x === c} onClick={() => datVT(i)} className={`khai size-11 rounded-lg border text-2xl ${x === c ? 'border-ngoc bg-chon' : 'border-vien bg-mat hover:bg-chon'}`}>{x}</button>)}
        </div>
      )}
      <MotChu key={c} chu={c} tiep={vt + 1 < ds.length ? () => datVT(vt + 1) : undefined} />
    </section>
  );
}

function MotChu({ chu, tiep }: { chu: string; tiep?: () => void }) {
  const [mau, datMau] = useState<Net[] | null | undefined>(undefined);
  const [loiNap, datLoiNap] = useState(false);
  const [tap, datTap] = useState(false);
  const [i, datI] = useState(0); // nét đang phải viết
  const [soSai, datSoSai] = useState(0);
  const [bao, datBao] = useState('');
  const [mo, datMo] = useState(true); // hiện chữ mẫu mờ
  const [dangDien, datDangDien] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const daViet = useRef<Net[]>([]);
  const sai = useRef<Net | null>(null); // nét vừa viết sai, tô đỏ
  const goiY = useRef<{ i: number; phan: number } | null>(null); // nét đang được gợi ý
  const dien = useRef<{ i: number; phan: number } | null>(null); // đang diễn cả chữ
  const dung = useRef<() => void>(() => {});
  const xong = !!mau && tap && i >= mau.length;

  const nap = useCallback(() => {
    datLoiNap(false);
    napNet().then(() => layNet(chu)).then(datMau, () => datLoiNap(true));
  }, [chu]);
  useEffect(() => { nap(); return () => dung.current(); }, [nap]);

  const ve = useCallback(() => {
    if (!cv.current || !mau) return;
    const k = khungVe(cv.current), muc = mauCua('muc'), ngoc = mauCua('ngoc');
    if (!tap) {
      const d = dien.current ?? { i: mau.length - 1, phan: 1 };
      if (dien.current) for (const s of mau) veNet(k, s, muc, { cong: true, day: 0.045, mo: 0.12 });
      mau.forEach((s, j) => { if (j <= d.i) veNet(k, s, dien.current && j === d.i ? ngoc : muc, { cong: true, day: 0.045, phan: j < d.i ? 1 : d.phan }); });
      veSo(k, mau.slice(0, d.i + 1));
      return;
    }
    if (mo) for (const s of mau) veNet(k, s, muc, { cong: true, day: 0.045, mo: 0.13 });
    if (goiY.current) veNet(k, mau[goiY.current.i], ngoc, { cong: true, day: 0.045, phan: goiY.current.phan, mo: 0.75 });
    for (const s of daViet.current) veNet(k, s, muc, { day: 0.035 });
    if (sai.current) veNet(k, sai.current, mauCua('t1'), { day: 0.035 });
    if (dang.current) veNet(k, dang.current.diem, muc, { day: 0.035 });
  }, [mau, tap, mo]); // eslint-disable-line -- dang là ref ổn định, khai báo bên dưới

  const goiNet = useCallback((j: number) => {
    dung.current();
    dung.current = dienNet([mau![j]], (_, phan) => { goiY.current = { i: j, phan }; ve(); }, () => { goiY.current = { i: j, phan: 1 }; ve(); });
  }, [mau, ve]);

  const { dang, su } = useBut(cv, {
    bat: tap && !xong, ve,
    batDau: () => { dung.current(); sai.current = null; goiY.current = null; },
    xong: (s) => {
      const kq = xetNet(s, mau!, i, daViet.current);
      if (kq.dung) {
        daViet.current.push(s);
        datI(i + 1);
        datBao(i + 1 < mau!.length ? `Đúng. Còn ${mau!.length - i - 1} nét.` : soSai ? `Viết xong, sai ${soSai} lần. Viết lại để nhớ thứ tự nhé.` : 'Đúng bút thuận, không sai nét nào!');
        ve();
      } else {
        sai.current = s;
        datSoSai(soSai + 1);
        datBao(ketQuaThanhChu(kq, mau!, i));
        goiNet(i);
      }
    },
  });

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const o = new ResizeObserver(ve);
    o.observe(c);
    return () => o.disconnect();
  }, [ve]);
  useEffect(ve, [ve]);

  const batTap = () => {
    dung.current(); datDangDien(false);
    daViet.current = []; sai.current = goiY.current = dien.current = null;
    datTap(true); datI(0); datSoSai(0);
    datBao(`Viết nét 1 trên ${mau!.length}.`);
    ve();
  };
  const xem = () => {
    dung.current();
    datTap(false); datBao(''); datDangDien(true);
    daViet.current = []; sai.current = goiY.current = null;
    dien.current = { i: 0, phan: 0 };
  };
  // Diễn sau khi đã chuyển khỏi chế độ tập, để vẽ đúng kiểu
  useEffect(() => {
    if (!dangDien || !mau) return;
    dung.current = dienNet(mau, (i, phan) => { dien.current = { i, phan }; ve(); }, () => { dien.current = null; datDangDien(false); ve(); });
    return () => dung.current();
  }, [dangDien, mau, ve]);

  if (loiNap) return <div className="mt-2 grid justify-items-start gap-2"><p className="text-phu">Không tải được dữ liệu nét chữ.</p><Nut onClick={nap}>Thử lại</Nut></div>;
  if (mau === null) return <p className="mt-2 text-phu">Chưa có dữ liệu bút thuận cho chữ <span lang="zh-Hans">{chu}</span>.</p>;
  return (
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-4 @lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <canvas ref={cv} {...su} aria-label={tap ? `Vùng tập viết chữ ${chu}` : `Cách viết chữ ${chu}`} aria-busy={mau === undefined}
        className={`o-luoi mx-auto aspect-square w-full max-w-[19rem] rounded-lg ${tap && !xong ? 'cursor-crosshair touch-none select-none' : ''}`} />
      <div className="flex min-w-0 flex-col items-start gap-3">
        <p className="min-h-12" aria-live="polite">
          {bao || (mau ? `${mau.length} nét. Số trên hình là thứ tự viết.` : 'Đang tải nét chữ…')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Nut disabled={!mau || dangDien} onClick={xem}><Hinh ten="phat" />Xem cách viết</Nut>
          <Nut chinh={!tap || xong} disabled={!mau} onClick={batTap}><Hinh ten={tap ? 'hoan' : 'but'} />{tap ? 'Viết lại' : 'Tập viết'}</Nut>
          {tap && !xong && <Nut onClick={() => goiNet(i)}>Gợi ý nét</Nut>}
          {tap && <Nut aria-pressed={!mo} onClick={() => datMo(!mo)}>{mo ? 'Ẩn chữ mờ' : 'Hiện chữ mờ'}</Nut>}
          {xong && tiep && <Nut chinh onClick={tiep}>Chữ tiếp theo</Nut>}
        </div>
        {mau && (
          <details className="text-[.95rem]"><summary className="py-2 font-medium">Tên các nét</summary>
            <ol className="flex flex-wrap gap-x-4 gap-y-1">{mau.map((s, j) => <li key={j} className={tap && j === i ? 'font-semibold text-ngoc' : ''}>{j + 1}. {tenNet(s)}</li>)}</ol>
          </details>
        )}
      </div>
    </div>
  );
}
