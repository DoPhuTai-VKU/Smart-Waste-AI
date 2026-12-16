import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Recycle, Sparkles, Activity, Settings2, X, Check } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import {
  isMockMode,
  setMockMode,
  getApiBaseUrl,
  setApiBaseUrl,
  subscribeApiSettings,
  WasteApiService,
} from '../../services/api';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ title, subtitle }) => {
  const insets = useSafeAreaInsets();
  const [mockActive, setMockActive] = useState(isMockMode());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  useEffect(() => subscribeApiSettings(() => {
    setMockActive(isMockMode());
    setServerUrl(getApiBaseUrl());
  }), []);

  const handleToggleMock = () => {
    const next = !mockActive;
    setMockMode(next);
    setMockActive(next);
  };

  const handleSaveSettings = async () => {
    const url = serverUrl.trim().replace(/\/$/, '');
    if (!/^https?:\/\/[^/\s]+(?::\d+)?$/.test(url)) {
      Alert.alert('Địa chỉ không hợp lệ', 'Nhập địa chỉ dạng http://IP_MAY_TINH:8000');
      return;
    }
    setApiBaseUrl(url);
    setSettingsOpen(false);
    if (!isMockMode() && !(await WasteApiService.checkHealth())) {
      Alert.alert('Chưa kết nối được', `Không mở được ${url}/health. Kiểm tra Wi-Fi và backend.`);
    }
  };

  // Tính khoảng cách an toàn tránh Status Bar, camera nốt ruồi và notch trên mọi dòng máy
  const safeTopPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 20
  ) + 6;

  return (
    <View style={[styles.headerContainer, { paddingTop: safeTopPadding }]}>
      {/* Hàng 1: Logo & Tên dự án (Trái) — Chế độ Mock/Live & Cài đặt (Phải) */}
      <View style={styles.topRow}>
        <View style={styles.brandBadge}>
          <Recycle size={15} color="#FFFFFF" />
          <Text style={styles.brandText}>Smart Waste AI</Text>
        </View>

        <View style={styles.actionsArea}>
          {/* Nút chuyển đổi Mock / Live */}
          <TouchableOpacity
            style={[
              styles.modeButton,
              mockActive ? styles.modeButtonMock : styles.modeButtonLive,
            ]}
            onPress={handleToggleMock}
            activeOpacity={0.75}
          >
            {mockActive ? (
              <Sparkles size={12} color="#B45309" />
            ) : (
              <Activity size={12} color="#047857" />
            )}
            <Text
              style={[
                styles.modeButtonText,
                mockActive ? styles.modeButtonTextMock : styles.modeButtonTextLive,
              ]}
            >
              {mockActive ? 'Mock' : 'Live'}
            </Text>
          </TouchableOpacity>

          {/* Nút cài đặt IP Backend */}
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => setSettingsOpen(true)}
            accessibilityLabel="Cài đặt địa chỉ API"
            activeOpacity={0.75}
          >
            <Settings2 size={16} color={Colors.textMuted} />
            <Text style={{ color: Colors.textMuted, fontSize: 11, fontWeight: '700' }}>API</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Hàng 2: Tiêu đề màn hình & Phụ đề rõ ràng, không bị đè hay tràn */}
      <View style={styles.titleSection}>
        <Text style={styles.screenTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.screenSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {/* Modal Cấu hình URL Backend */}
      <Modal visible={settingsOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cấu hình kết nối Backend</Text>
              <TouchableOpacity onPress={() => setSettingsOpen(false)}>
                <X size={20} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Địa chỉ API Backend (FastAPI):</Text>
            <TextInput
              style={styles.textInput}
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder="http://10.0.2.2:8000"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.hintText}>
              • Máy ảo Android: http://10.0.2.2:8000{'\n'}
              • Điện thoại thật kết nối Wi-Fi: http://[IP_MAY_TINH]:8000{'\n'}
              • iOS Simulator: http://localhost:8000
            </Text>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSaveSettings}
              activeOpacity={0.8}
            >
              <Check size={18} color="#FFFFFF" />
              <Text style={styles.saveButtonText}>Lưu & Áp dụng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 5,
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  actionsArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  modeButtonMock: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  modeButtonLive: {
    backgroundColor: '#D1FAE5',
    borderColor: '#A7F3D0',
  },
  modeButtonText: {
    fontSize: 11,
    fontWeight: '800',
  },
  modeButtonTextMock: {
    color: '#92400E',
  },
  modeButtonTextLive: {
    color: '#065F46',
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 6,
    borderRadius: 14,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  titleSection: {
    marginTop: 2,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  screenSubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
    fontWeight: '500',
    lineHeight: 16,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  hintText: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
    marginTop: 10,
    marginBottom: 18,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 14,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
