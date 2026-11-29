import type { DashboardStatsResponse, HistoryItem, PredictionResponse } from '../types/waste';

export const INITIAL_MOCK_HISTORY: HistoryItem[] = [
  {
    id: 101,
    original_image_url: 'https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Chai nhựa PET',
    category: 'plastic',
    confidence: 0.96,
    created_at: '2026-11-29 09:15:30',
    treatment_guide: 'Làm sạch, để khô và phân loại theo khả năng thu gom tại địa phương.',
    predictions: [
      {
        id: 'det-1',
        label: 'plastic',
        category: 'plastic',
        confidence: 0.96,
        bbox: [110, 60, 390, 480],
        treatment_guide: 'Làm sạch, để khô và phân loại theo khả năng thu gom tại địa phương.',
      },
    ],
  },
  {
    id: 102,
    original_image_url: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Thùng carton',
    category: 'paper',
    confidence: 0.94,
    created_at: '2026-11-29 08:40:12',
    treatment_guide: 'Giữ khô và sạch; tách phần dính dầu hoặc vật liệu khác.',
    predictions: [
      {
        id: 'det-2',
        label: 'paper',
        category: 'paper',
        confidence: 0.94,
        bbox: [80, 50, 440, 420],
        treatment_guide: 'Giữ khô và sạch; tách phần dính dầu hoặc vật liệu khác.',
      },
    ],
  },
  {
    id: 103,
    original_image_url: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Lon nhôm đồ uống',
    category: 'metal',
    confidence: 0.98,
    created_at: '2026-11-28 17:30:45',
    treatment_guide: 'Làm sạch lon, hộp; chú ý cạnh sắc.',
    predictions: [
      {
        id: 'det-3',
        label: 'metal',
        category: 'metal',
        confidence: 0.98,
        bbox: [120, 90, 360, 470],
        treatment_guide: 'Làm sạch lon, hộp; chú ý cạnh sắc.',
      },
    ],
  },
  {
    id: 104,
    original_image_url: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Vỏ chuối chín',
    category: 'banana-peel',
    confidence: 0.92,
    created_at: '2026-11-28 14:10:00',
    treatment_guide: 'Thu gom riêng cùng rác hữu cơ; có thể ủ phân nếu phù hợp.',
    predictions: [
      {
        id: 'det-4',
        label: 'banana-peel',
        category: 'banana-peel',
        confidence: 0.92,
        bbox: [70, 110, 420, 390],
        treatment_guide: 'Thu gom riêng cùng rác hữu cơ; có thể ủ phân nếu phù hợp.',
      },
    ],
  },
  {
    id: 105,
    original_image_url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Chai thủy tinh đồ uống',
    category: 'glass',
    confidence: 0.95,
    created_at: '2026-11-27 19:40:22',
    treatment_guide: 'Rửa sạch; bọc và thu gom riêng mảnh vỡ.',
    predictions: [
      {
        id: 'det-5',
        label: 'glass',
        category: 'glass',
        confidence: 0.95,
        bbox: [140, 70, 370, 500],
        treatment_guide: 'Rửa sạch; bọc và thu gom riêng mảnh vỡ.',
      },
    ],
  },
  {
    id: 106,
    original_image_url: 'https://images.unsplash.com/photo-1618897996318-5a901fa6ca71?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1618897996318-5a901fa6ca71?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Vỏ cam sành',
    category: 'orange-peel',
    confidence: 0.89,
    created_at: '2026-11-27 11:15:30',
    treatment_guide: 'Thu gom cùng rác hữu cơ; bỏ tem, bao bì trước khi ủ phân.',
    predictions: [
      {
        id: 'det-6',
        label: 'orange-peel',
        category: 'orange-peel',
        confidence: 0.89,
        bbox: [100, 80, 380, 420],
        treatment_guide: 'Thu gom cùng rác hữu cơ; bỏ tem, bao bì trước khi ủ phân.',
      },
    ],
  },
  {
    id: 107,
    original_image_url: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=600&q=80',
    processed_image_url: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=600&q=80',
    primary_label: 'Hộp xốp thực phẩm',
    category: 'styrofoam',
    confidence: 0.91,
    created_at: '2026-11-26 15:50:00',
    treatment_guide: 'Giữ sạch, khô; kiểm tra điểm thu gom chuyên biệt, không mặc định bỏ chung với nhựa tái chế.',
    predictions: [
      {
        id: 'det-7',
        label: 'styrofoam',
        category: 'styrofoam',
        confidence: 0.91,
        bbox: [90, 90, 410, 430],
        treatment_guide: 'Giữ sạch, khô; kiểm tra điểm thu gom chuyên biệt.',
      },
    ],
  },
];

