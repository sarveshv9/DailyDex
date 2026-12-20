// components/profile/MusicSelectionModal.tsx
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useCallback } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SONG_LIST } from "../../constants/songs";
import { Theme, getSharedStyles } from "../../styles/shared";
import { ModalSheet } from "../ui/ModalSheet";
import * as Haptics from "../../utils/haptics";
import { useAudio } from "../../context/AudioContext";
import { G2View } from "../ui/G2View";

type MusicSelectionModalProps = {
  visible: boolean;
  onClose: () => void;
  currentTheme: Theme;
  activeSongId: number;
  onSelectSong: (id: number) => void;
};

export function MusicSelectionModal({
  visible,
  onClose,
  currentTheme,
  activeSongId,
  onSelectSong,
}: MusicSelectionModalProps) {
  const styles = useMemo(() => getStyles(currentTheme), [currentTheme]);
  const { isPlaying } = useAudio();

  const handleSelect = useCallback(
    (id: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (id === 0) {
        onSelectSong(0);
        return;
      }
      if (activeSongId === id && isPlaying) {
        // Tap active song to pause
        onSelectSong(0);
      } else {
        onSelectSong(id);
      }
    },
    [activeSongId, isPlaying, onSelectSong]
  );

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      theme={currentTheme}
      title="Focus Music"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <G2View style={styles.listContainer}>
          {/* None Option */}
          <Pressable
            onPress={() => handleSelect(0)}
            accessibilityRole="button"
            accessibilityLabel="Mute audio / None"
            style={({ pressed }) => [
              styles.songRow,
              pressed && { opacity: 0.7 },
            ]}
          >
            <G2View
              style={[
                styles.iconBox,
                { backgroundColor: currentTheme.colors.surfaceMuted },
              ]}
            >
              <Ionicons
                name="volume-mute-outline"
                size={20}
                color={
                  activeSongId === 0
                    ? currentTheme.colors.primaryText
                    : currentTheme.colors.textSecondary
                }
              />
            </G2View>
            <Text
              style={[
                styles.songLabel,
                activeSongId === 0 && {
                  color: currentTheme.colors.primaryText,
                  fontFamily: currentTheme.fonts.bold,
                },
              ]}
            >
              None
            </Text>
            {activeSongId === 0 && (
              <Ionicons
                name="checkmark-circle"
                size={22}
                color={currentTheme.colors.primary}
              />
            )}
          </Pressable>

          <View style={styles.separator} />

          {/* Song Options */}
          {SONG_LIST.map((song, index) => {
            const isApplied = activeSongId === song.id;
            return (
              <View key={song.id}>
                <Pressable
                  onPress={() => handleSelect(song.id)}
                  accessibilityRole="button"
                  accessibilityLabel={song.title}
                  style={({ pressed }) => [
                    styles.songRow,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <G2View
                    style={[
                      styles.iconBox,
                      {
                        backgroundColor: isApplied
                          ? currentTheme.colors.primarySoft
                          : currentTheme.colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        isApplied && isPlaying
                          ? "volume-medium-outline"
                          : "musical-notes-outline"
                      }
                      size={20}
                      color={
                        isApplied
                          ? currentTheme.colors.primaryText
                          : currentTheme.colors.textSecondary
                      }
                    />
                  </G2View>

                  <Text
                    style={[
                      styles.songLabel,
                      isApplied && {
                        color: currentTheme.colors.primaryText,
                        fontFamily: currentTheme.fonts.bold,
                      },
                    ]}
                  >
                    {song.title}
                  </Text>

                  {isApplied && (
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color={currentTheme.colors.primary}
                    />
                  )}
                </Pressable>
                {index < SONG_LIST.length - 1 && (
                  <View style={styles.separator} />
                )}
              </View>
            );
          })}
        </G2View>
      </ScrollView>
    </ModalSheet>
  );
}

const getStyles = (theme: Theme) => {
  const shared = getSharedStyles(theme);
  return StyleSheet.create({
    scrollContent: {
      paddingBottom: 24,
    },
    listContainer: {
      backgroundColor: theme.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.lg,
      borderCurve: "continuous",
      paddingHorizontal: theme.spacing.md,
    },
    songRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: theme.spacing.md,
      gap: theme.spacing.md,
    },
    iconBox: {
      ...shared.iconTile,
      width: 40,
      height: 40,
      borderRadius: 12,
      borderCurve: "continuous",
    },
    songLabel: {
      flex: 1,
      fontSize: 16,
      fontFamily: theme.fonts.medium,
      color: theme.colors.text,
    },
    separator: {
      ...shared.divider,
    },
  });
};
