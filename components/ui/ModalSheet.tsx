import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { AnimatedG2View } from "./G2View";
import { useTheme } from "../../context/ThemeContext";
import { useAppHaptics } from "../../hooks/useAppHaptics";
import { getSharedStyles, Theme } from "../../styles/shared";
import { DecisionModalHost } from "./DecisionModal";
import { PressableScale } from "./PressableScale";

const SCREEN_HEIGHT = Dimensions.get("window").height || 800;

export interface ModalSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  showHandle?: boolean;
  showCloseButton?: boolean;
  theme?: Theme;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  children,
  contentContainerStyle,
  showHandle = true,
  showCloseButton = true,
  theme: customTheme,
}) => {
  const { theme: contextTheme } = useTheme();
  const theme = customTheme ?? contextTheme;
  const insets = useSafeAreaInsets();
  const { soft } = useAppHaptics();
  const reducedMotion = useReducedMotion();
  const shared = useMemo(() => getSharedStyles(theme), [theme]);
  const styles = useMemo(() => getStyles(theme, insets.bottom), [theme, insets.bottom]);

  const [prevVisible, setPrevVisible] = useState(visible);
  const [isExiting, setIsExiting] = useState(false);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (!visible && prevVisible && !reducedMotion) {
      setIsExiting(true);
    } else if (visible && isExiting) {
      setIsExiting(false);
    }
  }

  const backdropOpacity = useSharedValue(visible ? 1 : 0);
  const sheetTranslateY = useSharedValue(visible ? 0 : SCREEN_HEIGHT);

  useEffect(() => {
    if (visible) {
      backdropOpacity.value = 0;
      sheetTranslateY.value = reducedMotion ? 0 : SCREEN_HEIGHT;
      backdropOpacity.value = withTiming(1, {
        duration: MOTION.duration.fast,
        easing: MOTION.easing.easeOut,
      });
      if (!reducedMotion) {
        sheetTranslateY.value = withSpring(0, MOTION.spring.snappy);
      }
    } else if (isExiting) {
      backdropOpacity.value = withTiming(0, {
        duration: MOTION.duration.fast,
        easing: MOTION.easing.easeInOut,
      });
      sheetTranslateY.value = withTiming(
        SCREEN_HEIGHT,
        {
          duration: MOTION.duration.fast,
          easing: MOTION.easing.easeInOut,
        },
        (finished) => {
          if (finished) {
            runOnJS(setIsExiting)(false);
          }
        }
      );
    }
  }, [visible, isExiting, backdropOpacity, sheetTranslateY, reducedMotion]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(8)
        .onUpdate((e) => {
          if (e.translationY > 0) {
            sheetTranslateY.value = e.translationY;
          }
        })
        .onEnd((e) => {
          if (e.translationY > 90 || e.velocityY > 750) {
            runOnJS(soft)();
            runOnJS(onClose)();
          } else {
            sheetTranslateY.value = reducedMotion
              ? 0
              : withSpring(0, MOTION.spring.snappy);
          }
        }),
    [onClose, soft, sheetTranslateY, reducedMotion]
  );

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const handleBackdropClose = () => {
    onClose();
  };

  const handleCloseButton = () => {
    soft();
    onClose();
  };

  const showModal = visible || isExiting;
  if (!showModal) return null;

  return (
    <Modal
      visible={showModal}
      transparent
      animationType="none"
      onRequestClose={handleBackdropClose}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.container}
        >
          <Animated.View style={[shared.modalBackdrop, backdropAnimatedStyle]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={handleBackdropClose} />
          </Animated.View>

          <AnimatedG2View style={[styles.sheet, contentContainerStyle, sheetAnimatedStyle]}>
            <GestureDetector gesture={panGesture}>
              <View>
                {showHandle && <View style={shared.modalHandle} />}

                {(title || showCloseButton) && (
                  <View style={shared.modalHeader}>
                    <View style={styles.titleContainer}>
                      {title && <Text style={shared.modalTitle}>{title}</Text>}
                      {subtitle && <Text style={shared.modalSubtitle}>{subtitle}</Text>}
                    </View>

                    {showCloseButton && (
                      <PressableScale
                        onPress={handleCloseButton}
                        scaleTo={0.94}
                        contentStyle={[shared.modalCloseButton, styles.closeButtonMargin]}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                      >
                        <Ionicons
                          name="close"
                          size={22}
                          color={theme.colors.textSecondary}
                        />
                      </PressableScale>
                    )}
                  </View>
                )}
              </View>
            </GestureDetector>

            {children}
          </AnimatedG2View>
          {visible && <DecisionModalHost />}
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const getStyles = (theme: Theme, bottomInset: number = 0) => {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: theme.colors.surfaceElevated,
      borderTopLeftRadius: theme.borderRadius.lg + 8,
      borderCurve: "continuous",
      borderTopRightRadius: theme.borderRadius.lg + 8,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: Math.max(bottomInset, Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg),
      paddingTop: theme.spacing.sm,
      maxHeight: "90%",
      borderTopWidth: 1,
      borderColor: theme.isDarkMode ? theme.colors.rimHighlight : theme.colors.border,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.15,
          shadowRadius: 16,
        },
        android: {
          elevation: 16,
        },
      }),
    },
    titleContainer: {
      flex: 1,
    },
    closeButtonMargin: {
      marginLeft: theme.spacing.md,
    },
  });
};
