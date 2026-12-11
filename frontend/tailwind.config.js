/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#030104',
        'bg-secondary': '#080307',
        'bg-tertiary': '#0f050d',
        'accent': '#F43F5E',
        'accent-soft': '#FB7185',
        'accent-pale': '#FECDD3',
        'accent-crimson': '#E11D48',
        'accent-deep': '#9F1239',
        'accent-dark': '#881337',
        'text-primary': '#F8FAFC',
        'text-secondary': '#94A3B8',
        'danger': '#F43F5E',
        'success': '#34D399',
      },
      fontFamily: {
        'manrope': ['Manrope', 'sans-serif'],
        'jetbrains-mono': ['JetBrains Mono', 'monospace'],
        'inter': ['Inter', 'sans-serif'],
      },
      backdropBlur: {
        'xs': '4px',
        'sm': '8px',
        'md': '16px',
        'lg': '20px',
        'xl': '24px',
      },
      animation: {
        'float': 'float 8s ease-in-out infinite',
        'float-slow': 'float 12s ease-in-out infinite',
        'float-fast': 'float 6s ease-in-out infinite',
        'breathe': 'breathe 14s ease-in-out infinite',
        'twinkle': 'twinkle 4s ease-in-out infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'drift': 'drift 80s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        breathe: {
          '0%, 100%': { transform: 'translate(-50%, -50%) scale(1.00)' },
          '50%': { transform: 'translate(-50%, -50%) scale(1.02)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
        drift: {
          '0%': { transform: 'translateY(100vh)' },
          '100%': { transform: 'translateY(-20px)' },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
}
