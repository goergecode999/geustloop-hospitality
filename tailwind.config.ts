import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: "#FCFBF8",
          100: "#F7F4EE",
          200: "#EFE9DF",
          300: "#E2D8C8",
        },
        karoo: {
          700: "#334155",
          800: "#1E293B",
          900: "#121820",
        },
        winelands: {
          50: "#EEF5F1",
          100: "#D6E8DF",
          200: "#AED1BF",
          500: "#2F7A5E",
          600: "#225E49",
          700: "#1A4B3A",
          800: "#13382B",
          900: "#0D271E",
        },
        terracotta: {
          50: "#FDF6F0",
          100: "#F9E8D9",
          400: "#D6955E",
          500: "#C27D46",
          600: "#A56230",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 4px 20px -2px rgba(18, 24, 32, 0.06)",
        card: "0 1px 3px rgba(18, 24, 32, 0.05), 0 1px 2px rgba(18, 24, 32, 0.03)",
      },
    },
  },
  plugins: [],
};

export default config;
