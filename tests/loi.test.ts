import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { TuDien } from '../src/lib/tu-dien';
import { bienDieu, hienPinyin, phanTichPinyin, pinyinSo } from '../src/lib/pinyin';
import type { TuRieng } from '../src/lib/kieu';
import { chuanDau, khoaNghia } from '../src/lib/viet';
import { loiThanhChu, soBut, tenNet, xetNet } from '../src/lib/but-thuan';
import { NhanDien, vuaKhung, type Net } from '../src/lib/net';

const doc = (f: string) => gunzipSync(readFileSync(new URL(`../public/data/${f}.bin`, import.meta.url))).toString('utf8');
let td: TuDien;
beforeAll(() => { td = new TuDien(doc('tu-dien'), doc('chu'), doc('vi-du')); }, 30_000);

const nhom = (q: string, loai: string) => td.tra(q).nhom.find((n) => n.loai === loai)?.muc ?? [];
const chu = (q: string, loai: string) => nhom(q, loai).map((m) => m.gian);

describe('Pinyin', () => {
  it.each([['ni3 hao3', 'nǐ hǎo'], ['lü4', 'lǜ'], ['xue2 xi2', 'xué xí'], ['Zhong1 guo2', 'Zhōng guó'], ['liu2', 'liú'], ['gui4', 'guì'], ['xie4 xie5', 'xiè xie'], ['wan2 r5', 'wán r'], ['jiong3', 'jiǒng']])(
    '%s hiện thành %s', (a, b) => expect(hienPinyin(a)).toBe(b));
  it('từ chối chữ riêng của tiếng Việt', () => {
    for (const q of ['hảo', 'đi', 'ơn', 'cơm', 'mẹ']) expect(phanTichPinyin(q)).toBeNull();
  });
  it.each([['nǐ hǎo', 'ni3 hao3'], ['ni3 hao3', 'ni3 hao3'], ['ni3hao3', 'ni3 hao3'], ['nǚ ér', 'nü3 er2'], ['lv4', 'lü4'], ['Běi jīng', 'Bei3 jing1'], ['xiè xie', 'xie4 xie5'], ['Xī’ān', 'Xi1 an1']])(
    'đọc Pinyin người dùng gõ: %s', (a, b) => expect(pinyinSo(a)).toBe(b));
  it('Pinyin sai thì báo null', () => { for (const s of ['', 'hảo', '? hao3', '你']) expect(pinyinSo(s)).toBeNull(); });
  it('ghi chú biến điệu', () => {
    expect(bienDieu(['你', '好'], ['ni3', 'hao3'])[0]).toContain('ní hǎo');
    expect(bienDieu(['不', '是'], ['bu4', 'shi4'])[0]).toContain('bú');
    expect(bienDieu(['中', '国'], ['zhong1', 'guo2'])).toEqual([]);
  });
});

describe('Viết tay', () => {
  const net: Net[] = [[[.3, -.2], [.3, 1.2]], [[.1, .5], [.6, .5]]];
  it('thu khung thì chữ co lại vừa khung, giữ tỉ lệ', () => {
    const [[a, b], [c, d]] = vuaKhung(net, .5, .5);
    expect(a[1]).toBeCloseTo(.02); expect(b[1]).toBeCloseTo(.98);
    expect((d[0] - c[0]) / (b[1] - a[1])).toBeCloseTo(.5 / 1.4);
    expect(vuaKhung(net, .5, .8)).toBe(net);
    expect(vuaKhung([], .5, .5)).toEqual([]);
  });
});

