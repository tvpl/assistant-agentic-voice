/** @type {import('tailwindcss').Config} */
// Tokens semânticos via CSS variables (canais RGB) — permitem tema claro/escuro
// e modificadores de opacidade do Tailwind (ex.: bg-surface/70). Os valores das
// variáveis ficam em src/index.css (:root = escuro, [data-theme="light"] = claro).
const c = (v) => `rgb(var(${v}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: c("--c-bg"),
        surface: c("--c-surface"),
        panel: c("--c-panel"),
        border: c("--c-border"),
        fg: c("--c-fg"),
        muted: c("--c-muted"),
        brand: {
          DEFAULT: c("--c-brand"),
          600: c("--c-brand-600"),
          fg: c("--c-brand-fg"),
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
