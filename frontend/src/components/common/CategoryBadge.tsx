import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getCategoryInfo } from '../../constants/wasteCategories';
import type { WasteCategoryKey } from '../../types/waste';

interface CategoryBadgeProps {
  category: WasteCategoryKey;
  customText?: string;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  customText,
  size = 'md',
  showDot = true,
}) => {
  const info = getCategoryInfo(category);

  const containerPadding = {
    sm: { paddingHorizontal: 8, paddingVertical: 3 },
    md: { paddingHorizontal: 10, paddingVertical: 5 },
    lg: { paddingHorizontal: 14, paddingVertical: 7 },
  }[size];

  const fontSize = {
    sm: 11,
    md: 13,
    lg: 15,
  }[size];

  return (
    <View
      style={[
        styles.badge,
        containerPadding,
        {
          backgroundColor: info.badgeBg,
          borderColor: info.badgeBorder,
        },
      ]}
    >
      {showDot && (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: info.binHex,
              width: size === 'sm' ? 6 : 8,
              height: size === 'sm' ? 6 : 8,
            },
          ]}
        />
      )}
      <Text
        style={[
          styles.text,
          {
            color: info.badgeText,
            fontSize,
          },
        ]}
      >
        {customText || info.labelVi}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: 'flex-start',
    gap: 6,
  },
  dot: {
    borderRadius: 999,
  },
  text: {
    fontWeight: '800',
  },
});
