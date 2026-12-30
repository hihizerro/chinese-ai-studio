import { loiThanhChu, soBut } from './lib/but-thuan';
import type { TuRieng } from './lib/kieu';
import { NhanDien, type Net } from './lib/net';
import { TuDien } from './lib/tu-dien';

const ctx = self as unknown as { onmessage: ((e: MessageEvent) => void) | null; postMessage(m: unknown): void };
let td: Promise<TuDien> | null = null;
let nd: Promise<NhanDien> | null = null;

async function tai(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Không tải được ${url} (HTTP ${r.status})`);
  const b = await r.blob();
  const dau = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  // Một số máy chủ tự giải nén gzip, nên kiểm tra trước khi giải
  if (dau[0] !== 0x1f || dau[1] !== 0x8b) return b.arrayBuffer();
  return new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const ham = {
  async nap(goc: string) {
    td ??= Promise.all(['tu-dien.bin', 'chu.bin', 'vi-du.bin'].map(async (f) => new TextDecoder().decode(await tai(goc + f))))
      .then(([a, b, c]) => new TuDien(a, b, c))
      .catch((e) => { td = null; throw e; });
    return (await td).soMuc;
  },
  tra: async (q: string, gioiHan?: number) => (await td)!.tra(q, gioiHan),
  datRieng: async (ds: TuRieng[]) => (await td)?.datRieng(ds),
  goiY: async (chu: string) => (await td)!.goiY(chu),

  /** Nét chuẩn và bộ nhận diện chữ viết tay, chỉ nạp khi cần */
  async napNet(goc: string) {
    nd ??= tai(goc + 'net.bin').then((b) => new NhanDien(new Uint8Array(b))).catch((e) => { nd = null; throw e; });
    await nd;
  },
  /** `truoc` là phần đã có trong ô tra, để đoán chữ đi tiếp. `chac` là khả năng chữ đầu tiên đúng (0..1). */
  async nhanDien(net: Net[], truoc: string, uuTien: 'gian' | 'phon') {
    const t = (await td)!, ds = (await nd)!.nhan(net, { uuTien, tiep: t.chuTiep(truoc), nhan: (c) => t.coChu(c) });
    const tong = ds.reduce((s, x) => s + Math.exp(x.diem - ds[0].diem), 0);
    return { chu: ds.map((x) => x.c), chac: ds.length ? 1 / tong : 0 };
  },
  layNet: async (chu: string) => (await nd)!.net(chu),
  /** Lỗi bút thuận đầu tiên khi viết chữ `chu`; null là viết đúng hoặc không xét được */
  async soBut(net: Net[], chu: string) {
    const mau = (await nd)!.net(chu), loi = mau && soBut(net, mau);
    return loi?.length ? { loi: loiThanhChu(loi[0], mau!), them: loi.length - 1, mau: mau! } : null;
  },
  tachCau: async (s: string) => (await td)!.tachCau(s),
  chiTiet: async (k: string) => (await td)!.chiTiet(k),
};
export type HamWorker = typeof ham;

ctx.onmessage = async (e) => {
  const { id, ten, doi } = e.data as { id: number; ten: keyof HamWorker; doi: unknown[] };
  try {
    ctx.postMessage({ id, kq: await (ham[ten] as (...d: unknown[]) => unknown)(...doi) });
  } catch (l) {
    ctx.postMessage({ id, loi: l instanceof Error ? l.message : String(l) });
  }
};
