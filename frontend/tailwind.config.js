/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Tokens semânticos do tema escuro (usados pelo design system).
        bg: "#0a0e16",
        surface: "#111827", // gray-900
        panel: "rgba(255,255,255,0.03)",
        border: "#1f2937", // gray-800
        brand: {
          DEFAULT: "#0ea5e9", // sky-500
          600: "#0284c7", // sky-600
          fg: "#7dd3fc", // sky-300
        },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(0,0,0,0.3)",
        pop: "0 12px 40px -8px rgba(0,0,0,0.6)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(-4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.18s ease-out",
      },
    },
  },
  plugins: [],
};
