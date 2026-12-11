const expoPreset = require("jest-expo/jest-preset");

module.exports = {
  preset: "jest-expo",
  testMatch: ["**/*.test.ts?(x)"],
  clearMocks: true,
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace("/node_modules/", "/node_modules/(?!decode-uri-component/)"),
  ),
};