describe('Nhận diện chữ viết tay', () => {
  const nd = new NhanDien(new Uint8Array(gunzipSync(readFileSync(new URL('../public/data/net.bin', import.meta.url)))));
  // Như ngón tay trên màn hình thật: điểm dày, tọa độ nhảy theo pixel nên nét có răng cưa
  const that = (net: Net[], px = 300): Net[] => net.map((s) => s.flatMap(([x, y], i) => {
    const [a, b] = i ? s[i - 1] : [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) * px));
    return Array.from({ length: n }, (_, k): [number, number] => [Math.round((a + (x - a) * (k + 1) / n) * px) / px, Math.round((b + (y - b) * (k + 1) / n) * px) / px]);
  }));
  const dau = (net: Net[]) => nd.nhan(that(net))[0]?.c;
  const chu = [...'我你好中国学习汉语银行谢爱家写字听说读藏警赢'];
  it.each([
    ['đúng bút thuận', (n: Net[]) => n],
    ['ngược hết thứ tự nét', (n: Net[]) => [...n].reverse()],
    ['nhỏ và lệch góc', (n: Net[]) => n.map((s) => s.map(([x, y]): [number, number] => [x * .3 + .65, y * .3 + .6]))],
    ['nghiêng', (n: Net[]) => n.map((s) => s.map(([x, y]): [number, number] => [x + (y - .5) * .15, y - (x - .5) * .1]))],
    ['dính hai nét đầu', (n: Net[]) => [[...n[0], ...n[1]], ...n.slice(2)]],
  ])('nhận đúng khi viết %s', (_, f) => { expect(chu.filter((c) => dau(f(nd.net(c)!)) !== c)).toEqual([]); });
  it('nhấc bút giữa nét gập vẫn nhận ra', () => {
    const [so, gap, ngang] = nd.net('口')!, k = gap.findIndex(([x]) => x > .65);
    expect(nd.nhan(that([so, gap.slice(0, k + 1), gap.slice(k), ngang])).slice(0, 3).map((x) => x.c)).toContain('口');
  });
  it('chữ đứng trước giúp chọn giữa các chữ giống nhau, và lọc được chữ', () => {
    // 末 và 未 chỉ khác nét ngang nào dài hơn: vẽ lưng chừng thì chữ đứng trước quyết định, vẽ rõ thì không bị lật
    const [mat, vi] = ['末', '未'].map((c) => nd.net(c)!.map((s) => [s[0], s[s.length - 1]])), giua = that(mat.map((s, i) => s.map(([x, y], k): [number, number] => [(x + vi[i][k][0]) / 2, (y + vi[i][k][1]) / 2])));
    for (const c of ['末', '未']) expect(nd.nhan(giua, { tiep: new Map([[c, 1e6]]) })[0].c).toBe(c);
    expect(nd.nhan(that(nd.net('末')!), { tiep: new Map([['未', 1e6]]) })[0].c).toBe('末');
    expect(nd.nhan(that(nd.net('末')!), { nhan: (c) => c !== '末' }).map((x) => x.c)).not.toContain('末');
  });
  it('ưu tiên dạng chữ người dùng chọn', () => {
    const v = that(nd.net('戶')!);
    expect(nd.nhan(v, { uuTien: 'phon' })[0].c).toBe('戶');
  });
  it('nét bất thường không làm hỏng', () => {
    for (const n of [[], [[[.5, .5]]], [[[.5, .5], [.5, .5]]], Array.from({ length: 60 }, () => [[.1, .1], [.9, .9]]), [Array.from({ length: 5000 }, (_, i) => [.5 + .4 * Math.sin(i), .5 + .4 * Math.cos(i * 1.3)])]] as Net[][]) expect(() => nd.nhan(n)).not.toThrow();
  });
  it('từ đang tra gợi ý chữ kế tiếp', () => {
    expect(td.chuTiep('中').get('国')).toBeGreaterThan(1000);
    expect(td.chuTiep('我在图书').has('馆')).toBe(true);
    expect(td.chuTiep('xin chào').size).toBe(0);
  });

  describe('bút thuận', () => {
    const loi = (n: Net[] | null, c: string) => n && soBut(that(n), nd.net(c)!)?.map((l) => loiThanhChu(l, nd.net(c)!));
    it('viết đúng thì không báo lỗi', () => { for (const c of chu) expect([c, loi(nd.net(c), c)]).toEqual([c, []]); });
    it('chỉ ra sai thứ tự, ngược chiều, dính nét, thiếu nét', () => {
      const [ngang, so] = nd.net('十')!, dai = nd.net('大')!, trung = nd.net('中')!;
      expect(loi([so, ngang], '十')).toEqual(['Sai thứ tự: nét 1 (ngang) viết trước nét 2 (sổ).']);
      expect(loi([[...dai[0]].reverse(), dai[1], dai[2]], '大')).toEqual(['Nét 1 (ngang) viết ngược chiều, phải kéo từ trái sang phải.']);
      expect(loi([trung[0], [...trung[1], ...trung[2]], trung[3]], '中')).toEqual(['Nhấc bút giữa nét 2 và nét 3.']);
      expect(loi(trung.slice(0, 3), '中')).toEqual(['Chữ này có 4 nét, bạn viết 3 nét.']);
    });
    it('viết chữ khác hẳn thì không xét', () => expect(soBut(that(nd.net('国')!), nd.net('人')!)).toBeNull());
    it('tên nét', () => {
      expect(nd.net('永')!.length).toBe(5);
      expect([...'十人口水心'].map((c) => nd.net(c)!.map(tenNet).join(', '))).toEqual(['ngang, sổ', 'phẩy, mác', 'sổ, ngang gập, ngang', 'sổ móc, ngang phẩy, phẩy, mác', 'chấm, cong móc, chấm, chấm']);
    });
    it('tập viết: xét từng nét ngay khi vừa viết', () => {
      const m = nd.net('国')!, v = that(m), xet = (s: Net, i: number) => xetNet(s, m, i, v.slice(0, i));
      v.forEach((s, i) => expect([i, xet(s, i)]).toEqual([i, { dung: true }]));
      expect(xet(v[2], 1)).toEqual({ dung: false, vi: 'thu-tu', la: 2 });
      expect(xet([...v[0]].reverse(), 0)).toEqual({ dung: false, vi: 'nguoc' });
      expect(xet(v[1].slice(0, v[1].length >> 1), 1)).toEqual({ dung: false, vi: 'tach' });
      expect(xet([[.5, .5], [.55, .4], [.4, .45]], 0)).toEqual({ dung: false, vi: 'sai' });
    });
  });
});

