import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Search, ChevronRight, Inbox, Clock } from 'lucide-react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';
import { Colors } from '../constants/colors';
import { AppHeader } from '../components/common/AppHeader';
import { CategoryBadge } from '../components/common/CategoryBadge';
import { WasteApiService, getApiBaseUrl, subscribeApiSettings } from '../services/api';
import type { HistoryItem } from '../types/waste';
import { DEFAULT_WASTE_CATEGORIES } from '../constants/wasteCategories';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'History'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const HistoryScreen: React.FC<Props> = ({ navigation }) => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);
  const requestId = useRef(0);

  const fetchHistory = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try {
      const res = await WasteApiService.getHistory({
        page: 1,
        limit: 10,
        category: selectedCategory,
        search,
      });

      if (currentRequest === requestId.current) {
        setItems(res.items);
        setTotal(res.total);
        setError(false);
      }
    } catch (err) {
      console.error(err);
      if (currentRequest === requestId.current) { setItems([]); setTotal(0); setError(true); }
    } finally {
      if (currentRequest === requestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, [selectedCategory, search]);

  useEffect(() => {
    return subscribeApiSettings(() => { setLoading(true); void fetchHistory(); });
  }, [fetchHistory]);

  useFocusEffect(useCallback(() => { void fetchHistory(); }, [fetchHistory]));

  const onRefresh = () => {
    setRefreshing(true);
    void fetchHistory();
  };

  const categoriesFilterList = [
    { key: 'all', label: 'Tất cả' },
    ...Object.values(DEFAULT_WASTE_CATEGORIES).map((cat) => ({
      key: cat.key,
      label: cat.labelVi,
    })),
  ];

  const renderItem = ({ item }: { item: HistoryItem }) => {
    const confidencePct = Math.round(item.confidence * 100);

    return (
      <TouchableOpacity
        style={styles.historyCard}
        onPress={() => navigation.navigate('HistoryDetail', { item })}
        activeOpacity={0.8}
      >
        <Image
          source={{ uri: item.processed_image_url || item.original_image_url }}
          style={styles.thumbnail}
        />
        <View style={styles.cardContent}>
          <View style={styles.cardTopRow}>
            <CategoryBadge category={item.category} size="sm" />
            <Text style={styles.confidenceText}>{confidencePct}%</Text>
          </View>
          <Text style={styles.itemTitle} numberOfLines={1}>
            {item.primary_label}
          </Text>
          <View style={styles.cardBottomRow}>
            <View style={styles.dateArea}>
              <Clock size={12} color={Colors.textMuted} />
              <Text style={styles.dateText}>{item.created_at}</Text>
            </View>
            <ChevronRight size={16} color={Colors.textLight} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Lịch sử nhận diện"
        subtitle={`Đã ghi nhận ${total} lượt phân loại rác`}
      />

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Search size={18} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm theo tên rác hoặc nhóm rác..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor={Colors.textLight}
          />
        </View>
      </View>

      {/* Horizontal Category Chips */}
      <View style={styles.chipsWrapper}>
        <FlatList
          horizontal
          data={categoriesFilterList}
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContainer}
          renderItem={({ item }) => {
            const isSelected = selectedCategory === item.key;
            return (
              <TouchableOpacity
                style={[styles.chip, isSelected && styles.chipActive]}
                onPress={() => setSelectedCategory(item.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Main List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Đang tải lịch sử...</Text>
        </View>
      ) : error ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Không tải được lịch sử từ backend</Text>
          <Text style={styles.emptySubtitle}>Đang gọi {getApiBaseUrl()}. Kiểm tra backend và mạng nội bộ.</Text>
          <TouchableOpacity onPress={() => { setLoading(true); void fetchHistory(); }}>
            <Text style={{ color: Colors.primary, marginTop: 16, fontWeight: '700' }}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <Inbox size={36} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>Chưa có lượt nhận diện phù hợp</Text>
          <Text style={styles.emptySubtitle}>
            Hãy thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc danh mục.
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
    fontWeight: '500',
  },
  chipsWrapper: {
    paddingVertical: 8,
  },
  chipsContainer: {
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12,
  },
  historyCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 14,
    backgroundColor: '#0F172A',
  },
  cardContent: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  confidenceText: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.primary,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
});
