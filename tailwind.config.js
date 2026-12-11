/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "var(--sf)", "system-ui", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "var(--sf)", "sans-serif"],
      },
    },
  },
  plugins: [],
};
