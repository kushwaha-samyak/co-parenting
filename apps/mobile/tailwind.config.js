const themed = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: themed("forest"), soft: themed("forest-soft") },
        ink: themed("ink"),
        paper: themed("paper"),
        line: themed("line"),
        muted: themed("muted"),
        care: { DEFAULT: themed("care"), ink: themed("care-ink") },
        urgent: { DEFAULT: "#9B1C1C", soft: "#FDE7E7" },
      },
    },
  },
  plugins: [],
};