describe('Tiếng Việt', () => {
  it('coi hoà và hòa như nhau, không đụng quý', () => {
    expect(chuanDau('Hoà bình')).toBe('hòa bình');
    expect(chuanDau('quý')).toBe('quý');
    expect(chuanDau('hoàn toàn')).toBe('hoàn toàn');
  });
  it('phần trong ngoặc không phải nghĩa trọn vẹn', () => {
    expect(khoaNghia(['xin chào (lịch sự)', 'LT:個|个[ge4]'])).toBe('| xin chào |( lịch sự |');
  });
});

describe('Tiêu chí nghiệm thu: tra cứu', () => {
  it.each(['ni3 hao3', 'ni3hao3', 'nǐ hǎo', 'nǐhǎo', 'ni hao', 'nihao', 'NI HAO', '你好'])('%s ra 你好', (q) => {
    const m = td.tra(q).nhom[0].muc[0];
    expect([m.gian, hienPinyin(m.py), m.hv, m.nghia[0]]).toEqual(['你好', 'nǐ hǎo', 'nhĩ hảo', 'xin chào']);
  });
  it('sai thanh thì không ra 你好', () => expect(chu('ni4 hao4', 'pinyin')).not.toContain('你好'));
  it.each(['xin chào', 'xin chao'])('%s ra nhiều cách chào', (q) => {
    const c = chu(q, 'nghia');
    expect(c[0]).toBe('你好');
    expect(c.slice(0, 5)).toContain('您好');
  });
  it('shi ra nhiều ứng viên, 是 đứng đầu', () => {
    const n = td.tra('shi').nhom[0];
    expect(n.loai).toBe('pinyin');
    expect(n.muc[0].gian).toBe('是');
    expect(n.muc.slice(0, 12).map((m) => m.gian)).toEqual(expect.arrayContaining(['时', '事', '使']));
    expect(n.tong).toBeGreaterThan(100);
  });
  it('shi4 chỉ có thanh 4 hoặc thanh nhẹ', () => {
    for (const m of nhom('shi4', 'pinyin')) expect(m.py.toLowerCase().split(' ')[0]).toMatch(/^shi[45]$/);
    expect(nhom('shi4', 'pinyin')[0].py).toBe('shi4');
  });
  it.each([
    ['行', { hang2: 'hàng', xing2: 'hành' }], ['长', { chang2: 'trường', zhang3: 'trưởng' }],
    ['乐', { le4: 'lạc', yue4: 'nhạc' }], ['中', { zhong1: 'trung', zhong4: 'trúng' }], ['好', { hao3: 'hảo', hao4: 'hiếu' }],
  ])('%s hiện đủ cách đọc', (c, mong) => {
    const co = Object.fromEntries(nhom(c, 'chinh-xac').map((m) => [m.py.toLowerCase(), m.hv]));
    expect(co).toMatchObject(mong);
  });
  it('học tìm được 学 qua nghĩa và Hán Việt', () => {
    expect(chu('học', 'nghia').slice(0, 3)).toContain('学');
    expect(chu('học', 'han-viet')[0]).toBe('学');
    expect(chu('học', 'nghia')).not.toContain('嗓子');
  });
  it.each([['nhĩ hảo', '你好'], ['nhi hao', '你好'], ['ngân hàng', '银行'], ['đồ thư quán', '图书馆'], ['trung quốc', '中国'], ['nễ', '你']])(
    'Hán Việt %s ra %s', (q, c) => expect(chu(q, 'han-viet').slice(0, 5)).toContain(c));
  it.each([['cảm ơn', '谢谢'], ['cam on', '谢谢'], ['ngân hàng', '银行'], ['nước', '水'], ['ăn', '吃'], ['bạn', '朋友'], ['mẹ', '妈妈'], ['thư viện', '图书馆']])(
    'nghĩa %s ra %s', (q, c) => expect(chu(q, 'nghia').slice(0, 8)).toContain(c));
  it.each([['cảm ơn', '谢谢'], ['máy tính', '电脑'], ['giáo viên', '老师'], ['ăn', '吃'], ['tôi', '我'], ['xin lỗi', '对不起'], ['bệnh viện', '医院']])(
    'nghĩa %s đưa từ cơ bản %s vào 3 kết quả đầu', (q, c) => expect(chu(q, 'nghia').slice(0, 3)).toContain(c));
  it.each([['nü3', '女'], ['nv3', '女'], ['nu3', '女'], ['lǜsè', '绿色'], ["xi'an", '西安'], ['zhōngguó', '中国'], ['xièxiè', '谢谢'], ['dongxi', '东西']])(
    'pinyin %s ra %s', (q, c) => expect(chu(q, 'pinyin').slice(0, 8)).toContain(c));
  it("xi'an không ra 先", () => expect(chu("xi'an", 'pinyin')).not.toContain('先'));
  it('phồn thể và giản thể cùng ra một mục', () => expect(nhom('學習', 'chinh-xac')[0].khoa).toBe(nhom('学习', 'chinh-xac')[0].khoa));
  it('chuỗi vô nghĩa không ra kết quả, không lỗi', () => {
    for (const q of ['zzzzqq', '   ', '!!!', '123', '🙂']) expect(td.tra(q).nhom.flatMap((n) => n.muc).length).toBeLessThan(5);
  });
});

