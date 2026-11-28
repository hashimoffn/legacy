/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#08090D',
          secondary: '#111319',
          card: '#17191F',
          elevated: '#1E212A',
          border: '#292B31'
        },
        gold: {
          DEFAULT: '#D6B66D',
          light: '#F0DDA9',
          muted: '#9E844A',
          glow: 'rgba(214, 182, 109, 0.16)'
        },
        ivory: {
          DEFAULT: '#F5F5F5',
          secondary: '#999BA3',
          muted: '#686B75'
        }
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', '"Times New Roman"', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Segoe UI"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        'gold-sm': '0 0 18px -4px rgba(214, 182, 109, 0.22)',
        'gold-md': '0 0 32px -6px rgba(214, 182, 109, 0.30)',
        'luxury': '0 24px 60px -15px rgba(0, 0, 0, 0.78)'
      }
    }
  },
  plugins: []
};
