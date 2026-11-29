import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  ImageIcon,
  Sparkles,
  RefreshCw,
  X,
  Layers,
  Cpu,
  Info,
} from 'lucide-react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';
import { Colors } from '../constants/colors';
import { AppHeader } from '../components/common/AppHeader';
import { LoadingOverlay } from '../components/common/LoadingOverlay';
import { BoundingBoxCanvas } from '../components/detection/BoundingBoxCanvas';
import { DetectionResultCard } from '../components/detection/DetectionResultCard';
import { WasteApiService } from '../services/api';
import type { PredictionResponse } from '../types/waste';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Detection'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const DetectionScreen: React.FC<Props> = ({ navigation, route }) => {
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [viewMode, setViewMode] = useState<'processed' | 'canvas'>('processed');

  // Nhận ảnh nếu chụp từ CameraScreen
  useEffect(() => {
    if (route.params?.capturedImageUri) {
      setSelectedImageUri(route.params.capturedImageUri);
      setResult(null);
    }
  }, [route.params?.capturedImageUri]);

  const pickFromGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Quyền truy cập', 'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh rác thải.');
        return;
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });

      if (!pickerResult.canceled && pickerResult.assets && pickerResult.assets.length > 0) {
        setSelectedImageUri(pickerResult.assets[0].uri);
        setResult(null);
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Lỗi', 'Không thể mở thư viện ảnh.');
    }
  };

  const handleRunDetection = async () => {
    if (!selectedImageUri) return;

    setLoading(true);
    setLoadingStage('Đang tải ảnh và chuẩn bị mô hình...');

    try {
      setTimeout(() => {
        setLoadingStage('Mô hình YOLOv8 đang quét và định vị vật thể...');
      }, 500);

      setTimeout(() => {
        setLoadingStage('Đang phân loại và tạo hướng dẫn xử lý môi trường...');
      }, 900);

      const response = await WasteApiService.predictWaste(selectedImageUri);
      setResult(response);
    } catch (err: any) {
      console.error(err);
      Alert.alert(
        'Không thể nhận diện',
        err.response?.data?.detail ||
          'Không thể kết nối đến Backend hoặc ảnh không chứa loại rác được hỗ trợ. Hãy kiểm tra lại kết nối hoặc thử ảnh khác.'
      );
    } finally {
      setLoading(false);
      setLoadingStage('');
    }
  };

  const handleClear = () => {
    setSelectedImageUri(null);
    setResult(null);
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Nhận diện rác thải"
        subtitle="Chụp ảnh hoặc chọn từ thư viện để AI phân loại"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!result ? (
          <>
            {/* Input Options / Preview */}
            {!selectedImageUri ? (
              <View style={styles.choiceContainer}>
                {/* Camera Card */}
                <TouchableOpacity
                  style={[styles.actionCard, styles.cameraCard]}
                  onPress={() => navigation.navigate('Camera')}
                  activeOpacity={0.85}
                >
                  <View style={styles.cardIconWrap}>
                    <Camera size={32} color="#FFFFFF" />
                  </View>
                  <Text style={styles.cardTitle}>Chụp ảnh từ Camera</Text>
                  <Text style={styles.cardDesc}>
                    Mở máy ảnh điện thoại chụp trực tiếp vật thể rác thải tại nguồn
                  </Text>
                </TouchableOpacity>

                {/* Gallery Card */}
                <TouchableOpacity
                  style={[styles.actionCard, styles.galleryCard]}
                  onPress={pickFromGallery}
                  activeOpacity={0.85}
                >
                  <View style={[styles.cardIconWrap, { backgroundColor: '#3B82F6' }]}>
                    <ImageIcon size={32} color="#FFFFFF" />
                  </View>
                  <Text style={styles.cardTitle}>Chọn từ Thư viện ảnh</Text>
                  <Text style={styles.cardDesc}>
                    Chọn ảnh rác thải đã chụp từ album ảnh trên thiết bị
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Selected Image Preview */
              <View style={styles.previewCard}>
                <View style={styles.previewImageContainer}>
                  <Image source={{ uri: selectedImageUri }} style={styles.previewImage} />
                  <TouchableOpacity style={styles.clearBtn} onPress={handleClear}>
                    <X size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                <View style={styles.previewActions}>
                  <TouchableOpacity
                    style={styles.changeBtn}
                    onPress={pickFromGallery}
                    activeOpacity={0.8}
                  >
                    <RefreshCw size={16} color={Colors.text} />
                    <Text style={styles.changeBtnText}>Đổi ảnh khác</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.detectBtn}
                    onPress={handleRunDetection}
                    activeOpacity={0.8}
                  >
                    <Sparkles size={18} color="#FFFFFF" />
                    <Text style={styles.detectBtnText}>Nhận diện ngay</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Quick Sample Photos */}
            <View style={styles.samplesSection}>
              <Text style={styles.samplesTitle}>Hoặc thử nhanh với mẫu ảnh:</Text>
              <View style={styles.samplesGrid}>
                {[
                  {
                    name: 'Chai nhựa',
                    uri: 'https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=400&q=80',
                  },
                  {
                    name: 'Thùng carton',
                    uri: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=400&q=80',
                  },
                  {
                    name: 'Lon nhôm',
                    uri: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=400&q=80',
                  },
                  {
                    name: 'Vỏ chuối',
                    uri: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=400&q=80',
                  },
                ].map((sample, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.sampleItem}
                    onPress={() => {
                      setSelectedImageUri(sample.uri);
                      setResult(null);
                    }}
                    activeOpacity={0.8}
                  >
                    <Image source={{ uri: sample.uri }} style={styles.sampleImage} />
                    <View style={styles.sampleOverlay}>
                      <Text style={styles.sampleText}>{sample.name}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Hint Box */}
            <View style={styles.hintBox}>
              <Info size={18} color={Colors.primary} />
              <Text style={styles.hintText}>
                Mẹo: Chụp rác ở vị trí đủ sáng, trên nền trơn (bàn, sàn) để mô hình YOLO đạt độ chính xác cao nhất!
              </Text>
            </View>
          </>
        ) : (
          /* Result View */
          <>
            {/* View Mode Switcher */}
            <View style={styles.modeSwitcher}>
              <TouchableOpacity
                style={[
                  styles.switchTab,
                  viewMode === 'processed' && styles.switchTabActive,
                ]}
                onPress={() => setViewMode('processed')}
              >
                <Cpu
                  size={15}
                  color={viewMode === 'processed' ? '#FFFFFF' : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.switchTabText,
                    viewMode === 'processed' && styles.switchTabTextActive,
                  ]}
                >
                  Ảnh kết quả AI
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.switchTab, viewMode === 'canvas' && styles.switchTabActive]}
                onPress={() => setViewMode('canvas')}
              >
                <Layers
                  size={15}
                  color={viewMode === 'canvas' ? '#FFFFFF' : Colors.textMuted}
                />
                <Text
                  style={[
                    styles.switchTabText,
                    viewMode === 'canvas' && styles.switchTabTextActive,
                  ]}
                >
                  Canvas Bounding Box
                </Text>
              </TouchableOpacity>
            </View>

            {/* Image Viewer */}
            {viewMode === 'canvas' ? (
              <BoundingBoxCanvas
                imageUri={selectedImageUri || result.original_image_url}
                predictions={result.predictions || []}
              />
            ) : (
              <View style={styles.processedImageWrap}>
                <Image
                  source={{ uri: result.processed_image_url || result.original_image_url }}
                  style={styles.processedImage}
                  resizeMode="contain"
                />
              </View>
            )}

            {/* Result Card */}
            <DetectionResultCard result={result} onReset={handleClear} />
          </>
        )}
      </ScrollView>

      <LoadingOverlay visible={loading} stage={loadingStage} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  choiceContainer: {
    gap: 16,
    marginBottom: 24,
  },
  actionCard: {
    borderRadius: 24,
    padding: 24,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cameraCard: {
    backgroundColor: Colors.primary,
  },
  galleryCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  cardIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  cardDesc: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 6,
    lineHeight: 19,
    fontWeight: '500',
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 20,
  },
  previewImageContainer: {
    width: '100%',
    height: 300,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  clearBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  changeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  changeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  detectBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  detectBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  samplesSection: {
    marginBottom: 20,
  },
  samplesTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 12,
  },
  samplesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sampleItem: {
    width: '48%',
    height: 95,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sampleImage: {
    width: '100%',
    height: '100%',
  },
  sampleOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  sampleText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  hintBox: {
    flexDirection: 'row',
    backgroundColor: Colors.primaryBg,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    alignItems: 'flex-start',
    gap: 10,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primaryDark,
    lineHeight: 18,
    fontWeight: '500',
  },
  modeSwitcher: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  switchTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
  },
  switchTabActive: {
    backgroundColor: Colors.primary,
  },
  switchTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  switchTabTextActive: {
    color: '#FFFFFF',
  },
  processedImageWrap: {
    width: '100%',
    height: 320,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processedImage: {
    width: '100%',
    height: '100%',
  },
});
