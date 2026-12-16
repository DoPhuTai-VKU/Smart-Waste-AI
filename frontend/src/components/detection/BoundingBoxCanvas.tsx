import React, { useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import type { DetectedObject } from '../../types/waste';
import { getCategoryInfo } from '../../constants/wasteCategories';

interface BoundingBoxCanvasProps {
  imageUri: string;
  predictions: DetectedObject[];
}

export const BoundingBoxCanvas: React.FC<BoundingBoxCanvasProps> = ({
  imageUri,
  predictions,
}) => {
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState({ width: 640, height: 640 });

  const onImageLayout = (e: any) => {
    const { width, height } = e.nativeEvent.layout;
    setContainerSize({ width, height });

    Image.getSize(
      imageUri,
      (w, h) => {
        if (w > 0 && h > 0) setNaturalSize({ width: w, height: h });
      },
      () => {}
    );
  };

  const scale = Math.min(
    containerSize.width / naturalSize.width,
    containerSize.height / naturalSize.height,
  );
  const offsetX = (containerSize.width - naturalSize.width * scale) / 2;
  const offsetY = (containerSize.height - naturalSize.height * scale) / 2;

  return (
    <View style={styles.container} onLayout={onImageLayout}>
      <Image source={{ uri: imageUri }} style={styles.image} resizeMode="contain" />

      {containerSize.width > 0 && containerSize.height > 0 &&
        predictions.map((pred, index) => {
          if (!pred.bbox || pred.bbox.length < 4) return null;
          const [x1, y1, x2, y2] = pred.bbox;
          const left = offsetX + x1 * scale;
          const top = offsetY + y1 * scale;
          const width = (x2 - x1) * scale;
          const height = (y2 - y1) * scale;

          const info = getCategoryInfo(pred.category);
          const boxColor = info.chartColor || '#059669';

          return (
            <View
              key={pred.id || index}
              style={[
                styles.boundingBox,
                {
                  left: Math.max(0, left),
                  top: Math.max(0, top),
                  width: Math.max(20, width),
                  height: Math.max(20, height),
                  borderColor: boxColor,
                  backgroundColor: `${boxColor}20`,
                },
              ]}
            >
              <View style={[styles.tag, { backgroundColor: boxColor }]}>
                <Text style={styles.tagText}>
                  {info.labelVi} {Math.round(pred.confidence * 100)}%
                </Text>
              </View>
            </View>
          );
        })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 320,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  boundingBox: {
    position: 'absolute',
    borderWidth: 2.5,
    borderRadius: 6,
  },
  tag: {
    position: 'absolute',
    top: -20,
    left: -2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
