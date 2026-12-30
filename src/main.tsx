import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './index.css';
import { napTuDien } from './lib/khach';
import { useGiong } from './lib/giong';
import { docCaiDat, duong, ghiCaiDat, Hinh, NguCanh, Nut, ThongBao, useDuong, type CaiDat } from './ui/chung';
import { TrangTra } from './ui/TrangTra';
import { TrangCau } from './ui/Cau';
import { SoTay } from './ui/SoTay';
import { TrangCaiDat } from './ui/TrangCaiDat';
import { TrangTuRieng } from './ui/TuRieng';

const TRANG = [['tra', 'Tra từ', 'tra'], ['cau', 'Đọc câu', 'cau'], ['so-tay', 'Sổ tay', 'so'], ['cai-dat', 'Cài đặt', 'cai']] as const;

function App() {
  const { trang, ts } = useDuong();
  const [cd, datCD] = useState<CaiDat>(docCaiDat);
  const [tb, datTB] = useState('');
  const [nap, datNap] = useState<'dang' | 'xong' | string>('dang');
  const { giong, trangThai } = useGiong();
  const { needRefresh: [coMoi], updateServiceWorker } = useRegisterSW({
    // App cài trên điện thoại thường chỉ được mở lại từ nền, không tải lại trang nên trình duyệt không tự tìm bản mới
    onRegisteredSW: (_, dk) => document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') dk?.update().catch(() => {}); }),
  });

  const napLai = useCallback(() => { datNap('dang'); napTuDien().then(() => datNap('xong'), (e: Error) => datNap(e.message)); }, []);
  useEffect(napLai, [napLai]);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const ap = () => { document.documentElement.dataset.nen = cd.nen === 'he-thong' ? (mq.matches ? 'toi' : 'sang') : cd.nen; };
    ap();
    document.documentElement.dataset.co = cd.co;
    mq.addEventListener('change', ap);
    return () => mq.removeEventListener('change', ap);
  }, [cd.nen, cd.co]);
  useEffect(() => { scrollTo(0, 0); }, [trang]);

  const bao = useCallback((s: string) => datTB(s), []);
  const xongTB = useCallback(() => datTB(''), []);
  const ngu = useMemo(() => ({
    cd, giong, trangThaiGiong: trangThai, bao,
    doiCD: (c: Partial<CaiDat>) => datCD((x) => { const m = { ...x, ...c }; ghiCaiDat(m); return m; }),
  }), [cd, giong, trangThai, bao]);

  const canTuDien = trang === 'tra' || trang === 'cau' || trang === 'them';
  return (
    <NguCanh value={ngu}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Chính" className="fixed inset-x-0 bottom-0 z-40 border-t border-vien bg-mat pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:h-dvh lg:border-t-0 lg:border-r lg:p-4">
          <p className="mb-5 hidden px-3 text-lg font-semibold lg:block">Chinese AI Studio</p>
          <ul className="grid grid-cols-4 lg:grid-cols-1 lg:gap-1">
            {TRANG.map(([t, ten, h]) => (
              <li key={t}><a href={duong(t)} aria-current={trang === t ? 'page' : undefined}
                className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-sm lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-base ${trang === t ? 'font-semibold text-ngoc lg:bg-chon' : 'text-phu lg:hover:bg-chon'}`}>
                <Hinh ten={h} />{ten}</a></li>
            ))}
          </ul>
        </nav>
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
          {coMoi && <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-vien bg-mat p-3"><span className="flex-1">Có bản mới của app hoặc từ điển.</span><Nut chinh onClick={() => void updateServiceWorker(true)}>Cập nhật</Nut></div>}
          {canTuDien && nap === 'dang' && <p role="status" className="py-10 text-phu">Đang mở từ điển… Lần đầu cần tải khoảng 6,5 MB.</p>}
          {canTuDien && nap !== 'dang' && nap !== 'xong' && <div className="grid justify-items-start gap-3 py-10"><p>Không mở được từ điển: {nap}. Kiểm tra kết nối mạng rồi thử lại.</p><Nut chinh onClick={napLai}>Thử lại</Nut></div>}
          {trang === 'tra' && nap === 'xong' && <TrangTra q={ts.get('q') ?? ''} k={ts.get('k') ?? ''} />}
          {trang === 'cau' && nap === 'xong' && <TrangCau v={ts.get('v') ?? ''} />}
          {trang === 'them' && nap === 'xong' && <TrangTuRieng q={ts.get('q') ?? ''} k={ts.get('k') ?? ''} />}
          {trang === 'so-tay' && <SoTay />}
          {trang === 'cai-dat' && <TrangCaiDat />}
          {trang !== 'them' && !TRANG.some(([t]) => t === trang) && <p className="py-10">Không có trang này. <a className="text-ngoc underline" href={duong('tra')}>Về trang tra từ</a></p>}
        </main>
      </div>
      {tb && <ThongBao chu={tb} xong={xongTB} />}
    </NguCanh>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
