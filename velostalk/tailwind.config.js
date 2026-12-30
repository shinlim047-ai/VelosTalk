/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#6D28D9',
        'primary-bright': '#7C3AED',
        'primary-light': '#A78BFA',
        'primary-tint': '#EDE9FE',
        bg: '#FAFAFA',
        surface: '#FFFFFF',
        'surface-alt': '#F4F4F5',
        border: '#E4E4E7',
        ink: '#1C1917',
        muted: '#71717A',
        success: '#10B981',
        error: '#EF4444',
        warning: '#F59E0B',
      },
    },
  },
  plugins: [],
};