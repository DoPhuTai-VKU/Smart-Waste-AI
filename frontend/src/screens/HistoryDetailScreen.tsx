import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Trash2,
  Clock,
  Sparkles,
  Leaf,
  CheckCircle2,
} from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { Colors } from '../constants/colors';
import { CategoryBadge } from '../components/common/CategoryBadge';
import { getCategoryInfo } from '../../src/constants/wasteCategories';
import { WasteApiService } from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'HistoryDetail'>;

export const HistoryDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState(route.params.item);
  const [detailLoading, setDetailLoading] = useState(true);
  const [detailError, setDetailError] = useState(false);

  useEffect(() => {
    let active = true;
    setDetailLoading(true);
    WasteApiService.getHistoryDetail(route.params.item.id)
      .then((detail) => { if (active) { setItem(detail); setDetailError(false); } })
      .catch((error) => { if (active) { console.error(error); setDetailError(true); } })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [route.params.item.id]);
  const info = getCategoryInfo(item.category);
  const confidencePct = Math.round(item.confidence * 100);

  const safeTop = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 20
  ) + 8;

  const handleDelete = () => {
    Alert.alert(
      'Xác nhận xóa',
      'Bạn có chắc chắn muốn xóa bản ghi nhận diện này khỏi lịch sử?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              await WasteApiService.deleteHistory(item.id);
              Alert.alert('Đã xóa', 'Bản ghi đã được xóa thành công.');
              navigation.goBack();
            } catch {
              Alert.alert('Lỗi', 'Không thể xóa bản ghi.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: safeTop }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Chi tiết nhận diện #{item.id}</Text>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDelete}
          activeOpacity={0.8}
        >
          <Trash2 size={20} color={Colors.danger} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {detailLoading && <ActivityIndicator color={Colors.primary} />}
        {detailError && <Text style={{ color: Colors.danger, textAlign: 'center' }}>Không tải được chi tiết từ backend.</Text>}
        {/* Large Image */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: item.processed_image_url || item.original_image_url }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>

        {/* Content Card */}
        <View style={styles.detailCard}>
          <View style={styles.cardHeader}>
            <View style={{ gap: 6 }}>
              <CategoryBadge category={item.category} size="md" />
              <Text style={styles.itemTitle}>{item.primary_label}</Text>
            </View>
            <View style={styles.confidenceBadge}>
              <Text style={styles.confidenceNumber}>{confidencePct}%</Text>
              <Text style={styles.confidenceSub}>Độ tin cậy</Text>
            </View>
          </View>

          {/* Bin Guide */}
          <View
            style={[
              styles.guideBox,
              {
                backgroundColor: `${info.binHex}15`,
                borderColor: `${info.binHex}35`,
              },
            ]}
          >
            <View style={[styles.guideIconWrap, { backgroundColor: info.binHex }]}>
              <Trash2 size={22} color="#FFFFFF" />
            </View>
            <View style={styles.guideContent}>
              <Text style={styles.guideTitle}>Quy chuẩn phân loại:</Text>
              <Text style={[styles.guideBinName, { color: info.binHex }]}>
                {info.binColorName}
              </Text>
              <Text style={styles.guideText}>
                {item.treatment_guide || info.defaultGuide}
              </Text>
            </View>
          </View>

          {/* Environmental Impact */}
          {info.environmentalImpact && (
            <View style={styles.impactBox}>
              <Leaf size={18} color={Colors.primary} style={styles.impactIcon} />
              <Text style={styles.impactText}>
                <Text style={styles.impactBold}>Ý nghĩa môi trường: </Text>
                {info.environmentalImpact}
              </Text>
            </View>
          )}

          {/* Objects list */}
          {item.predictions && item.predictions.length > 0 && (
            <View style={styles.objectsSection}>
              <Text style={styles.objectsSectionTitle}>
                Các vật thể phát hiện ({item.predictions.length}):
              </Text>
              {item.predictions.map((pred, i) => (
                <View key={pred.id || i} style={styles.objectRow}>
                  <View style={styles.objectRowLeft}>
                    <CheckCircle2 size={16} color={Colors.primary} />
                    <Text style={styles.objectLabel}>{pred.label}</Text>
                  </View>
                  <Text style={styles.objectScore}>
                    {Math.round(pred.confidence * 100)}%
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Timestamp */}
          <View style={styles.timestampRow}>
            <Clock size={14} color={Colors.textMuted} />
            <Text style={styles.timestampText}>
              Thời gian quét: {item.created_at}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  deleteButton: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: Colors.dangerBg,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  imageContainer: {
    width: '100%',
    height: 320,
    borderRadius: 24,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
    marginBottom: 20,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  itemTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  confidenceBadge: {
    alignItems: 'flex-end',
  },
  confidenceNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.primary,
  },
  confidenceSub: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  guideBox: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
    marginBottom: 14,
  },
  guideIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideContent: {
    flex: 1,
  },
  guideTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  guideBinName: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
    marginBottom: 4,
  },
  guideText: {
    fontSize: 13,
    color: Colors.text,
    lineHeight: 19,
    fontWeight: '500',
  },
  impactBox: {
    flexDirection: 'row',
    backgroundColor: Colors.primaryBg,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 16,
  },
  impactIcon: {
    marginTop: 2,
  },
  impactText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primaryDark,
    lineHeight: 18,
    fontWeight: '500',
  },
  impactBold: {
    fontWeight: '800',
  },
  objectsSection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    marginBottom: 14,
  },
  objectsSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 8,
  },
  objectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  objectRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  objectLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  objectScore: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  timestampText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '500',
  },
});