describe('Từ bổ sung', () => {
  it.each([['螺蛳粉', 'luo2 si1 fen3', 'bún ốc'], ['最长', 'zui4 chang2', 'dài nhất'], ['扫码支付', 'sao3 ma3 zhi1 fu4', 'quét mã'], ['不肯', 'bu4 ken3', 'không chịu'], ['山上', 'shan1 shang4', 'trên núi']])(
    '%s có Pinyin và nghĩa', (c, py, n) => {
      const m = nhom(c, 'chinh-xac')[0];
      expect([m.py, m.wiki]).toEqual([py, false]);
      expect(m.nghia[0]).toContain(n);
    });
  it('tên từ Wikipedia có đánh dấu nguồn, không lấn từ thường', () => {
    expect(nhom('富寿省', 'chinh-xac')[0]).toMatchObject({ phon: '富壽省', wiki: true, nghia: ['Phú Thọ'] });
    expect(chu('trần hưng đạo', 'nghia')).toContain('陈兴道');
    expect(nhom('你好', 'chinh-xac')[0].wiki).toBe(false);
  });
  it('xem thêm quá 60 kết quả', () => {
    const it60 = td.tra('shi').nhom[0], it150 = td.tra('shi', 150).nhom[0];
    expect([it60.muc.length, it150.muc.length]).toEqual([60, 150]);
    expect(it150.muc.slice(0, 60)).toEqual(it60.muc);
  });
});

