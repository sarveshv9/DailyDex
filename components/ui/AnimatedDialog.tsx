import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MOTION } from "../../constants/motion";
import { useTheme } from "../../context/ThemeContext";

export interface AnimatedDialogProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  backdropColor?: string;
  overlayStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardAvoiding?: boolean;
  dismissOnBackdropPress?: boolean;
  statusBarTranslucent?: boolean;
}

export const AnimatedDialog: React.FC<AnimatedDialogProps> = ({
  visible,
  onClose,
  children,
  backdropColor,
  overlayStyle,
  contentStyle,
  keyboardAvoiding = false,
  dismissOnBackdropPress = true,
  statusBarTranslucent = true,
}) => {
  const { theme } = useTheme();
  const reducedMotion = useReducedMotion();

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

  const opacity = useSharedValue(visible ? 1 : 0);
  const scale = useSharedValue(visible ? 1 : 0.94);

  useEffect(() => {
    if (visible) {
      opacity.value = 0;
      scale.value = reducedMotion ? 1 : 0.94;
      opacity.value = withTiming(1, {
        duration: MOTION.duration.fast,
        easing: MOTION.easing.easeOut,
      });
      if (!reducedMotion) {
        scale.value = withSpring(1, MOTION.spring.snappy);
      }
    } else if (isExiting) {
      opacity.value = withTiming(
        0,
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
      if (!reducedMotion) {
        scale.value = withTiming(0.95, {
          duration: MOTION.duration.fast,
          easing: MOTION.easing.easeInOut,
        });
      }
    } else {
      opacity.value = 0;
      scale.value = 0.94;
    }
  }, [visible, isExiting, opacity, scale, reducedMotion]);

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const showModal = visible || isExiting;
  if (!showModal) return null;

  const resolvedBackdrop = backdropColor ?? theme.colors.scrim;

  const body = (
    <View style={[styles.overlay, overlayStyle]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: resolvedBackdrop },
          backdropAnimatedStyle,
        ]}
      >
        {dismissOnBackdropPress ? (
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        ) : null}
      </Animated.View>

      <Animated.View style={[styles.cardContainer, cardAnimatedStyle, contentStyle]}>
        {children}
      </Animated.View>
    </View>
  );

  return (
    <Modal
      visible={showModal}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={statusBarTranslucent}
    >
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  cardContainer: {
    width: "100%",
    alignItems: "center",
  },
});

export default AnimatedDialog;
