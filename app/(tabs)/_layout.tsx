import { Ionicons } from '@expo/vector-icons';
import {
  MaterialTopTabBarProps,
  TopTabs as MaterialTopTabs,
} from 'expo-router/js-top-tabs';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  State as GestureState,
  PanGestureHandler,
  PanGestureHandlerStateChangeEvent,
} from 'react-native-gesture-handler';
import Reanimated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '../../components/ui/GlassSurface';
import { MOTION } from '../../constants/motion';
import { useTheme } from '../../context/ThemeContext';
import { useAppHaptics } from '../../hooks/useAppHaptics';

interface TabIconScaleProps {
  focused: boolean;
  pressed: boolean;
  children: React.ReactNode;
}

function TabIconScale({ focused, pressed, children }: TabIconScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const wasFocused = useRef(focused);

  useEffect(() => {
    if (reduceMotion) {
      scale.value = 1;
      wasFocused.current = focused;
      return;
    }

    if (pressed) {
      scale.value = withTiming(0.9, {
        duration: MOTION.duration.instant,
        easing: MOTION.easing.easeOut,
      });
    } else if (focused && !wasFocused.current) {
      scale.value = withSequence(
        withTiming(1.14, {
          duration: MOTION.duration.instant,
          easing: MOTION.easing.easeOut,
        }),
        withSpring(1, MOTION.spring.tactile)
      );
    } else {
      scale.value = withSpring(1, MOTION.spring.tactile);
    }

    wasFocused.current = focused;
  }, [focused, pressed, reduceMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Reanimated.View style={[styles.iconWrapper, animStyle]}>
      {children}
    </Reanimated.View>
  );
}

function CustomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  position,
}: MaterialTopTabBarProps) {
  const { theme } = useTheme();
  const haptics = useAppHaptics();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(16, insets.bottom + 8);
  const prevIndex = useRef(state.index);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);

  const tabBarWidth = width * 0.9;
  const tabWidth = tabBarWidth / state.routes.length;
  type TabRoute = (typeof state.routes)[number];

  // Android hardware back button: return to 'index' (Home) tab if on another tab
  useEffect(() => {
    const onBackPress = () => {
      const currentRoute = state.routes[state.index]?.name;
      if (currentRoute !== 'index') {
        const homeRoute = state.routes.find((r: TabRoute) => r.name === 'index');
        if (homeRoute) {
          navigateToTab(homeRoute.key);
          return true;
        }
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [state.index, state.routes, navigateToTab]);

  // Use interpolation to move the indicator in sync with pager swipe progress
  const translateX = position.interpolate({
    inputRange: state.routes.map((_: TabRoute, i: number) => i),
    outputRange: state.routes.map((_: TabRoute, i: number) => i * tabWidth),
  });

  // Add haptic feedback when active tab changes
  useEffect(() => {
    if (prevIndex.current !== state.index) {
      haptics.selection();
      prevIndex.current = state.index;
    }
  }, [state.index, haptics]);

  const onHandlerStateChange = (event: PanGestureHandlerStateChangeEvent) => {
    if (event.nativeEvent.state === GestureState.END) {
      const { translationX, velocityX } = event.nativeEvent;

      // Determine if we should switch tabs based on swipe distance or velocity
      const shouldSwitch = Math.abs(translationX) > tabWidth / 3 || Math.abs(velocityX) > 500;

      if (shouldSwitch) {
        let targetIndex = state.index;

        if (translationX > 0 || velocityX > 0) {
          targetIndex = Math.max(0, state.index - 1);
        } else if (translationX < 0 || velocityX < 0) {
          targetIndex = Math.min(state.routes.length - 1, state.index + 1);
        }

        if (targetIndex !== state.index) {
          navigateToTab(state.routes[targetIndex].key);
        }
      }
    }
  };

  const floatingShadow =
    Platform.OS === 'android'
      ? { elevation: 8 }
      : {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: theme.isDarkMode ? 0.36 : 0.12,
          shadowRadius: 16,
        };

  return (
    <View style={[styles.tabBarContainer, { bottom: bottomOffset }]}>
      <PanGestureHandler
        onHandlerStateChange={onHandlerStateChange}
        activeOffsetX={[-15, 15]}
        failOffsetY={[-25, 25]}
      >
        <View
          style={[
            styles.tabBarOuter,
            floatingShadow,
            { width: tabBarWidth },
          ]}
        >
          <GlassSurface
            variant="elevated"
            style={[
              styles.tabBar,
              {
                width: tabBarWidth,
                borderWidth: 1,
                borderColor: theme.isDarkMode
                  ? theme.colors.rimHighlight
                  : theme.colors.border,
              },
            ]}
          >
            {/* Background icons (outlined) - each in their own position */}
            {state.routes.map((route: TabRoute, index: number) => {
              const { options } = descriptors[route.key];
              const icon = options.tabBarIcon as (props: {
                focused: boolean;
                color: string;
              }) => React.ReactNode;

              return (
                <View
                  key={`bg-${route.key}`}
                  style={[styles.backgroundIconContainer, { left: index * tabWidth, width: tabWidth }]}
                >
                  <TabIconScale
                    focused={state.index === index}
                    pressed={pressedIndex === index}
                  >
                    {icon({
                      focused: false,
                      color: theme.colors.textSecondary,
                    })}
                  </TabIconScale>
                </View>
              );
            })}

            {/* Sliding pill indicator with foreground icons */}
            <RNAnimated.View
              style={[
                styles.indicator,
                {
                  width: tabWidth,
                  backgroundColor: theme.colors.primary,
                  transform: [{ translateX }],
                },
              ]}
            >
              {/* Foreground icons (filled) - revealed as the indicator moves */}
              {state.routes.map((route: TabRoute, index: number) => {
                const { options } = descriptors[route.key];
                const icon = options.tabBarIcon as (props: {
                  focused: boolean;
                  color: string;
                }) => React.ReactNode;

                const iconTranslateX = position.interpolate({
                  inputRange: state.routes.map((_: TabRoute, i: number) => i),
                  outputRange: state.routes.map((_: TabRoute, i: number) => (i - index) * tabWidth),
                });

                return (
                  <RNAnimated.View
                    key={`fg-${route.key}`}
                    style={[
                      styles.foregroundIconContainer,
                      {
                        transform: [{ translateX: iconTranslateX }],
                      },
                    ]}
                  >
                    <TabIconScale
                      focused={state.index === index}
                      pressed={pressedIndex === index}
                    >
                      {icon({
                        focused: true,
                        color: theme.colors.onPrimary,
                      })}
                    </TabIconScale>
                  </RNAnimated.View>
                );
              })}
            </RNAnimated.View>

            {/* Pressable hit areas, layered on top */}
            {state.routes.map((route: TabRoute, index: number) => {
              const isFocused = state.index === index;

              const onPress = () => {
                if (!isFocused) {
                  haptics.light();
                }
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              };

              const onLongPress = () =>
                emitter.emit({ type: 'tabLongPress', target: route.key });

              return (
                <Pressable
                  key={`touch-${route.key}`}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  onPress={onPress}
                  onPressIn={() => setPressedIndex(index)}
                  onPressOut={() => setPressedIndex((curr) => (curr === index ? null : curr))}
                  onLongPress={onLongPress}
                  style={styles.tabBarButton}
                >
                  <View style={styles.iconWrapper} />
                </Pressable>
              );
            })}
          </GlassSurface>
        </View>
      </PanGestureHandler>
    </View>
  );
}

export default function TabLayout() {
  return (
    <MaterialTopTabs
      tabBar={(props: MaterialTopTabBarProps) => <CustomTabBar {...props} />}
      tabBarPosition="bottom"
      screenOptions={{
        tabBarShowLabel: false,
        animationEnabled: true,
        swipeEnabled: true,
      }}
    >
      <MaterialTopTabs.Screen
        name="todo"
        options={{
          tabBarLabel: 'Tasks',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'clipboard' : 'clipboard-outline'}
              size={24}
              color={String(color)}
            />
          ),
        }}
      />
      <MaterialTopTabs.Screen
        name="index"
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={24}
              color={String(color)}
            />
          ),
        }}
      />
      <MaterialTopTabs.Screen
        name="profile"
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={24}
              color={String(color)}
            />
          ),
        }}
      />
    </MaterialTopTabs>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    position: 'absolute',
    bottom: 30,
    left: 0,
    right: 0,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarOuter: {
    height: '100%',
    borderRadius: 99,
  },
  tabBar: {
    flexDirection: 'row',
    height: '100%',
    borderRadius: 99,
    overflow: 'hidden',
  },
  tabBarButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  iconWrapper: {
    height: '100%',
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  indicator: {
    position: 'absolute',
    height: '100%',
    borderRadius: 99,
    flexDirection: 'row',
    zIndex: 1,
    overflow: 'hidden',
  },
  backgroundIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    height: '100%',
    zIndex: 0,
  },
  foregroundIconContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
  },
});
