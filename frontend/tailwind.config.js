export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      colors: {
        forensiq: {
          navy: "#0B1221",
          navyLight: "#131F38",
          surface: "#F3F6FB",
          accent: "#1D4ED8",
          teal: "#0D9488",
        },
      },
    },
  },
  plugins: [],
};
