import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: '#1d4f7a', dark: '#143a5a', light: '#e8f1f8', accent: '#0ea5b7' } },
      fontFamily: { khmer: ['"Noto Sans Khmer"', 'system-ui', 'sans-serif'], moul: ['Moul', '"Noto Sans Khmer"', 'serif'] },
    },
  },
  plugins: [],
};
export default config;
