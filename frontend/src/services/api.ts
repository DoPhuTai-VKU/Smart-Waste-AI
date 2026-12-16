import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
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
let API_BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
let useMockMode = true; // Mặc định bật chế độ Mock để App chạy mượt mà độc lập
const settingsListeners = new Set<() => void>();
const notifySettingsChanged = () => settingsListeners.forEach((listener) => listener());

const getExpoLanApiUrl = (): string | null => {
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  const host = hostUri?.match(/^(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::\d+)?(?:\/|$)/)?.[1];
  if (!host) return null;
  const [first, second] = host.split('.').map(Number);
  const isPrivate = first === 10 || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168);
  return isPrivate ? `http://${host}:8000` : null;
};

export const subscribeApiSettings = (listener: () => void) => {
  settingsListeners.add(listener);
  return () => { settingsListeners.delete(listener); };
};

export const loadApiSettings = async () => {
  try {
    const [savedUrl, savedMode] = await Promise.all([
      AsyncStorage.getItem('smart-waste-api-url'),
      AsyncStorage.getItem('smart-waste-mock-mode'),
    ]);
    const expoLanUrl = getExpoLanApiUrl();
    API_BASE_URL = savedUrl || expoLanUrl || API_BASE_URL;
    if (savedUrl && expoLanUrl && savedUrl !== expoLanUrl) {
      try {
        await axios.get(`${savedUrl}/health`, { timeout: 2000 });
      } catch {
        API_BASE_URL = expoLanUrl;
        await AsyncStorage.setItem('smart-waste-api-url', expoLanUrl);
      }
    }
    if (savedMode !== null) useMockMode = savedMode === 'true';
  } catch (error) {
    console.warn('Could not load API settings:', error);
  }
};

let mockHistoryStore: HistoryItem[] = [...INITIAL_MOCK_HISTORY];

export const getApiBaseUrl = () => API_BASE_URL;
export const setApiBaseUrl = (url: string) => {
  API_BASE_URL = url.trim().replace(/\/$/, '');
  void AsyncStorage.setItem('smart-waste-api-url', API_BASE_URL).catch(console.warn);
  notifySettingsChanged();
};

export const isMockMode = () => useMockMode;
export const setMockMode = (enabled: boolean) => {
  useMockMode = enabled;
  void AsyncStorage.setItem('smart-waste-mock-mode', String(enabled)).catch(console.warn);
  notifySettingsChanged();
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
      timeout: 120000,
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

  async getHistoryDetail(id: string | number): Promise<HistoryItem> {
    if (useMockMode) {
      const item = mockHistoryStore.find((entry) => String(entry.id) === String(id));
      if (!item) throw new Error('Không tìm thấy lượt nhận diện');
      return item;
    }
    const response = await getClient().get<PredictionResponse>(`/api/history/${encodeURIComponent(String(id))}`);
    const detail = response.data;
    return {
      id: detail.id,
      original_image_url: detail.original_image_url,
      processed_image_url: detail.processed_image_url,
      primary_label: detail.primary_label,
      category: detail.primary_category,
      confidence: detail.confidence,
      created_at: detail.timestamp,
      treatment_guide: detail.treatment_guide,
      predictions: detail.predictions,
    };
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
