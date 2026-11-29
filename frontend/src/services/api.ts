import axios from 'axios';
import type {
  DashboardStatsResponse,
  HistoryItem,
  HistoryListResponse,
  PredictionResponse,
} from '../types/waste';
import {
  INITIAL_MOCK_DASHBOARD_STATS,
  INITIAL_MOCK_HISTORY,
  generateMockPrediction,
} from './mockData';

// Địa chỉ mặc định tới FastAPI Backend (dùng 10.0.2.2 cho Android Emulator, localhost cho iOS/web)
// Có thể tùy chỉnh qua biến toàn cục hoặc UI
let API_BASE_URL = 'http://10.0.2.2:8000'; // Chuẩn cho Android Emulator kết nối máy chủ localhost
let useMockMode = true; // Mặc định bật chế độ Mock để App chạy mượt mà độc lập

let mockHistoryStore: HistoryItem[] = [...INITIAL_MOCK_HISTORY];

export const getApiBaseUrl = () => API_BASE_URL;
export const setApiBaseUrl = (url: string) => {
  API_BASE_URL = url.trim().replace(/\/$/, '');
};

export const isMockMode = () => useMockMode;
export const setMockMode = (enabled: boolean) => {
  useMockMode = enabled;
};

const getClient = () => {
  return axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
  });
};

export const WasteApiService = {
  async predictWaste(imageUri: string, filename = 'waste_image.jpg'): Promise<PredictionResponse> {
    if (useMockMode) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const mockResult = generateMockPrediction(imageUri);
      mockHistoryStore.unshift({
        id: mockResult.id,
        original_image_url: mockResult.original_image_url,
        processed_image_url: mockResult.processed_image_url,
        primary_label: mockResult.primary_label,
        category: mockResult.primary_category,
        confidence: mockResult.confidence,
        created_at: mockResult.timestamp,
        treatment_guide: mockResult.treatment_guide,
        predictions: mockResult.predictions,
      });
      return mockResult;
    }

    const formData = new FormData();
    const cleanUri = imageUri.startsWith('file://') ? imageUri : `file://${imageUri}`;
    
    // @ts-ignore - React Native FormData expects uri, name, type
    formData.append('file', {
      uri: cleanUri,
      name: filename,
      type: 'image/jpeg',
    });

    const response = await getClient().post<PredictionResponse>('/api/predict', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async getHistory(params: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    sortBy?: 'newest' | 'oldest' | 'confidence';
  } = {}): Promise<HistoryListResponse> {
    const { page = 1, limit = 8, category, search, sortBy = 'newest' } = params;

    if (useMockMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      let filtered = [...mockHistoryStore];

      if (category && category !== 'all') {
        filtered = filtered.filter(
          (item) => item.category.toLowerCase() === category.toLowerCase()
        );
      }

      if (search && search.trim()) {
        const query = search.toLowerCase().trim();
        filtered = filtered.filter(
          (item) =>
            item.primary_label.toLowerCase().includes(query) ||
            item.category.toLowerCase().includes(query)
        );
      }

      if (sortBy === 'oldest') {
        filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      } else if (sortBy === 'confidence') {
        filtered.sort((a, b) => b.confidence - a.confidence);
      } else {
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      }

      const total = filtered.length;
      const startIndex = (page - 1) * limit;
      const paginatedItems = filtered.slice(startIndex, startIndex + limit);

      return {
        total,
        page,
        limit,
        items: paginatedItems,
      };
    }

    const response = await getClient().get<HistoryListResponse>('/api/history', {
      params,
    });
    return response.data;
  },

  async getDashboardStats(): Promise<DashboardStatsResponse> {
    if (useMockMode) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return {
        ...INITIAL_MOCK_DASHBOARD_STATS,
        total_scans: mockHistoryStore.length + 1240,
      };
    }

    const response = await getClient().get<DashboardStatsResponse>('/api/dashboard/stats');
    return response.data;
  },

  async deleteHistory(id: string | number): Promise<void> {
    if (useMockMode) {
      mockHistoryStore = mockHistoryStore.filter((item) => String(item.id) !== String(id));
      return;
    }

    await getClient().delete(`/api/history/${id}`);
  },

  async checkHealth(): Promise<boolean> {
    try {
      const res = await getClient().get('/health', { timeout: 3000 });
      return res.status === 200;
    } catch {
      return false;
    }
  },
};
