import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#090909',
        surface: '#121212',
        card: '#191919',
        primary: {
          DEFAULT: '#E50914',
          hover: '#FF2638',
        },
        accent: '#FF2638',
        foreground: '#FFFFFF',
        muted: '#A3A3A3',
        border: '#292929',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        cinema: '0 20px 50px rgba(0, 0, 0, 0.75)',
        glow: '0 0 24px rgba(229, 9, 20, 0.35)',
        'glow-soft': '0 0 18px rgba(255, 38, 56, 0.2)',
      },
      backgroundImage: {
        'hero-left': 'linear-gradient(90deg, #090909 0%, rgba(9,9,9,0.88) 40%, rgba(9,9,9,0.3) 72%, rgba(9,9,9,0.12) 100%)',
        'hero-bottom': 'linear-gradient(180deg, rgba(9,9,9,0.6) 0%, rgba(9,9,9,0.15) 35%, rgba(9,9,9,0.72) 76%, #090909 100%)',
      },
      animation: {
        'pulse-subtle': 'pulseSubtle 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.25s ease-out',
      },
      keyframes: {
        pulseSubtle: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '0.9' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
