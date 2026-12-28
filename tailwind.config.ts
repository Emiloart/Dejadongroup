import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        warm: "#FAF5EC",
        orangeAction: "#B3450A",
        agriculture: "#3E6936",
        forest: "#063D30",
        stone: { 500: "#69635E" },
        ink: "#241F19"
      },
      fontSize: {
        xs: ["0.8125rem", "1.25rem"],
        sm: ["0.9375rem", "1.375rem"]
      },
      borderRadius: {
        card: "8px"
      }
    }
  },
  plugins: []
};

export default config;
