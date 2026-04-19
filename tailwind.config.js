/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        display: ["Instrument Sans", "system-ui", "sans-serif"],
      },
      colors: {
        ink: { 950: "#0c0f14", 900: "#12161e", 800: "#1a2029", 700: "#252d3a" },
        moss: { 400: "#6ee7a8", 500: "#34d399", 600: "#059669" },
        amber: { 450: "#f0b429" },
      },
    },
  },
  plugins: [],
};