export const INITIAL_MOCK_DASHBOARD_STATS: DashboardStatsResponse = {
  total_scans: 1250,
  most_common_type: 'Nhựa (Plastic)',
  average_confidence: 94.6,
  today_scans: 35,
  category_counts: [
    { category: 'Nhựa', categoryKey: 'plastic', count: 480, percentage: 38, color: '#3B82F6' },
    { category: 'Giấy', categoryKey: 'paper', count: 290, percentage: 23, color: '#C4A484' },
    { category: 'Kim loại', categoryKey: 'metal', count: 180, percentage: 14, color: '#9CA3AF' },
    { category: 'Thủy tinh', categoryKey: 'glass', count: 120, percentage: 10, color: '#67C5B5' },
    { category: 'Vỏ chuối', categoryKey: 'banana-peel', count: 85, percentage: 7, color: '#D4A017' },
    { category: 'Vỏ cam', categoryKey: 'orange-peel', count: 55, percentage: 4, color: '#F97316' },
    { category: 'Xốp EPS', categoryKey: 'styrofoam', count: 40, percentage: 3, color: '#94A3B8' },
  ],
  time_series: [
    { date: '23/11', count: 38 },
    { date: '24/11', count: 42 },
    { date: '25/11', count: 48 },
    { date: '26/11', count: 55 },
    { date: '27/11', count: 62 },
    { date: '28/11', count: 68 },
    { date: '29/11', count: 35 },
  ],
};

export function generateMockPrediction(imageUri: string): PredictionResponse {
  const sampleClasses: Array<{
    category: string;
    label: string;
    guide: string;
  }> = [
    {
      category: 'plastic',
      label: 'Chai nhựa PET',
      guide: 'Làm sạch, để khô và phân loại theo khả năng thu gom tại địa phương.',
    },
    {
      category: 'paper',
      label: 'Hộp giấy bìa Carton',
      guide: 'Giữ khô và sạch; tách phần dính dầu hoặc vật liệu khác.',
    },
    {
      category: 'metal',
      label: 'Vỏ lon nhôm đồ uống',
      guide: 'Làm sạch lon, hộp; chú ý cạnh sắc.',
    },
    {
      category: 'glass',
      label: 'Chai thủy tinh thực phẩm',
      guide: 'Rửa sạch; bọc và thu gom riêng mảnh vỡ.',
    },
    {
      category: 'banana-peel',
      label: 'Vỏ chuối hữu cơ',
      guide: 'Thu gom riêng cùng rác hữu cơ; có thể ủ phân nếu phù hợp.',
    },
    {
      category: 'orange-peel',
      label: 'Vỏ cam tươi',
      guide: 'Thu gom cùng rác hữu cơ; bỏ tem, bao bì trước khi ủ phân.',
    },
    {
      category: 'styrofoam',
      label: 'Hộp xốp EPS',
      guide: 'Giữ sạch, khô; kiểm tra điểm thu gom chuyên biệt.',
    },
  ];

  const picked = sampleClasses[Math.floor(Math.random() * sampleClasses.length)];
  const confidence = Number((0.88 + Math.random() * 0.1).toFixed(2));
  const now = new Date();
  const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return {
    id: Date.now(),
    timestamp,
    original_image_url: imageUri,
    processed_image_url: imageUri,
    primary_label: picked.label,
    primary_category: picked.category,
    confidence,
    treatment_guide: picked.guide,
    predictions: [
      {
        id: `det-${Date.now()}`,
        label: picked.category,
        category: picked.category,
        confidence,
        bbox: [100, 80, 420, 460],
        treatment_guide: picked.guide,
      },
    ],
  };
}
