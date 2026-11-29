import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Trash2, Sparkles, Leaf, RotateCcw, CheckCircle2 } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { CategoryBadge } from '../common/CategoryBadge';
import { getCategoryInfo } from '../../constants/wasteCategories';
import type { PredictionResponse } from '../../types/waste';

interface DetectionResultCardProps {
  result: PredictionResponse;
  onReset: () => void;
}

export const DetectionResultCard: React.FC<DetectionResultCardProps> = ({
  result,
  onReset,
}) => {
  const info = getCategoryInfo(result.primary_category);
  const confidencePct = Math.round(result.confidence * 100);

  const confidenceColor =
    confidencePct >= 90
      ? Colors.primary
      : confidencePct >= 75
      ? Colors.warning
      : Colors.danger;

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleArea}>
          <CategoryBadge category={result.primary_category} size="md" />
          <Text style={styles.primaryLabel}>{result.primary_label}</Text>
        </View>

        <TouchableOpacity style={styles.resetButton} onPress={onReset} activeOpacity={0.8}>
          <RotateCcw size={16} color={Colors.textMuted} />
          <Text style={styles.resetButtonText}>Đổi ảnh</Text>
        </TouchableOpacity>
      </View>

      {/* Confidence Bar */}
      <View style={styles.confidenceBox}>
        <View style={styles.confidenceRow}>
          <View style={styles.confidenceLabelArea}>
            <Sparkles size={16} color={Colors.warning} />
            <Text style={styles.confidenceTitle}>Độ tin cậy của mô hình:</Text>
          </View>
          <Text style={[styles.confidenceValue, { color: confidenceColor }]}>
            {confidencePct}%
          </Text>
        </View>
        <View style={styles.progressBarTrack}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${confidencePct}%`, backgroundColor: confidenceColor },
            ]}
          />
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
            {result.treatment_guide || info.defaultGuide}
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

      {/* Detected Objects List (if multi-object) */}
      {result.predictions && result.predictions.length > 1 && (
        <View style={styles.objectsList}>
          <Text style={styles.objectsTitle}>
            Tất cả đối tượng phát hiện ({result.predictions.length}):
          </Text>
          {result.predictions.map((pred, i) => (
            <View key={pred.id || i} style={styles.objectItem}>
              <View style={styles.objectItemLeft}>
                <CheckCircle2 size={16} color={Colors.primary} />
                <Text style={styles.objectLabel}>{pred.label}</Text>
              </View>
              <Text style={styles.objectConfidence}>
                {Math.round(pred.confidence * 100)}%
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  headerTitleArea: {
    flex: 1,
    marginRight: 10,
    gap: 6,
  },
  primaryLabel: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  confidenceBox: {
    backgroundColor: Colors.background,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  confidenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  confidenceLabelArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  confidenceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  confidenceValue: {
    fontSize: 16,
    fontWeight: '900',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: Colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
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
  objectsList: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  objectsTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 8,
  },
  objectItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  objectItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  objectLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  objectConfidence: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
});
