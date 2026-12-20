const React = require("react");
const { View } = require("react-native");

const Icon = (props) => React.createElement(View, props);

module.exports = new Proxy(
  {},
  {
    get: (_target, property) =>
      property === "__esModule" ? true : Icon,
  }
);
