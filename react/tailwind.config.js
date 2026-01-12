/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        sky: {
          50: '#f2fbff',
          100: '#dff5ff',
          200: '#b6eaff',
          300: '#84daff',
          400: '#47c4ff',
          500: '#14a7ff',
          600: '#0788db',
          700: '#0b6caf',
          800: '#105a90',
          900: '#124a77',
        },
        leaf: {
          50: '#f2fff4',
          100: '#dcffe3',
          200: '#b3ffc4',
          300: '#78f59a',
          400: '#3fe06d',
          500: '#1cc956',
          600: '#11a643',
          700: '#128238',
          800: '#13662f',
          900: '#0f5326',
        },
        feather: {
          50: '#ffffff',
          100: '#fbfdff',
          200: '#f4f8ff',
          300: '#e8effb',
          400: '#d6e0f1',
          500: '#b7c6dd',
          600: '#8fa3bf',
          700: '#6d7f9a',
          800: '#56657c',
          900: '#444f63',
        },
        sunset: {
          50: '#fff5ef',
          100: '#ffe6d8',
          200: '#ffc7aa',
          300: '#ff9e74',
          400: '#ff6f3a',
          500: '#ff4a12',
          600: '#e8370a',
          700: '#bf2b08',
          800: '#972308',
          900: '#7a1f0b',
        },
      },
      boxShadow: {
        glass: '0 10px 40px rgba(2, 22, 44, 0.12)',
        lift: '0 18px 60px rgba(2, 22, 44, 0.18)',
      },
      backdropBlur: {
        glass: '18px',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -10px, 0)' },
        },
        pulseSoft: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.85' },
          '50%': { transform: 'scale(1.06)', opacity: '1' },
        },
      },
      animation: {
        floatSlow: 'floatSlow 6.5s ease-in-out infinite',
        pulseSoft: 'pulseSoft 1.8s ease-in-out infinite',
      },
    },
  },
  darkMode: 'class',
  plugins: [],
}
