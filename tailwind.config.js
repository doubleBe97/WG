/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['"DM Serif Display"', 'serif'],
        body: ['Outfit', 'sans-serif'],
      },
      colors: {
        accent: '#c76b4a',
        'accent-dark': '#a8553a',
        cream: '#faf6f0',
        charcoal: '#1a1a1a',
      },
    },
  },
  plugins: [],
}
