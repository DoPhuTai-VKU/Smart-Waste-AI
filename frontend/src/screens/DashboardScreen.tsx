import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Layers, Flame, CheckCircle, Calendar } from 'lucide-react-native';
import { PieChart, LineChart } from 'react-native-gifted-charts';
import { Colors } from '../constants/colors';
import { AppHeader } from '../components/common/AppHeader';
import { StatCard } from '../components/dashboard/StatCard';
import { WasteApiService, getApiBaseUrl, subscribeApiSettings } from '../services/api';
import type { DashboardStatsResponse } from '../types/waste';
import { getCategoryInfo } from '../constants/wasteCategories';

const screenWidth = Dimensions.get('window').width;

export const DashboardScreen: React.FC = () => {
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const requestId = useRef(0);

  const fetchStats = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try {
      const data = await WasteApiService.getDashboardStats();
      if (currentRequest === requestId.current) { setStats(data); setError(false); }
    } catch (err) {
      console.error(err);
      if (currentRequest === requestId.current) { setStats(null); setError(true); }
    } finally {
      if (currentRequest === requestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  useEffect(() => {
    return subscribeApiSettings(() => { setLoading(true); void fetchStats(); });
  }, [fetchStats]);

  useFocusEffect(useCallback(() => { void fetchStats(); }, [fetchStats]));

  const onRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  // Chuẩn bị dữ liệu cho Donut Chart
  const pieData =
    stats?.category_counts.map((item) => {
      const info = getCategoryInfo(item.categoryKey || item.category);
      return {
        value: item.count,
        color: item.color || info.chartColor,
        text: `${item.percentage || 0}%`,
      };
    }) || [];

  // Chuẩn bị dữ liệu cho Line / Area Chart
  const lineData =
    stats?.time_series.map((item) => ({
      value: item.count,
      label: item.date,
      dataPointText: `${item.count}`,
    })) || [];

  return (
    <View style={styles.container}>
      <AppHeader
        title="Tổng quan hệ thống"
        subtitle="Chỉ số và biểu đồ phân loại rác thải tự động"
      />

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Đang tải dữ liệu thống kê...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={styles.loadingText}>Không tải được thống kê từ {getApiBaseUrl()}. Kiểm tra backend và mạng nội bộ.</Text>
          <TouchableOpacity onPress={() => { setLoading(true); void fetchStats(); }}>
            <Text style={{ color: Colors.primary, marginTop: 16, fontWeight: '700' }}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
            />
          }
        >
          {/* Stat Cards */}
          {stats && (
            <View style={styles.statsGrid}>
              <StatCard
                title="Tổng lượt nhận diện"
                value={stats.total_scans.toLocaleString()}
                subtitle="Đã lưu trong CSDL"
                icon={<Layers size={22} color={Colors.primary} />}
              />

              <StatCard
                title="Loại rác phổ biến nhất"
                value={stats.most_common_type}
                subtitle="Tần suất xuất hiện cao nhất"
                icon={<Flame size={22} color="#D97706" />}
                iconBgColor="#FEF3C7"
              />

              <StatCard
                title="Độ tin cậy trung bình"
                value={`${stats.average_confidence}%`}
                subtitle="Mô hình YOLOv8"
                icon={<CheckCircle size={22} color="#2563EB" />}
                iconBgColor="#EFF6FF"
              />

              <StatCard
                title="Lượt quét hôm nay"
                value={stats.today_scans.toLocaleString()}
                subtitle="Cập nhật thời gian thực"
                icon={<Calendar size={22} color="#0D9488" />}
                iconBgColor="#CCFBF1"
              />
            </View>
          )}

          {/* Donut Chart: Phân bố theo nhóm rác */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Phân bố theo nhóm rác</Text>
              <Text style={styles.chartSubtitle}>Tỷ lệ 7 nhóm rác nhận diện được</Text>
            </View>

            <View style={styles.donutContainer}>
              <PieChart
                donut
                radius={85}
                innerRadius={55}
                data={pieData}
                centerLabelComponent={() => (
                  <View style={styles.donutCenter}>
                    <Text style={styles.donutCenterNumber}>
                      {stats?.total_scans.toLocaleString()}
                    </Text>
                    <Text style={styles.donutCenterLabel}>Tổng lượt</Text>
                  </View>
                )}
              />
            </View>

            {/* Category Breakdown list */}
            <View style={styles.breakdownList}>
              {stats?.category_counts.map((item, idx) => {
                const info = getCategoryInfo(item.categoryKey || item.category);
                return (
                  <View key={idx} style={styles.breakdownItem}>
                    <View style={styles.breakdownLeft}>
                      <View
                        style={[
                          styles.colorDot,
                          { backgroundColor: item.color || info.chartColor },
                        ]}
                      />
                      <Text style={styles.breakdownName}>{info.labelVi}</Text>
                    </View>
                    <Text style={styles.breakdownValue}>
                      {item.count} lượt{' '}
                      <Text style={styles.breakdownPct}>({item.percentage || 0}%)</Text>
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Line Chart: Xu hướng theo thời gian */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Xu hướng nhận diện theo ngày</Text>
              <Text style={styles.chartSubtitle}>Số lượt nhận diện 7 ngày gần nhất</Text>
            </View>

            <View style={styles.lineChartWrap}>
              <LineChart
                data={lineData}
                color={Colors.primary}
                thickness={3}
                dataPointsColor={Colors.primary}
                dataPointsRadius={5}
                areaChart
                startFillColor="#10B981"
                endFillColor="#FFFFFF"
                startOpacity={0.4}
                endOpacity={0.05}
                width={screenWidth - 85}
                height={180}
                yAxisColor={Colors.border}
                xAxisColor={Colors.border}
                yAxisTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                xAxisLabelTextStyle={{ color: Colors.textMuted, fontSize: 10 }}
                noOfSections={4}
                isAnimated
              />
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  statsGrid: {
    marginBottom: 10,
  },
  chartCard: {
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
    marginBottom: 20,
  },
  chartHeader: {
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  chartSubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  donutContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  donutCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenterNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.text,
  },
  donutCenterLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '700',
    marginTop: 2,
  },
  breakdownList: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    gap: 8,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  breakdownLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  breakdownName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  breakdownPct: {
    color: Colors.textMuted,
    fontWeight: '600',
    fontSize: 12,
  },
  lineChartWrap: {
    paddingTop: 10,
    alignItems: 'center',
    overflow: 'hidden',
  },
});
