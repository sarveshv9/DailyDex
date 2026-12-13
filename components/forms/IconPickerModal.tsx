import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { useAppHaptics } from "../../hooks/useAppHaptics";
import { getRoutineIcon, ICON_GROUPS } from "../../utils/utils";

import { getSharedStyles } from "../../styles/shared";
import { themeTokens } from "../../constants/themeTokens";
import { G2View } from "../ui/G2View";

export interface IconPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectIcon: (iconKey: string) => void;
  activeColor?: string;
  currentIconKey?: string;
}

export const IconPickerModal: React.FC<IconPickerModalProps> = ({
  visible,
  onClose,
  onSelectIcon,
  activeColor,
  currentIconKey,
}) => {
  const { theme } = useTheme();
  const { selection } = useAppHaptics();
  const shared = React.useMemo(() => getSharedStyles(theme), [theme]);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const highlightColor = activeColor || theme.colors.primary;

  const currentCategory = ICON_GROUPS[activeCategoryIndex] || ICON_GROUPS[0];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={shared.modalOverlay} onPress={onClose}>
        <Pressable style={[shared.modalContent, styles.card]} onPress={(e) => e.stopPropagation()}>
          <View style={shared.modalHeader}>
            <View>
              <Text style={shared.modalTitle}>
                Choose an Icon
              </Text>
              <Text style={shared.modalSubtitle}>
                Pick an icon for this ritual
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={shared.modalCloseButton}
            >
              <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
            </Pressable>
          </View>

          {/* Category Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContainer}
          >
            {ICON_GROUPS.map((grp, idx) => {
              const isActive = activeCategoryIndex === idx;
              return (
                <Pressable
                  key={grp.category}
                  style={[
                    styles.tab,
                    { backgroundColor: isActive ? highlightColor : theme.colors.surfaceMuted },
                  ]}
                  onPress={() => {
                    selection();
                    setActiveCategoryIndex(idx);
                  }}
                >
                  <Text
                    style={[
                      styles.tabText,
                      {
                        fontFamily: isActive ? theme.fonts.bold : theme.fonts.medium,
                        color: isActive ? theme.colors.onPrimary : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    {grp.category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Icon Grid */}
          <FlatList
            key={currentCategory.category}
            data={currentCategory.icons}
            keyExtractor={(item) => item.key}
            numColumns={4}
            style={styles.gridScroll}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={styles.columnWrapper}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isSelected = currentIconKey === item.key;
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.gridItem,
                    pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] },
                  ]}
                  onPress={() => {
                    selection();
                    onSelectIcon(item.key);
                    onClose();
                  }}
                >
                  <G2View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: isSelected ? highlightColor : theme.colors.primarySoft,
                        borderColor: isSelected ? highlightColor : theme.colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={getRoutineIcon(item.key)}
                      size={24}
                      color={isSelected ? theme.colors.onPrimary : theme.colors.primaryText}
                    />
                  </G2View>
                  <Text
                    style={[
                      styles.gridLabel,
                      {
                        color: theme.colors.text,
                        fontFamily: isSelected ? theme.fonts.bold : theme.fonts.regular,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  card: {
    width: "100%",
    maxWidth: 400,
    maxHeight: 520,
    borderRadius: 24,
    borderCurve: "continuous",
    padding: 20,
    shadowColor: themeTokens.colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  tabsContainer: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 12,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  tabText: {
    fontSize: 12,
  },
  gridScroll: {
    maxHeight: 340,
  },
  grid: {
    paddingTop: 8,
  },
  columnWrapper: {
    justifyContent: "space-between",
  },
  gridItem: {
    width: "23%",
    alignItems: "center",
    marginBottom: 16,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  gridLabel: {
    fontSize: 11,
    textAlign: "center",
  },
});
