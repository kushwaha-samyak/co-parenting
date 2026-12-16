// The default preset only resolves iOS modules; this runs the same tests as Android.
module.exports = {
  ...require("./jest.config"),
  preset: "jest-expo/android",
};
