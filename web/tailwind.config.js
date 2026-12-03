/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        clinica: {
          primario: "#0F766E",
          secundario: "#FFFFFF",
        },
      },
    },
  },
  plugins: [],
};
