import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Net = [number, number][];
// Nét viết tay phác theo mắt, tọa độ 0..1, đúng thứ tự nét
const CHU: Record<string, Net[]> = {
  十: [[[.15, .48], [.5, .47], [.86, .46]], [[.5, .12], [.51, .5], [.5, .9]]],
  人: [[[.52, .12], [.46, .45], [.14, .88]], [[.47, .4], [.62, .66], [.9, .88]]],
  中: [[[.22, .3], [.24, .62]], [[.22, .3], [.78, .28], [.75, .6]], [[.25, .6], [.75, .58]], [[.5, .08], [.5, .94]]],
  大: [[[.14, .4], [.5, .37], [.86, .36]], [[.5, .1], [.46, .5], [.14, .9]], [[.48, .42], [.65, .7], [.9, .9]]],
  国: [[[.15, .12], [.16, .9]], [[.15, .12], [.85, .1], [.85, .92]], [[.3, .3], [.7, .29]], [[.33, .48], [.67, .47]], [[.5, .3], [.5, .7]], [[.28, .71], [.73, .7]], [[.58, .55], [.66, .63]], [[.16, .88], [.85, .87]]],
};

const loi: string[] = [];
test.beforeEach(({ page }) => {
  loi.length = 0;
  page.on('pageerror', (e) => loi.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') loi.push(m.text()); });
});
test.afterEach(() => { expect(loi).toEqual([]); });

const mo = async (page: Page, d = '/') => { await page.goto(d); await expect(page.getByLabel('Tra từ', { exact: true })).toBeVisible({ timeout: 15_000 }); };
const tim = (page: Page, q: string) => page.getByLabel('Tra từ', { exact: true }).fill(q);

for (const q of ['ni3 hao3', 'nǐ hǎo', 'ni hao', '你好', 'xin chào']) {
  test(`tra "${q}"`, async ({ page }) => {
    await mo(page);
    await tim(page, q);
    const ct = page.getByRole('article', { name: 'Chi tiết 你好' });
    await expect(ct).toBeVisible();
    await expect(ct).toContainText('nǐ hǎo');
    await expect(ct).toContainText('nhĩ hảo');
    await expect(ct).toContainText('xin chào');
    await expect(ct).toContainText('Dịch máy, chưa xác minh');
  });
}

test('câu tiếng Trung được tách từ, đổi được cách đọc', async ({ page }) => {
  await mo(page);
  await page.goto('/#/cau');
  await page.getByLabel('Dán câu hoặc đoạn văn').fill('我在银行工作，他长得很高。');
  await expect(page.getByRole('button', { name: /yín háng/ })).toBeVisible();
  await page.getByRole('button', { name: /长/ }).click();
  await expect(page.getByText('Dịch máy, chưa xác minh')).toBeVisible();
  await page.getByRole('radio', { name: 'Chọn cách đọc cháng' }).check();
  await expect(page.getByRole('button', { name: /cháng/ })).toBeVisible();
});

test('viết tay bằng chuột: nhận chữ, bỏ nét, ghép thành từ', async ({ page }) => {
  await mo(page);
  await page.getByRole('button', { name: 'Viết tay' }).click();
  const bang = page.getByLabel('Vùng viết chữ Hán');
  await bang.scrollIntoViewIfNeeded();
  const viet = async (ds: Net[]) => {
    const r = (await bang.boundingBox())!;
    for (const n of ds) {
      await page.mouse.move(r.x + n[0][0] * r.width, r.y + n[0][1] * r.height);
      await page.mouse.down();
      for (const [x, y] of n.slice(1)) await page.mouse.move(r.x + x * r.width, r.y + y * r.height, { steps: 8 });
      await page.mouse.up();
    }
  };
  const vung = page.getByRole('region', { name: 'Bảng viết tay' });
  for (const [c, ds] of Object.entries(CHU)) {
    await viet(ds);
    const goi = await vung.locator('button[lang]').allTextContents();
    console.log(`viết ${c}: hạng ${goi.indexOf(c) + 1} trong ${goi.join('')}`);
    expect(goi).toContain(c);
    await page.getByRole('button', { name: 'Xóa bảng' }).click();
  }
  await viet(CHU['十']);
  await page.getByRole('button', { name: 'Bỏ nét cuối' }).click();
  await expect(vung.locator('button[lang]').first()).toHaveText('一');
  await page.getByRole('button', { name: 'Xóa bảng' }).click();
  for (const c of ['中', '国']) { await viet(CHU[c]); await vung.getByRole('button', { name: c, exact: true }).click(); }
  await expect(page.getByLabel('Tra từ', { exact: true })).toHaveValue('中国');
  await expect(page.getByRole('article', { name: 'Chi tiết 中国' })).toContainText('Trung Quốc');
});

test('viết tay bằng ngón tay trên điện thoại, trang không bị cuộn', async ({ browser }) => {
  const cx = await browser.newContext({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const page = await cx.newPage();
  await mo(page);
  await page.getByRole('button', { name: 'Viết tay' }).tap();
  const r = (await page.getByLabel('Vùng viết chữ Hán').boundingBox())!;
  const cuon = await page.evaluate(() => scrollY);
  const cdp = await cx.newCDPSession(page);
  for (const n of CHU['大']) {
    const p = n.flatMap(([x, y], i) => (i ? [.25, .5, .75, 1].map((t) => [n[i - 1][0] + (x - n[i - 1][0]) * t, n[i - 1][1] + (y - n[i - 1][1]) * t]) : [[x, y]]));
    const td = ([x, y]: number[]) => [{ x: r.x + x * r.width, y: r.y + y * r.height }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: td(p[0]) });
    for (const d of p.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: td(d) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await page.getByRole('region', { name: 'Bảng viết tay' }).getByRole('button', { name: '大', exact: true }).tap();
  await expect(page.getByLabel('Tra từ', { exact: true })).toHaveValue('大');
  expect(await page.evaluate(() => scrollY)).toBe(cuon);
  await cx.close();
});

for (const [ten, width, height] of [['dọc', 375, 700], ['ngang', 700, 375], ['ngang thấp', 640, 300], ['máy tính', 1440, 900]] as const) {
  test(`bảng viết mở rộng hết màn hình, ${ten}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await mo(page);
    await page.getByRole('button', { name: 'Viết tay' }).click();
    const vung = page.getByRole('region', { name: 'Bảng viết tay' });
    const bang = page.getByLabel('Vùng viết chữ Hán');
    const nho = (await bang.boundingBox())!;
    await vung.getByRole('button', { name: 'Mở rộng' }).click();
    await page.waitForTimeout(250);
    expect(await vung.boundingBox()).toEqual({ x: 0, y: 0, width, height });
    const r = (await bang.boundingBox())!;
    expect(r.width * r.height).toBeGreaterThan(nho.width * nho.height * 1.3);
    for (const t of ['Thu nhỏ', 'Bỏ nét cuối', 'Xóa bảng']) await expect(vung.getByRole('button', { name: t })).toBeInViewport({ ratio: 1 });

    // Viết trong một ô vuông đặt ở vị trí và cỡ bất kỳ
    const viet = async (ds: Net[], x0: number, y0: number, canh: number) => {
      for (const n of ds) {
        await page.mouse.move(x0 + n[0][0] * canh, y0 + n[0][1] * canh);
        await page.mouse.down();
        for (const [x, y] of n.slice(1)) await page.mouse.move(x0 + x * canh, y0 + y * canh, { steps: 8 });
        await page.mouse.up();
      }
    };
    const canh = Math.min(r.width, r.height);
    const goc = [r.x + r.width - canh * .4, r.y + r.height - canh * .4, canh * .4] as const;
    await viet(CHU['国'], ...goc); // chữ nhỏ, sát góc dưới bên phải, ngoài ô lưới
    await expect(vung.getByRole('button', { name: '国', exact: true })).toBeVisible();
    expect(await bang.boundingBox()).toEqual(r);
    if (width > height) expect(width - r.width).toBeLessThan(185); // quay ngang: cột chữ hẹp, còn lại là ô viết
    for (const b of await vung.locator('button[lang]').all()) await expect(b).toBeInViewport({ ratio: .99 });
    await page.screenshot({ path: `test-results/anh/mo-rong-${width}.png` });

    // Thu nhỏ vẫn còn chữ đang viết, nét nằm trọn trong bảng, viết tiếp được
    await page.keyboard.press('Escape');
    await expect(vung.getByRole('button', { name: 'Mở rộng' })).toBeFocused();
    await expect(vung.getByRole('button', { name: '国', exact: true })).toBeVisible();
    await page.screenshot({ path: `test-results/anh/thu-nho-${width}.png` });
    await vung.getByRole('button', { name: 'Bỏ nét cuối' }).click();
    await vung.getByRole('button', { name: 'Mở rộng' }).click();
    await vung.getByRole('button', { name: 'Xóa bảng' }).click();

    // Chọn chữ rồi viết tiếp mà không phải thu bảng
    for (const c of ['中', '国']) {
      await viet(CHU[c], r.x + (r.width - canh) / 2, r.y + (r.height - canh) / 2, canh);
      await vung.getByRole('button', { name: c, exact: true }).click();
    }
    await expect(vung.getByLabel('Ô tra')).toHaveText('中国');
    await vung.getByRole('button', { name: 'Thu nhỏ' }).click();
    await expect(page.getByLabel('Tra từ', { exact: true })).toHaveValue('中国');
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
  });
}

test('viết ngang khi điện thoại khóa xoay, rồi xoay máy thật', async ({ browser }) => {
  const cx = await browser.newContext({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const page = await cx.newPage();
  await mo(page);
  await page.getByRole('button', { name: 'Viết tay' }).tap();
  const vung = page.getByRole('region', { name: 'Bảng viết tay' });
  const bang = page.getByLabel('Vùng viết chữ Hán');
  await vung.getByRole('button', { name: 'Mở rộng' }).tap();
  await vung.getByRole('button', { name: 'Xoay ngang' }).tap();
  await vung.getByRole('button', { name: 'Thu nhỏ' }).tap();
  await page.screenshot({ path: 'test-results/anh/nut-viet-ngang.png', fullPage: true });
  await vung.getByRole('button', { name: 'Viết ngang' }).tap(); // vào thẳng từ bảng thường
  await page.waitForTimeout(250);
  const k = (await vung.boundingBox())!;
  for (const [a, b] of [[k.x, 0], [k.y, 0], [k.width, 375], [k.height, 700]]) expect(a).toBeCloseTo(b, 0);
  expect(700 - (await bang.boundingBox())!.height).toBeLessThan(185);
  for (const t of ['Xoay dọc', 'Thu nhỏ', 'Bỏ nét cuối', 'Xóa bảng']) await expect(vung.getByRole('button', { name: t })).toBeInViewport({ ratio: .99 });

  // Người viết cầm máy ngang: trái sang phải của chữ là trên xuống dưới của màn hình
  const cdp = await cx.newCDPSession(page);
  const viet = async (ds: Net[]) => {
    const r = (await bang.boundingBox())!;
    const canh = Math.min(r.width, r.height);
    const td = ([x, y]: number[]) => [{ x: r.x + r.width / 2 - (y - .5) * canh, y: r.y + r.height / 2 + (x - .5) * canh }];
    for (const n of ds) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: td(n[0]) });
      for (const [i, [x, y]] of n.slice(1).entries()) for (const t of [.25, .5, .75, 1])
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: td([n[i][0] + (x - n[i][0]) * t, n[i][1] + (y - n[i][1]) * t]) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  };
  await viet(CHU['中']);
  await expect(vung.locator('button[lang]').first()).toHaveText('中');
  await vung.getByRole('button', { name: '中', exact: true }).tap();
  await viet(CHU['国']);
  await expect(vung.locator('button[lang]').first()).toHaveText('国');
  await page.screenshot({ path: 'test-results/anh/xoay-khoa.png' });

  // Máy tự xoay thì không xoay chồng thêm lần nữa, chữ đang viết còn nguyên
  await page.setViewportSize({ width: 700, height: 375 });
  await expect(vung.getByRole('button', { name: 'Xoay dọc' })).toHaveCount(0);
  await expect.poll(() => vung.boundingBox()).toEqual({ x: 0, y: 0, width: 700, height: 375 });
  await page.screenshot({ path: 'test-results/anh/xoay-may.png' });
  await page.setViewportSize({ width: 375, height: 700 });
  await vung.getByRole('button', { name: 'Xoay dọc' }).tap();
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'test-results/anh/xoay-doc.png' });
  await vung.getByRole('button', { name: '国', exact: true }).tap();
  await expect(vung.getByLabel('Ô tra')).toHaveText('中国');
  await cx.close();
});

test('lưu, ghi chú, mở lại, xuất, xóa, nhập', async ({ page }) => {
  await mo(page, '/#/tra?q=学习');
  await page.getByRole('button', { name: 'Lưu từ' }).click();
  await page.getByLabel('Ghi chú', { exact: true }).fill('Ghi chú <b>thử</b>');
  await page.getByLabel(/Nhãn/).fill('bài 1, bài 1, trường học');
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.getByText('Đã lưu ghi chú.')).toBeVisible();
  await page.goto('/#/so-tay');
  await page.reload();
  const ds = page.getByRole('main').getByRole('listitem');
  await expect(ds).toHaveCount(1);
  await expect(ds).toContainText('Ghi chú <b>thử</b>');
  await expect(ds).toContainText('#bài 1 #trường học');
  await expect(page.getByText('Dịch máy, chưa xác minh')).toBeVisible();
  const [tai] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất tệp sao lưu' }).click()]);
  const tep = await tai.path();
  expect(JSON.parse(readFileSync(tep, 'utf8')).tu).toHaveLength(1);
  await page.getByLabel('Tệp sao lưu').setInputFiles(tep);
  await expect(page.getByRole('status')).toContainText('0 từ mới, 0 từ cập nhật, 1 giữ nguyên');
  await expect(ds).toHaveCount(1);
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Xóa 学习 khỏi sổ tay' }).click();
  await expect(ds).toHaveCount(0);
  await page.getByLabel('Tệp sao lưu').setInputFiles(tep);
  await expect(ds).toHaveCount(1);
  await expect(ds).toContainText('Ghi chú <b>thử</b>');
  await page.getByLabel('Tệp sao lưu').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByRole('status')).toContainText('không phải bản sao lưu');
});

test('tự thêm từ: điền sẵn, báo lỗi, tra, sửa, sao lưu, xóa', async ({ page }) => {
  await mo(page);
  await tim(page, '阿花饭店');
  await page.getByRole('link', { name: 'Thêm “阿花饭店” vào từ điển' }).click();
  await expect(page.getByLabel('Pinyin', { exact: true })).toHaveValue('ā huā fàn diàn');
  await expect(page.getByLabel('Phồn thể')).toHaveValue('阿花飯店');
  const them = page.getByRole('button', { name: 'Thêm vào từ điển' });
  await them.click();
  await expect(page.getByRole('alert')).toContainText('ít nhất một nghĩa');
  await page.getByLabel(/^Nghĩa tiếng Việt/).fill('quán cơm A Hoa\nchỗ ăn trưa');
  await page.getByLabel('Pinyin', { exact: true }).fill('a1 hua1 fan4');
  await them.click();
  await expect(page.getByRole('alert')).toContainText('4 chữ nhưng 3 âm tiết');
  await page.getByLabel('Pinyin', { exact: true }).fill('a1 hua1 fan4 dian4');
  await page.screenshot({ path: 'test-results/anh/them-tu.png', fullPage: true });
  await them.click();
  await expect(page.getByRole('status')).toContainText('Đã thêm “阿花饭店”');
  await expect(page.getByRole('heading', { name: 'Từ bạn đã thêm (1)' })).toBeVisible();

  // Tải lại vẫn còn, tra bằng nghĩa tiếng Việt
  await mo(page, '/#/tra');
  await page.reload();
  await tim(page, 'chỗ ăn trưa');
  const ct = page.getByRole('article', { name: 'Chi tiết 阿花饭店' });
  await expect(ct).toContainText('Nghĩa bạn thêm');
  await expect(ct).not.toContainText('Dịch máy');
  await ct.getByRole('link', { name: 'Sửa nghĩa bạn thêm' }).click();
  await page.getByLabel(/^Nghĩa tiếng Việt/).fill('tiệm cơm A Hoa');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(ct).toContainText('tiệm cơm A Hoa');

  // Thêm nghĩa cho từ đã có
  await page.goto('/#/tra?q=你好');
  await page.getByRole('link', { name: 'Thêm nghĩa của bạn' }).click();
  await expect(page.getByLabel('Chữ Hán')).toHaveValue('你好');
  await page.getByLabel(/^Nghĩa tiếng Việt/).fill('câu chào đầu tiên tôi học');
  await them.click();
  const nh = page.getByRole('article', { name: 'Chi tiết 你好' });
  await expect(nh).toContainText('câu chào đầu tiên tôi học');
  await expect(nh).toContainText('xin chào');

  // Sao lưu, xóa hết, nhập lại
  await page.goto('/#/so-tay');
  await expect(page.getByText('2 từ tự thêm')).toBeVisible();
  const [tai] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Xuất tệp sao lưu' }).click()]);
  const tep = await tai.path();
  page.on('dialog', (d) => d.accept());
  await page.getByRole('link', { name: 'Thêm từ của bạn' }).click();
  await page.getByRole('button', { name: 'Xóa 阿花饭店' }).click();
  await page.getByRole('button', { name: 'Xóa 你好' }).click();
  await expect(page.getByText('Chưa có từ nào.')).toBeVisible();
  await page.goto('/#/tra?q=阿花饭店');
  await expect(page.getByRole('link', { name: 'Thêm “阿花饭店” vào từ điển' })).toBeVisible();
  await page.goto('/#/so-tay');
  await page.getByLabel('Tệp sao lưu').setInputFiles(tep);
  await expect(page.getByRole('status')).toContainText('2 từ tự thêm');
  await page.goto('/#/tra?q=阿花饭店');
  await expect(ct).toContainText('tiệm cơm A Hoa');
});

test('xem thêm kết quả vượt quá 60, giữ nguyên bộ lọc', async ({ page }) => {
  await mo(page, '/#/tra?q=shi');
  await page.getByRole('group', { name: 'Lọc kết quả' }).getByRole('button', { name: /^Pinyin/ }).click();
  const hang = page.getByLabel('Kết quả').locator('ul a');
  await expect(hang).toHaveCount(60);
  await page.getByRole('button', { name: 'Xem thêm 60 kết quả' }).click();
  await expect(hang).toHaveCount(120);
  await expect(page.getByRole('button', { name: /^Pinyin/ })).toHaveAttribute('aria-pressed', 'true');
});

test('mất mạng vẫn mở app, tra từ, viết tay và xem sổ tay', async ({ page, context }) => {
  await mo(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0)), { timeout: 15_000 }).toBeGreaterThan(15);
  await context.setOffline(true);
  await mo(page);
  await tim(page, 'cảm ơn');
  await expect(page.getByRole('article', { name: 'Chi tiết 谢谢' })).toBeVisible();
  await page.getByRole('button', { name: 'Viết tay' }).click();
  await expect(page.getByText('Không tải được bộ nhận diện')).toHaveCount(0);
  await page.goto('/#/so-tay');
  await expect(page.getByRole('heading', { name: 'Sổ tay' })).toBeVisible();
});

test('không có giọng tiếng Trung thì tắt nút nghe và có hướng dẫn', async ({ page }) => {
  await page.addInitScript(() => { speechSynthesis.getVoices = () => []; });
  await mo(page, '/#/tra?q=你好');
  await expect(page.getByRole('button', { name: 'Nghe', exact: true })).toBeDisabled();
  await page.goto('/#/cai-dat');
  await expect(page.getByText('chưa có giọng tiếng Trung phổ thông')).toBeVisible();
});

test('có giọng thì gửi đúng chữ, đúng giọng, bỏ qua tiếng Quảng Đông', async ({ page }) => {
  await page.addInitScript(() => {
    const g = (name: string, lang: string) => ({ name, lang, voiceURI: name, localService: true, default: false });
    speechSynthesis.getVoices = () => [g('Quang Dong', 'zh-HK'), g('Dai Loan', 'zh-TW'), g('Pho Thong', 'zh-CN')] as SpeechSynthesisVoice[];
    (window as any).SpeechSynthesisUtterance = class { constructor(public text: string) {} };
    (window as any).daDoc = [];
    speechSynthesis.speak = (u: any) => { (window as any).daDoc.push([u.text, u.voice.name, u.lang]); setTimeout(() => u.onend(), 5); };
  });
  await mo(page, '/#/tra?q=你好');
  await page.getByRole('button', { name: 'Nghe', exact: true }).click();
  expect(await page.evaluate(() => (window as any).daDoc)).toEqual([['你好', 'Pho Thong', 'zh-CN']]);
});

for (const w of [320, 375, 768, 1024, 1440]) {
  test(`rộng ${w}px không cuộn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await mo(page);
    for (const [ten, d] of [['trang-chu', '#/tra'], ['ket-qua', '#/tra?q=shi'], ['chi-tiet', '#/tra?q=行&k=行|xing2'], ['dai', '#/tra?q=图书馆&k=圖書館|tu2 shu1 guan3'], ['cau', '#/cau?v=我在银行工作，他长得很高。不是一个好地方！Hello'], ['so-tay', '#/so-tay'], ['them', '#/them?q=图书馆'], ['cai-dat', '#/cai-dat']]) {
      await page.goto('/' + d);
      await page.waitForTimeout(450);
      const thua = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect.soft(thua, `${ten} ở ${w}px`).toBeLessThanOrEqual(0);
      if (w === 375 || w === 1440) await page.screenshot({ path: `test-results/anh/${w}-${ten}.png` });
    }
    await page.goto('/#/tra');
    await page.getByRole('button', { name: 'Viết tay' }).click();
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if (w === 375) { await page.waitForTimeout(300); await page.screenshot({ path: 'test-results/anh/375-viet-tay.png' }); }
  });
}
