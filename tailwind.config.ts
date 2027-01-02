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
        navy: {
          50: "#f0f4f8",
          100: "#d9e2ec",
          200: "#bcccdc",
          500: "#395c8b",
          700: "#263c59",
          800: "#20324a",
          900: "#162336",
        },
        brand: {
          50: "#f0f4f8",
          100: "#d9e2ec",
          500: "#395c8b",
          600: "#20324a",
          700: "#18273a",
          800: "#121d2c",
          900: "#0d1520",
        },
      },
    },
  },
  plugins: [],
};

export default config;
