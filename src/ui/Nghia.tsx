import { Fragment, type ReactNode } from 'react';
import { hienPinyin } from '../lib/pinyin';
import { duong, useApp } from './chung';

const HAN = '[\\p{Script=Han}·，]+';
const RE = new RegExp(`(${HAN})(?:\\|(${HAN}))?(?:\\[([^\\]]+)\\])?|\\[([^\\]]+)\\]`, 'gu');
const sua = (py: string) => hienPinyin(py.replace(/u:/g, 'ü'));

/** Đổi tham chiếu "學習|学习[xue2 xi2]" trong nghĩa thành liên kết tra tiếp. */
export function VanBanNghia({ s }: { s: string }) {
  const { cd } = useApp();
  const ra: ReactNode[] = [];
  let vt = 0;
  for (const m of s.matchAll(RE)) {
    ra.push(<Fragment key={vt}>{s.slice(vt, m.index)}</Fragment>);
    vt = m.index + m[0].length;
    if (m[4]) { ra.push(<Fragment key={'p' + vt}>[{sua(m[4])}]</Fragment>); continue; }
    const chu = cd.chu === 'gian' ? m[2] ?? m[1] : m[1];
    ra.push(
      <a key={'a' + vt} href={duong('tra', { q: chu })} className="text-ngoc underline decoration-1 underline-offset-3">
        <span lang="zh-Hans">{chu}</span>{m[3] && ` (${sua(m[3])})`}
      </a>);
  }
  ra.push(<Fragment key="cuoi">{s.slice(vt)}</Fragment>);
  return <>{ra}</>;
}

/** Bản chữ thuần để hiện trong danh sách, sổ tay và khi sao chép. */
export const nghiaGon = (nghia: string[]) =>
  nghia.filter((n) => !n.startsWith('LT:'))
    .map((n) => n.replace(new RegExp(`(${HAN})\\|(${HAN})`, 'gu'), '$2').replace(/\[([^\]]+)\]/g, (_, p: string) => ` (${sua(p)})`));
