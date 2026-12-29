/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FDFCF8',
          100: '#FAF7EF',
          200: '#F3EEE0',
          300: '#E8E1CE',
        },
        turf: {
          300: '#7FA95C',
          400: '#5E8C42',
          500: '#44702F',
          600: '#33591F',
          700: '#284618',
          800: '#1C3312',
          900: '#12240B',
        },
        lime: {
          300: '#D4F24B',
          400: '#C2E82E',
          500: '#A8D61A',
          600: '#8AB812',
        },
        clay: {
          500: '#B4552D',
          600: '#9A4522',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(28, 51, 18, 0.08), 0 4px 14px rgba(28, 51, 18, 0.06)',
        pop: '0 2px 8px rgba(28, 51, 18, 0.18)',
      },
      fontFamily: {
        sans: [
          'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui',
          'Roboto', '"Helvetica Neue"', '"Segoe UI"', '"Apple SD Gothic Neo"',
          '"Noto Sans KR"', '"Malgun Gothic"', 'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'Menlo', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
