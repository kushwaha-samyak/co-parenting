module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        forest: "#2E6B5A",
        ink: "#1B2422",
        paper: "#F6F7F4",
        muted: "#55605C",
      },
    },
  },
  plugins: [],
};
