const React = require("react");
const { View } = require("react-native");

const GestureHandlerRootView = View;
const GestureDetector = ({ children }) => children ?? null;
const createGesture = () => {
  const gesture = {};
  for (const method of [
    "activeOffsetX",
    "activeOffsetY",
    "onBegin",
    "onEnd",
    "onFinalize",
    "onStart",
    "onUpdate",
    "failOffsetX",
    "failOffsetY",
  ]) {
    gesture[method] = () => gesture;
  }
  return gesture;
};

module.exports = {
  GestureHandlerRootView,
  GestureDetector,
  Gesture: {
    Pan: createGesture,
    Tap: createGesture,
  },
  PanGestureHandler: View,
  TapGestureHandler: View,
  State: {
    BEGAN: 2,
    ACTIVE: 4,
    END: 5,
  },
};
