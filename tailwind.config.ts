import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: '#1d4f7a', dark: '#143a5a', light: '#e8f1f8', accent: '#0ea5b7' } },
      fontFamily: { khmer: ['"Khmer OS Battambang"', 'Battambang', 'system-ui', 'sans-serif'], head: ['"Khmer OS Muol Light"', 'Moul', '"Khmer OS Battambang"', 'Battambang', 'sans-serif'] },
    },
  },
  plugins: [],
};
export default config;
