/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Tokens semânticos do tema escuro (usados pelo design system).
        bg: "#0b0f17",
        surface: "#0f1521",
        panel: "rgba(0,0,0,0.20)",
        border: "#1f2937", // gray-800
        brand: {
          DEFAULT: "#0ea5e9", // sky-500
          fg: "#7dd3fc", // sky-300
        },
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
