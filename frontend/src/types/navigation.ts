import type { NavigatorScreenParams } from '@react-navigation/native';
import type { HistoryItem } from './waste';

export type MainTabParamList = {
  Dashboard: undefined;
  Detection: { capturedImageUri?: string } | undefined;
  History: undefined;
  Guide: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  Camera: undefined;
  HistoryDetail: { item: HistoryItem };
};
