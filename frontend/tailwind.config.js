/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // SentinelPay Design Tokens
        obsidian: {
          DEFAULT: '#0F172A',
          light: '#1E293B',
        },
        emerald: {
          DEFAULT: '#10B981',
          soft: '#ECFDF5',
          border: '#A7F3D0',
        },
        amber: {
          DEFAULT: '#D97706',
          soft: '#FFFBEB',
          border: '#FDE68A',
        },
        crimson: {
          DEFAULT: '#EF4444',
          soft: '#FEF2F2',
          border: '#FECACA',
        },
        alabaster: '#F8FAFC',
        white: '#FFFFFF',
        slate: {
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#0F172A',
        },
        desktop: {
          bg: '#EEF2F6',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        'card': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'card-hover': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        'mobile': '0 25px 50px -12px rgb(0 0 0 / 0.15)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
    },
  },
  plugins: [],
};