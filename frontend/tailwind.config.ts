import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#24133F',
          deep: '#180D2D',
          accent: '#E84A5B',
          'accent-warm': '#F28A32',
          'accent-soft': '#FFF0E9',
          'purple-soft': '#F3EFF8',
          text: '#292536',
          muted: '#777382',
          border: '#E9E5ED',
          surface: '#FFFFFF',
          page: '#FCFAFD',
          success: '#23845B',
          error: '#C83E4D',
        },
        primary: {
          50: '#F3EFF8',
          100: '#E9E5ED',
          200: '#D4CDDE',
          300: '#B6ADC4',
          400: '#5C4A78',
          500: '#24133F',
          600: '#24133F',
          700: '#180D2D',
          800: '#180D2D',
          900: '#140924',
        },
        secondary: {
          50: '#FFF0E9',
          100: '#FFE1D4',
          200: '#FFC7B0',
          300: '#F7A36A',
          400: '#F28A32',
          500: '#F28A32',
          600: '#E84A5B',
          700: '#C83E4D',
          800: '#A83240',
          900: '#7A2430',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        cairo: ['Cairo', 'Inter', 'system-ui', 'sans-serif'],
        almarai: ['Almarai', 'Inter', 'system-ui', 'sans-serif'],
      },
      minHeight: {
        touch: '44px',
      },
      minWidth: {
        touch: '44px',
      },
      borderRadius: {
        card: '20px',
        button: '12px',
        input: '12px',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(110deg, #E84A5B 0%, #F28A32 100%)',
        'hero-gradient': 'linear-gradient(135deg, rgba(36, 19, 63, 0.03) 0%, rgba(243, 239, 248, 0.8) 50%, rgba(255, 240, 233, 0.5) 100%)',
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(36, 19, 63, 0.05)',
        'card-hover': '0 12px 32px -4px rgba(36, 19, 63, 0.12)',
        dropdown: '0 10px 30px -5px rgba(24, 13, 45, 0.1)',
        elevated: '0 20px 40px -10px rgba(36, 19, 63, 0.15)',
      },
      keyframes: {
        flip: {
          '0%': { transform: 'rotateY(0deg)' },
          '100%': { transform: 'rotateY(180deg)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        float: 'float 4s ease-in-out infinite',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [forms],
} satisfies Config;
