import { useEffect, useState, type ReactNode } from 'react';
import { NutNghe, TEN_HSK, useApp, type CaiDat } from './chung';

interface Nguon { ngayTai: string; thongKe: Record<string, number>; ds: { ten: string; dung: string; gp: string; url: string; ghi: string }[] }

function Chon<T extends string>({ nhan, gt, ds, doi }: { nhan: string; gt: T; ds: [T, string][]; doi: (v: T) => void }) {
  return (
    <fieldset className="grid gap-1.5"><legend className="mb-1.5 font-medium">{nhan}</legend>
      <div className="flex flex-wrap gap-2">
        {ds.map(([v, t]) => (
          <label key={v} className={`inline-flex min-h-11 items-center rounded-lg border px-3.5 has-focus-visible:outline-2 has-focus-visible:outline-ngoc ${gt === v ? 'border-ngoc bg-chon font-medium' : 'border-vien bg-mat'}`}>
            <input type="radio" className="sr-only" checked={gt === v} onChange={() => doi(v)} />{t}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
const Muc = ({ ten, children }: { ten: string; children: ReactNode }) => <section className="grid gap-5 border-t border-vien pt-5"><h2 className="text-xl font-semibold">{ten}</h2>{children}</section>;

export function TrangCaiDat() {
  const { cd, doiCD, giong, trangThaiGiong } = useApp();
  const [ng, dat] = useState<Nguon | null>(null);
  useEffect(() => { fetch(new URL('data/nguon.json', document.baseURI)).then((r) => r.json()).then(dat, () => dat(null)); }, []);
  const so = (n: number) => n.toLocaleString('vi-VN');
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-7">
      <h1 className="text-2xl font-semibold">Cài đặt</h1>
      <Muc ten="Hiển thị">
        <Chon nhan="Dạng chữ ưu tiên" gt={cd.chu} ds={[['gian', 'Giản thể'], ['phon', 'Phồn thể']]} doi={(chu: CaiDat['chu']) => doiCD({ chu })} />
        <Chon nhan="Cỡ chữ" gt={cd.co} ds={[['nho', 'Nhỏ'], ['vua', 'Vừa'], ['lon', 'Lớn']]} doi={(co: CaiDat['co']) => doiCD({ co })} />
        <Chon nhan="Nền" gt={cd.nen} ds={[['he-thong', 'Theo thiết bị'], ['sang', 'Sáng'], ['toi', 'Tối']]} doi={(nen: CaiDat['nen']) => doiCD({ nen })} />
        <Chon nhan="Tô màu thanh điệu" gt={cd.mauThanh ? 'co' : 'khong'} ds={[['co', 'Có'], ['khong', 'Không']]} doi={(v) => doiCD({ mauThanh: v === 'co' })} />
        <Chon nhan="Nhắc khi viết tay sai bút thuận" gt={cd.nhacBut ? 'co' : 'khong'} ds={[['co', 'Có'], ['khong', 'Không']]} doi={(v) => doiCD({ nhacBut: v === 'co' })} />
        <Chon nhan="Phiên bản HSK hiện trong danh sách" gt={cd.hsk} ds={(['w', 'n', 'o'] as const).map((k) => [k, TEN_HSK[k]])} doi={(hsk: CaiDat['hsk']) => doiCD({ hsk })} />
      </Muc>
      <Muc ten="Giọng đọc">
        {trangThaiGiong === 'co' ? (
          <>
            <label className="grid gap-1.5 font-medium">Giọng có trên thiết bị này
              <select value={cd.giong || giong[0].voiceURI} onChange={(e) => doiCD({ giong: e.target.value })} className="min-h-11 w-full min-w-0 rounded-lg border border-vien bg-mat px-3 font-normal">
                {giong.map((g) => <option key={g.voiceURI} value={g.voiceURI}>{g.name} ({g.lang}){g.localService ? '' : ', cần mạng'}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5 font-medium">Tốc độ: {cd.tocDo.toFixed(1)}
              <input type="range" min="0.5" max="1.3" step="0.1" value={cd.tocDo} onChange={(e) => doiCD({ tocDo: Number(e.target.value) })} className="h-11 w-full accent-ngoc" />
            </label>
            <div><NutNghe chu="你好，很高兴认识你。" nhan="Nghe thử" /></div>
          </>
        ) : trangThaiGiong === 'dang-tim' ? <p className="text-phu">Đang tìm giọng tiếng Trung…</p> : (
          <div className="grid gap-2">
            <p>Thiết bị này chưa có giọng tiếng Trung phổ thông, nên các nút nghe đang tắt. Cài giọng rồi mở lại app:</p>
            <ul className="grid list-disc gap-1 pl-5">
              <li>Windows: Cài đặt › Thời gian &amp; ngôn ngữ › Giọng nói › Thêm giọng nói › Tiếng Trung (Giản thể).</li>
              <li>Android: Cài đặt › tìm “chuyển văn bản thành giọng nói” › cài dữ liệu giọng nói tiếng Trung.</li>
              <li>iPhone, iPad: Cài đặt › Trợ năng › Nội dung được đọc › Giọng nói › Tiếng Trung.</li>
            </ul>
          </div>
        )}
      </Muc>
      <Muc ten="Cài app lên thiết bị">
        <ul className="grid list-disc gap-1 pl-5">
          <li>Chrome, Edge trên máy tính: bấm biểu tượng cài đặt ở cuối thanh địa chỉ.</li>
          <li>Android: menu ba chấm › Thêm vào màn hình chính.</li>
          <li>iPhone, iPad: mở bằng Safari › Chia sẻ › Thêm vào MH chính.</li>
        </ul>
        <p className="text-phu">Sau lần mở đầu tiên, tra từ, viết tay và sổ tay dùng được khi mất mạng. Giọng đọc có ghi “cần mạng” thì không.</p>
      </Muc>
      <Muc ten="Nguồn dữ liệu">
        {ng ? (
          <>
            <p>{so(ng.thongKe.mucTu)} mục từ, {so(ng.thongKe.viDu)} câu ví dụ, tải ngày {ng.ngayTai}. Nghĩa tiếng Việt phần lớn do AI dịch và chưa được xác minh. Âm Hán Việt có đủ cho {so(ng.thongKe.hvDu)} mục.</p>
            <ul className="divide-y divide-vien border-y border-vien">
              {ng.ds.map((n) => <li key={n.ten} className="py-3"><a href={n.url} target="_blank" rel="noreferrer" className="font-medium text-ngoc underline underline-offset-3">{n.ten}</a><p>{n.dung}. Giấy phép: {n.gp}.</p><p className="text-sm text-phu">{n.ghi}</p></li>)}
            </ul>
          </>
        ) : <p className="text-phu">Đang tải danh sách nguồn…</p>}
      </Muc>
    </div>
  );
}
