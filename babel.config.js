module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Add this plugin block
  plugins: [
    ['module:react-native-dotenv', {
      "moduleName": "@env",
      "path": ".env",
    }]
  ]
};
