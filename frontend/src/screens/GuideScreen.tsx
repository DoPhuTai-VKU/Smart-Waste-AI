import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Trash2, Recycle, CheckCircle, Info } from 'lucide-react-native';
import { Colors } from '../constants/colors';
import { AppHeader } from '../components/common/AppHeader';
import { CategoryBadge } from '../components/common/CategoryBadge';
import { DEFAULT_WASTE_CATEGORIES } from '../constants/wasteCategories';

export const GuideScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <AppHeader
        title="Quy chuẩn phân loại"
        subtitle="Hướng dẫn phân loại 7 nhóm rác thải tại nguồn"
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Intro Card */}
        <View style={styles.introCard}>
          <Recycle size={28} color={Colors.primary} />
          <View style={styles.introTextWrap}>
            <Text style={styles.introTitle}>Hành động nhỏ, Ý nghĩa lớn</Text>
            <Text style={styles.introDesc}>
              Phân loại rác đúng quy chuẩn giúp tối ưu hóa công tác tái chế, giảm thiểu ô nhiễm và bảo vệ môi trường sống.
            </Text>
          </View>
        </View>

        {/* 7 Categories Cards */}
        {Object.values(DEFAULT_WASTE_CATEGORIES).map((cat) => (
          <View key={cat.key} style={styles.categoryCard}>
            <View style={styles.cardTop}>
              <CategoryBadge category={cat.key} size="md" />
              <Text style={styles.enLabel}>{cat.labelEn}</Text>
            </View>

            {/* Bin Color Box */}
            <View
              style={[
                styles.binBox,
                {
                  backgroundColor: `${cat.binHex}15`,
                  borderColor: `${cat.binHex}35`,
                },
              ]}
            >
              <View style={[styles.binIcon, { backgroundColor: cat.binHex }]}>
                <Trash2 size={20} color="#FFFFFF" />
              </View>
              <View style={styles.binContent}>
                <Text style={styles.binTitle}>Quy chuẩn phân loại:</Text>
                <Text style={[styles.binName, { color: cat.binHex }]}>
                  {cat.binColorName}
                </Text>
              </View>
            </View>

            {/* Handling Guide */}
            <View style={styles.guideSection}>
              <View style={styles.guideSectionHeader}>
                <CheckCircle size={16} color={Colors.primary} />
                <Text style={styles.guideSectionTitle}>Cách xử lý sơ bộ:</Text>
              </View>
              <Text style={styles.guideSectionText}>{cat.defaultGuide}</Text>
            </View>

            {/* Environmental Impact */}
            {cat.environmentalImpact && (
              <View style={styles.impactBox}>
                <Recycle size={16} color={Colors.primary} style={{ marginTop: 2 }} />
                <Text style={styles.impactText}>{cat.environmentalImpact}</Text>
              </View>
            )}
          </View>
        ))}

        {/* Footnote Note */}
        <View style={styles.noteBox}>
          <Info size={18} color={Colors.textMuted} />
          <Text style={styles.noteText}>
            Hệ thống nhận diện tự động bằng mô hình YOLOv8 được huấn luyện với tập dữ liệu chuẩn 7 nhóm rác thải phổ biến nhất.
          </Text>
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
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  introCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  introTextWrap: {
    flex: 1,
  },
  introTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.text,
  },
  introDesc: {
    fontSize: 13,
    color: Colors.textMuted,
    lineHeight: 18,
    marginTop: 4,
    fontWeight: '500',
  },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  enLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  binBox: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  binIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  binContent: {
    flex: 1,
  },
  binTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  binName: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  guideSection: {
    backgroundColor: Colors.background,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  guideSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  guideSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  guideSectionText: {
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
  },
  impactText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primaryDark,
    lineHeight: 18,
    fontWeight: '500',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
    fontWeight: '500',
  },
});
