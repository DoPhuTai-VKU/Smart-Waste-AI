import type { WasteCategoryInfo, WasteCategoryKey } from '../types/waste';

export const DEFAULT_WASTE_CATEGORIES: Record<string, WasteCategoryInfo> = {
  'banana-peel': {
    key: 'banana-peel',
    labelVi: 'Vỏ chuối',
    labelEn: 'Banana Peel',
    badgeBg: '#FEF9C3', // yellow-100
    badgeText: '#854D0E', // yellow-800
    badgeBorder: '#FDE047', // yellow-300
    chartColor: '#D4A017',
    binColorName: 'Hữu cơ (Ủ phân)',
    binHex: '#D4A017',
    defaultGuide: 'Thu gom riêng cùng rác hữu cơ; có thể ủ phân vi sinh hoặc phục vụ chăn nuôi.',
    environmentalImpact: 'Vỏ chuối phân hủy nhanh, tạo thành nguồn dinh dưỡng quý giá cho đất.',
  },
  glass: {
    key: 'glass',
    labelVi: 'Thủy tinh',
    labelEn: 'Glass',
    badgeBg: '#ECFDF5', // emerald-50
    badgeText: '#065F46', // emerald-800
    badgeBorder: '#A7F3D0', // emerald-200
    chartColor: '#67C5B5',
    binColorName: 'Tái chế thủy tinh',
    binHex: '#67C5B5',
    defaultGuide: 'Rửa sạch cặn bẩn, bọc và thu gom riêng mảnh vỡ để tránh gây thương tích.',
    environmentalImpact: 'Thủy tinh có thể tái chế vô số lần mà không suy giảm chất lượng.',
  },
  metal: {
    key: 'metal',
    labelVi: 'Kim loại',
    labelEn: 'Metal',
    badgeBg: '#F1F5F9', // slate-100
    badgeText: '#334155', // slate-700
    badgeBorder: '#CBD5E1', // slate-300
    chartColor: '#9CA3AF',
    binColorName: 'Tái chế kim loại',
    binHex: '#9CA3AF',
    defaultGuide: 'Làm sạch lon hoặc hộp thực phẩm; cẩn thận với các cạnh sắc nhọn.',
    environmentalImpact: 'Tái chế kim loại tiết kiệm tới 95% năng lượng so với sản xuất từ quặng.',
  },
  'orange-peel': {
    key: 'orange-peel',
    labelVi: 'Vỏ cam',
    labelEn: 'Orange Peel',
    badgeBg: '#FFEDD5', // orange-100
    badgeText: '#9A3412', // orange-800
    badgeBorder: '#FDBA74', // orange-300
    chartColor: '#F97316',
    binColorName: 'Hữu cơ (Ủ phân)',
    binHex: '#F97316',
    defaultGuide: 'Thu gom cùng rác hữu cơ; bóc bỏ tem dán hoặc bao bì trước khi ủ phân.',
    environmentalImpact: 'Rác vỏ trái cây giúp cải tạo độ mùn và độ ẩm sinh học cho đất.',
  },
  paper: {
    key: 'paper',
    labelVi: 'Giấy / Bìa',
    labelEn: 'Paper',
    badgeBg: '#FEF3C7', // amber-100
    badgeText: '#92400E', // amber-800
    badgeBorder: '#FCD34D', // amber-300
    chartColor: '#C4A484',
    binColorName: 'Tái chế giấy',
    binHex: '#C4A484',
    defaultGuide: 'Giữ giấy khô ráo và phẳng phiu; tách bỏ phần dính dầu mỡ hoặc băng keo nilon.',
    environmentalImpact: 'Tái chế 1 tấn giấy bảo vệ được 17 cây xanh và tiết kiệm 26.000 lít nước.',
  },
  plastic: {
    key: 'plastic',
    labelVi: 'Rác nhựa',
    labelEn: 'Plastic',
    badgeBg: '#EFF6FF', // blue-50
    badgeText: '#1E40AF', // blue-800
    badgeBorder: '#BFDBFE', // blue-200
    chartColor: '#3B82F6',
    binColorName: 'Tái chế nhựa',
    binHex: '#3B82F6',
    defaultGuide: 'Rửa sạch bên trong, để ráo và nén dẹp để giảm thể tích trước khi bỏ vào thùng tái chế.',
    environmentalImpact: 'Rác nhựa mất từ 450 đến 1.000 năm để tự phân hủy trong tự nhiên.',
  },
  styrofoam: {
    key: 'styrofoam',
    labelVi: 'Xốp EPS',
    labelEn: 'Styrofoam',
    badgeBg: '#F8FAFC', // slate-50
    badgeText: '#475569', // slate-600
    badgeBorder: '#E2E8F0', // slate-200
    chartColor: '#E5E7EB',
    binColorName: 'Xốp EPS chuyên biệt',
    binHex: '#94A3B8',
    defaultGuide: 'Giữ sạch và khô; gửi tới điểm thu gom chuyên biệt, không bỏ chung với nhựa tái chế thông thường.',
    environmentalImpact: 'Xốp EPS chiếm thể tích chôn lấp rất lớn và cực kỳ khó phân hủy sinh học.',
  },
};

export const FALLBACK_CATEGORY: WasteCategoryInfo = {
  key: 'other',
  labelVi: 'Khác / Hỗn hợp',
  labelEn: 'Other',
  badgeBg: '#F3E8FF',
  badgeText: '#6B21A8',
  badgeBorder: '#D8B4FE',
  chartColor: '#8B5CF6',
  binColorName: 'Thùng rác chung',
  binHex: '#8B5CF6',
  defaultGuide: 'Vui lòng kiểm tra lại chất liệu hoặc tham vấn đơn vị thu gom địa phương.',
  environmentalImpact: 'Cần phân loại kỹ để tránh ô nhiễm thứ cấp các nguồn rác tái chế.',
};

export function getCategoryInfo(rawKey?: WasteCategoryKey | string): WasteCategoryInfo {
  if (!rawKey) return FALLBACK_CATEGORY;
  const normalized = rawKey.toLowerCase().trim();

  if (DEFAULT_WASTE_CATEGORIES[normalized]) {
    return DEFAULT_WASTE_CATEGORIES[normalized];
  }

  for (const [key, info] of Object.entries(DEFAULT_WASTE_CATEGORIES)) {
    if (
      normalized.includes(key) ||
      normalized.includes(info.labelEn.toLowerCase()) ||
      normalized.includes(info.labelVi.toLowerCase())
    ) {
      return info;
    }
  }

  return {
    ...FALLBACK_CATEGORY,
    key: rawKey,
    labelVi: rawKey,
    labelEn: rawKey,
  };
}
