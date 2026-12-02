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
        spark: "#5C1FD0",
        deep: "#2F1AA3",
        lilac: "#BA8CEE",
        ink: "#252829",
        chalk: "#F1F5F6",
        lavender: "#F4F2FF",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "buildemics-gradient": "linear-gradient(135deg, #BA8CEE 0%, #5C1FD0 50%, #2F1AA3 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
