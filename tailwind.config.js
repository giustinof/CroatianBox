/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './lib/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        adriatic: {
          DEFAULT: '#00A896',
          dark: '#028090',
          light: '#E0F7F4',
        },
        flame: {
          DEFAULT: '#FF5A36',
          dark: '#C93B1B',
          light: '#FFEAE5',
        },
        gold: {
          DEFAULT: '#FFB703',
          dark: '#CC9200',
          light: '#FFF6DB',
        },
        spicy: {
          DEFAULT: '#8338EC',
          dark: '#5E1FB8',
          light: '#F3EBFF',
        },
        correct: {
          DEFAULT: '#58CC02',
          dark: '#46A302',
        },
        danger: {
          DEFAULT: '#FF4B4B',
          dark: '#CC3B3B',
        },
        surface: {
          light: '#F7F9FC',
          dark: '#0B132B',
          cardDark: '#16213E',
        },
      },
      fontFamily: {
        sans: ['var(--font-nunito)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
