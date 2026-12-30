export interface Muc {
  khoa: string;
  phon: string;
  gian: string;
  /** Pinyin dạng số, ví dụ "ni3 hao3" */
  py: string;
  hv: string;
  /** Có âm Hán Việt suy từ cách đọc khác vì nguồn không ghi đúng cách đọc này */
  hvSuy: boolean;
  tanSuat: number;
  loai: string[];
  hsk: string[];
  rieng: boolean;
  bienThe: boolean;
  /** Mục lấy từ tên bài Wikipedia, Pinyin do máy suy ra */
  wiki: boolean;
  /** Số nghĩa đầu danh sách do người dùng tự thêm */
  them: number;
  nghia: string[];
}

/** Từ người dùng tự thêm vào từ điển */
export interface TuRieng {
  khoa: string;
  gian: string; phon: string; py: string; hv: string;
  nghia: string[];
  tao: number;
  sua: number;
}

/** Gợi ý điền sẵn khi thêm từ mới */
export interface GoiY { gian: string; phon: string; py: string; hv: string; daCo: Muc[] }

export type LoaiNhom = 'chinh-xac' | 'ghep' | 'pinyin' | 'han-viet' | 'nghia';
export interface Nhom { loai: LoaiNhom; tong: number; muc: Muc[] }

export interface TuTrongCau {
  chu: string;
  laHan: boolean;
  /** Các mục ứng viên, mục đầu là cách đọc được chọn */
  muc: Muc[];
  nhieuCachDoc: boolean;
}

export interface KetQuaTra { nhom: Nhom[]; cau: TuTrongCau[] | null }

export interface ThongTinChu {
  chu: string;
  phon: string;
  py: string;
  bo: string;
  boHV: string;
  /** Bộ thủ của dạng phồn thể (có thể khác dạng giản thể) */
  boPhon: string;
  net: string;
  netPhon: string;
  am: { py: string; hv: string[] }[];
  muc: Muc | null;
}

export interface CauViDu { id: string; trung: string; viet: string[] }

export interface ChiTiet {
  muc: Muc;
  cachDocKhac: Muc[];
  chu: ThongTinChu[];
  ghep: Muc[];
  tongGhep: number;
  viDu: CauViDu[];
}
