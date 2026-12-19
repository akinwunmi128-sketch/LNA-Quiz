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
        background: "var(--background)",
        foreground: "var(--foreground)",
        brand: {
          lime: "#0A08AB",
          limeDeep: "#070580",
          teal: "#2563EB",
          tealSoft: "#3B82F6",
          ink: "#0D0F0E",
          muted: "#5B6472",
          canvas: "#F4F6F9",
        },
      },
      boxShadow: {
        card: "0 10px 30px rgba(13, 15, 14, 0.06)",
        lime: "0 10px 24px rgba(10, 8, 171, 0.28)",
        dark: "0 10px 24px rgba(13, 15, 14, 0.18)",
      },
      borderRadius: {
        "4xl": "28px",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-jakarta)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
