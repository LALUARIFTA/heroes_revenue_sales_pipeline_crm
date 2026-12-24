export default {
  content: {
    relative: true,
    files: ['./frontend/index.html', './frontend/src/**/*.js'],
  },
  theme: {
    extend: {
      fontFamily: { sans: ['Inter Variable', 'system-ui', 'sans-serif'] },
      colors: {
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
        },
        accent: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
        },
      },
      boxShadow: {
        '2xs': '0 1px 2px rgb(15 23 42 / 0.04)',
        xs: '0 1px 2px rgb(15 23 42 / 0.08)',
      },
    },
  },
};
