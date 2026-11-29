/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: { 950: '#081227', 900: '#0B1A36', 800: '#132546', 700: '#1C3159', 600: '#2A4170', 400: '#7E8FB3', 300: '#A9B6D3' },
        brand: { 50: '#EEF4FF', 100: '#DCE7FF', 200: '#B9CEFF', 300: '#8AAEFF', 400: '#5A86F8', 500: '#3366F0', 600: '#2452DB', 700: '#1D42B2', 800: '#1D3A8F', 900: '#1C3471' },
        canvas: '#F5F7FA',
        line: '#E6E9EF',
        ink: { DEFAULT: '#0F172A', soft: '#475569', mute: '#64748B', faint: '#94A3B8' },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.04), 0 1px 3px rgba(16,24,40,.06)',
        pop: '0 12px 32px -8px rgba(16,24,40,.18), 0 4px 8px -4px rgba(16,24,40,.08)',
      },
      borderRadius: { xl: '14px', '2xl': '18px' },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(4px)' }, to: { opacity: 1, transform: 'none' } },
        'scale-in': { from: { opacity: 0, transform: 'scale(.97)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-in': 'fade-in .25s ease-out', 'scale-in': 'scale-in .18s ease-out' },
    },
  },
  plugins: [],
};
