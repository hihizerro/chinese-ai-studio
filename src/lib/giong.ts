import { useEffect, useState } from 'react';

/** Giọng phổ thông thật sự có trên thiết bị. Không tính tiếng Quảng Đông (zh-HK, yue). */
function locGiong(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices()
    .filter((v) => /^(zh|cmn)/i.test(v.lang) && !/HK|MO|yue/i.test(v.lang))
    .sort((a, b) => diem(b) - diem(a));
}
const diem = (v: SpeechSynthesisVoice) => (/CN|Hans/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0);

export type TrangThaiGiong = 'dang-tim' | 'co' | 'khong';

export function useGiong() {
  const [giong, dat] = useState<SpeechSynthesisVoice[]>(locGiong);
  const [het, datHet] = useState(false);
  useEffect(() => {
    if (!('speechSynthesis' in window)) { datHet(true); return; }
    const cap = () => dat(locGiong());
    cap();
    speechSynthesis.addEventListener?.('voiceschanged', cap);
    const t = setTimeout(() => { cap(); datHet(true); }, 2000);
    return () => { clearTimeout(t); speechSynthesis.removeEventListener?.('voiceschanged', cap); };
  }, []);
  const trangThai: TrangThaiGiong = giong.length ? 'co' : het ? 'khong' : 'dang-tim';
  return { giong, trangThai };
}

let luot = 0;
export function dungDoc() {
  luot++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Đọc văn bản. Chia theo câu vì một số giọng tự ngắt khi đoạn quá dài. */
export async function docTo(chu: string, giong: SpeechSynthesisVoice, tocDo: number): Promise<void> {
  dungDoc();
  const toi = luot;
  for (const doan of chu.match(/[^。！？；\n!?;]+[。！？；\n!?;]*/g) ?? []) {
    if (toi !== luot) return;
    await new Promise<void>((xong, hong) => {
      const u = new SpeechSynthesisUtterance(doan);
      u.voice = giong;
      u.lang = giong.lang;
      u.rate = tocDo;
      u.onend = () => xong();
      u.onerror = (e) => (/interrupted|canceled/.test(e.error) ? xong() : hong(new Error(
        e.error === 'network' ? 'Giọng này cần kết nối mạng.' : `Thiết bị không đọc được (${e.error}).`)));
      speechSynthesis.speak(u);
    });
  }
}
