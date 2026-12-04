/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        espresso: {
          950: '#22130D',
          900: '#2C1A12',
          800: '#3E2723',
          700: '#4A2F23',
          600: '#5D4037',
          500: '#6D4C41',
          400: '#8D5B4C',
        },
        sand: {
          50: '#FAF7F2',
          100: '#F5EFE6',
          200: '#E6DDD0',
          300: '#D6C7B2',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
