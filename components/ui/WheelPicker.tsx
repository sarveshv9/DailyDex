import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { Theme } from "../../styles/shared";
import * as Haptics from "../../utils/haptics";
import { G2View } from "./G2View";

export interface WheelPickerOption {
  label: string;
  value: string;
}

export interface WheelPickerProps {
  options: WheelPickerOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  infinite?: boolean;
  width?: number;
  accessibilityLabel?: string;
  theme?: Theme;
}

const ITEM_HEIGHT = 40;
const VISIBLE_COUNT = 5; // 2 above, 1 center selected, 2 below
const CONTAINER_HEIGHT = ITEM_HEIGHT * VISIBLE_COUNT; // 200px
const CENTER_OFFSET = ITEM_HEIGHT * 2; // 80px padding top & bottom

interface WheelRowProps {
  label: string;
  idx: number;
  distanceTier: 0 | 1 | 2;
  textColor: string;
  secondaryColor: string;
  boldFont: string;
  mediumFont: string;
  onPress: (idx: number) => void;
  webItemStyle?: any;
}

const WheelRow = React.memo<WheelRowProps>(
  ({
    label,
    idx,
    distanceTier,
    textColor,
    secondaryColor,
    boldFont,
    mediumFont,
    onPress,
    webItemStyle,
  }) => {
    const isSelected = distanceTier === 0;
    const opacity = distanceTier === 0 ? 1 : distanceTier === 1 ? 0.48 : 0.22;
    const scale = distanceTier === 0 ? 1 : distanceTier === 1 ? 0.92 : 0.84;

    return (
      <Pressable
        onPress={() => onPress(idx)}
        style={[styles.itemRow, webItemStyle]}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
      >
        <Text
          style={[
            styles.itemText,
            {
              color: isSelected ? textColor : secondaryColor,
              fontFamily: isSelected ? boldFont : mediumFont,
              opacity,
              transform: [{ scale }],
            },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
);
WheelRow.displayName = "WheelRow";

/**
 * Custom cross-platform iOS-style wheel picker column.
 * Memoized rows + guarded scroll sync prevent flicker during selection and scrolling.
 */
export const WheelPicker: React.FC<WheelPickerProps> = ({
  options,
  value,
  onValueChange,
  infinite = false,
  width = 68,
  accessibilityLabel,
  theme: customTheme,
}) => {
  const { theme: contextTheme } = useTheme();
  const theme = customTheme ?? contextTheme;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isUserScrolling = useRef(false);
  const isProgrammaticScroll = useRef(false);
  const hasInitialScrolled = useRef(false);
  const lastEmittedValue = useRef<string | undefined>(value);
  const webSettleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nativeDragTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const count = options.length;
  const renderedOptions = useMemo(() => {
    if (!infinite || count === 0) return options;
    return [...options, ...options, ...options];
  }, [options, infinite, count]);

  const baseIndex = useMemo(() => {
    const idx = options.findIndex((o) => o.value === value);
    const safeIdx = idx >= 0 ? idx : 0;
    return infinite ? count + safeIdx : safeIdx;
  }, [options, value, infinite, count]);

  const [activeRenderedIndex, setActiveRenderedIndex] = useState(baseIndex);

  const scrollToIndex = useCallback((idx: number, animated: boolean) => {
    if (progTimer.current) clearTimeout(progTimer.current);
    isProgrammaticScroll.current = true;
    scrollRef.current?.scrollTo({
      y: idx * ITEM_HEIGHT,
      animated,
    });
    progTimer.current = setTimeout(
      () => {
        isProgrammaticScroll.current = false;
      },
      animated ? 280 : 40
    );
  }, []);

  // Only jump-scroll when `value` changes externally (e.g. preset chip tapped),
  // NEVER when `value` matches what this wheel just emitted.
  useEffect(() => {
    if (count === 0) return;
    if (value === lastEmittedValue.current) return;
    if (isUserScrolling.current) return;

    lastEmittedValue.current = value;
    setActiveRenderedIndex(baseIndex);
    scrollToIndex(baseIndex, false);
  }, [baseIndex, count, value, scrollToIndex]);

  // Initial scroll on mount
  useEffect(() => {
    if (count === 0) return;
    const timer = setTimeout(() => {
      scrollToIndex(baseIndex, false);
    }, 10);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (webSettleTimer.current) clearTimeout(webSettleTimer.current);
      if (nativeDragTimer.current) clearTimeout(nativeDragTimer.current);
      if (progTimer.current) clearTimeout(progTimer.current);
    };
  }, []);

  const commitIndex = useCallback(
    (rawIdx: number, snapAnimated = false, recenter = true) => {
      if (count === 0) return;
      const clamped = Math.max(0, Math.min(renderedOptions.length - 1, rawIdx));
      const realIdx = ((clamped % count) + count) % count;
      const picked = options[realIdx];

      if (recenter && infinite && (clamped < count || clamped >= count * 2)) {
        const centeredIdx = count + realIdx;
        setActiveRenderedIndex(centeredIdx);
        scrollToIndex(centeredIdx, false);
      } else {
        setActiveRenderedIndex(clamped);
        if (snapAnimated) {
          scrollToIndex(clamped, true);
        }
      }

      if (picked && picked.value !== lastEmittedValue.current) {
        lastEmittedValue.current = picked.value;
        Haptics.selectionAsync();
        onValueChange?.(picked.value);
      }
    },
    [count, renderedOptions.length, options, infinite, onValueChange, scrollToIndex]
  );

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isProgrammaticScroll.current) return;

    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(
      0,
      Math.min(renderedOptions.length - 1, Math.round(y / ITEM_HEIGHT))
    );

    if (idx !== activeRenderedIndex) {
      setActiveRenderedIndex(idx);
    }

    if (Platform.OS === "web") {
      if (webSettleTimer.current) clearTimeout(webSettleTimer.current);
      webSettleTimer.current = setTimeout(() => {
        isUserScrolling.current = false;
        commitIndex(idx, true, true);
      }, 110);
    }
  };

  const handleScrollBeginDrag = () => {
    isUserScrolling.current = true;
    if (nativeDragTimer.current) clearTimeout(nativeDragTimer.current);
  };

  const handleScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.round(y / ITEM_HEIGHT);
    if (nativeDragTimer.current) clearTimeout(nativeDragTimer.current);
    nativeDragTimer.current = setTimeout(() => {
      isUserScrolling.current = false;
      commitIndex(idx, true, true);
    }, 90);
  };

  const handleMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (nativeDragTimer.current) clearTimeout(nativeDragTimer.current);
    isUserScrolling.current = false;
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.round(y / ITEM_HEIGHT);
    commitIndex(idx, false, true);
  };

  const handleItemPress = useCallback(
    (idx: number) => {
      if (webSettleTimer.current) clearTimeout(webSettleTimer.current);
      if (nativeDragTimer.current) clearTimeout(nativeDragTimer.current);
      isUserScrolling.current = false;
      // Smoothly scroll to the tapped item and commit without mid-animation recentering
      commitIndex(idx, true, false);
    },
    [commitIndex]
  );

  const webScrollStyle =
    Platform.OS === "web"
      ? ({
          scrollSnapType: "y mandatory",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        } as any)
      : undefined;

  const webItemStyle = useMemo(
    () =>
      Platform.OS === "web"
        ? ({
            scrollSnapAlign: "center",
          } as any)
        : undefined,
    []
  );

  return (
    <View
      style={[styles.columnContainer, { width, height: CONTAINER_HEIGHT }]}
      accessibilityLabel={accessibilityLabel}
    >
      <ScrollView
        ref={scrollRef}
        style={webScrollStyle}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        snapToAlignment="center"
        decelerationRate="fast"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        contentOffset={
          Platform.OS === "ios"
            ? { x: 0, y: baseIndex * ITEM_HEIGHT }
            : undefined
        }
        onContentSizeChange={() => {
          if (!hasInitialScrolled.current && !isUserScrolling.current && count > 0) {
            hasInitialScrolled.current = true;
            scrollToIndex(baseIndex, false);
          }
        }}
        contentContainerStyle={{
          paddingVertical: CENTER_OFFSET,
        }}
      >
        {renderedOptions.map((item, idx) => {
          const distance = Math.abs(idx - activeRenderedIndex);
          const distanceTier: 0 | 1 | 2 = distance === 0 ? 0 : distance === 1 ? 1 : 2;

          return (
            <WheelRow
              key={`${item.value}-${idx}`}
              label={item.label}
              idx={idx}
              distanceTier={distanceTier}
              textColor={theme.colors.text}
              secondaryColor={theme.colors.textSecondary}
              boldFont={theme.fonts.bold}
              mediumFont={theme.fonts.medium}
              onPress={handleItemPress}
              webItemStyle={webItemStyle}
            />
          );
        })}
      </ScrollView>
    </View>
  );
};

export interface WheelPickerWrapperProps {
  children: React.ReactNode;
  theme?: Theme;
}

/**
 * Wraps WheelPicker columns with the centered iOS-style highlight bar.
 */
export const WheelPickerWrapper: React.FC<WheelPickerWrapperProps> = ({
  children,
  theme: customTheme,
}) => {
  const { theme: contextTheme } = useTheme();
  const theme = customTheme ?? contextTheme;

  return (
    <G2View style={styles.wrapper}>
      <G2View
        pointerEvents="none"
        style={[
          styles.highlightBar,
          {
            backgroundColor: theme.colors.surfaceMuted,
          },
        ]}
      />
      <View style={styles.columnsRow}>{children}</View>
    </G2View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: "relative",
    height: CONTAINER_HEIGHT,
    borderRadius: 20,
    borderCurve: "continuous",
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  highlightBar: {
    position: "absolute",
    left: 10,
    right: 10,
    top: CENTER_OFFSET,
    height: ITEM_HEIGHT,
    borderRadius: 12,
    borderCurve: "continuous",
  },
  columnsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  columnContainer: {
    overflow: "hidden",
  },
  itemRow: {
    height: ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  itemText: {
    fontSize: 21,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
});