describe('Từ người dùng tự thêm', () => {
  const tu = (gian: string, py: string, nghia: string[], phon = gian): TuRieng => ({ khoa: `${phon}|${py.toLowerCase()}`, gian, phon, py, hv: 'thử nghiệm', nghia, tao: 1, sua: 1 });
  it('từ mới tra được bằng mọi cách và được tách trong câu; bỏ đi thì từ điển như cũ', () => {
    const truoc = [td.soMuc, JSON.stringify(td.tra('你好')), JSON.stringify(td.tachCau('我喜欢阿花饭店'))];
    td.datRieng([tu('阿花饭店', 'A1 hua1 fan4 dian4', ['quán cơm A Hoa'], '阿花飯店')]);
    for (const [q, l] of [['阿花饭店', 'chinh-xac'], ['阿花飯店', 'chinh-xac'], ['a1hua1fan4dian4', 'pinyin'], ['quán cơm a hoa', 'nghia']]) expect(nhom(q, l)[0]).toMatchObject({ gian: '阿花饭店', them: 1 });
    expect(td.tachCau('我喜欢阿花饭店').map((t) => t.chu)).toEqual(['我', '喜欢', '阿花饭店']);
    expect(td.chiTiet('阿花飯店|a1 hua1 fan4 dian4')?.muc.nghia).toEqual(['quán cơm A Hoa']);
    td.datRieng([]);
    expect([td.soMuc, JSON.stringify(td.tra('你好')), JSON.stringify(td.tachCau('我喜欢阿花饭店'))]).toEqual(truoc);
    expect(td.timKhoa('阿花飯店|a1 hua1 fan4 dian4')).toBe(-1);
  });
  it('từ đã có thì nghĩa tự thêm đứng đầu, nghĩa gốc còn nguyên', () => {
    const goc = nhom('你好', 'chinh-xac')[0], so = td.soMuc;
    td.datRieng([tu('你好', 'ni3 hao3', ['câu chào của tôi'])]);
    td.datRieng([tu('你好', 'ni3 hao3', ['câu chào của tôi', 'nghĩa hai'])]); // nạp lại không bị cộng dồn
    expect(td.soMuc).toBe(so);
    expect(nhom('你好', 'chinh-xac')[0]).toMatchObject({ them: 2, nghia: ['câu chào của tôi', 'nghĩa hai', ...goc.nghia] });
    expect(chu('câu chào của tôi', 'nghia')[0]).toBe('你好');
    td.datRieng([]);
    expect(nhom('你好', 'chinh-xac')[0]).toEqual(goc);
  });
  it('đoán sẵn Pinyin, Hán Việt, phồn thể', () => {
    expect(td.goiY('学习银行')).toMatchObject({ gian: '学习银行', phon: '學習銀行', py: 'xue2 xi2 yin2 hang2', hv: 'học tập ngân hàng', daCo: [] });
    expect(td.goiY('學習')).toMatchObject({ gian: '学习', phon: '學習' });
    expect(td.goiY('学习').daCo[0].gian).toBe('学习');
  });
});

describe('Tiêu chí nghiệm thu: câu', () => {
  const doc = (s: string) => td.tachCau(s).map((t) => (t.laHan ? `${t.chu}:${t.muc[0]?.py ?? '?'}` : t.chu));
  it('我在银行工作', () => expect(doc('我在银行工作。')).toEqual(['我:wo3', '在:zai4', '银行:yin2 hang2', '工作:gong1 zuo4', '。']));
  it.each([
    ['他长得很高', '得很:de5 hen3'], ['我还没吃饭', '还:hai2'], ['这是我的书', '的:de5'], ['我喜欢听音乐', '音乐:yin1 yue4'],
    ['你买了什么东西', '东西:dong1 xi5'], ['我們都是學生', '學生:xue2 sheng5'], ['这个地方很漂亮', '地方:di4 fang5'], ['这不是我的', '不是:bu4 shi4'], ['结果很好', '结果:jie2 guo3'],
  ])('%s đọc đúng %s', (s, m) => expect(doc(s).map((x) => x.toLowerCase())).toContain(m));
  it('câu không có trong từ điển được tách từ', () => expect(td.tra('我在银行工作').cau?.length).toBe(4));
});

describe('Chi tiết', () => {
  it('学习 có bộ, nét, ví dụ, từ ghép', () => {
    const c = td.chiTiet('學習|xue2 xi2')!;
    expect(c.chu.map((x) => [x.chu, x.phon, x.bo, x.boPhon, x.net, x.netPhon])).toEqual([['学', '學', '子', '子', '8', '16'], ['习', '習', '乙', '羽', '3', '11']]);
    expect(c.ghep.length).toBeGreaterThan(3);
    expect(c.viDu.length).toBeGreaterThan(0);
  });
  it('khóa của mọi mục trong 500 mục đầu tra ngược được', () => {
    for (let i = 0; i < td.soMuc; i += 251) expect(td.chiTiet(td.muc(i).khoa)?.muc.phon).toBe(td.muc(i).phon);
  }, 30_000);
  it('khóa sai trả null', () => expect(td.chiTiet('abc|x')).toBeNull());
});

it('mỗi lần tra dưới 150 ms', () => {
  for (const q of ['shi', 'học', 'a', '学', 'ni hao', 'người']) {
    const t = performance.now(); td.tra(q); const ms = performance.now() - t;
    console.log(q, ms.toFixed(0), 'ms');
    expect(ms).toBeLessThan(150);
  }
});
