/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./screens/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./lib/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#1B3A6B",
          light: "#2E5496",
          dark: "#102344",
        },
        accent: "#2563EB",
        correct: "#16A34A",
        wrong: "#B91C1C",
        surface: "#F5F7FA",
        border: "#E2E8F0",
        text: {
          DEFAULT: "#0F172A",
          muted: "#64748B",
        },
      },
    },
  },
  plugins: [],
};
