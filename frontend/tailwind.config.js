/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Brand navy — primary surfaces, sidebar, headings.
        navy: {
          50: '#F0F4FA',
          100: '#DCE6F5',
          200: '#B9CDEA',
          300: '#8FAFD9',
          400: '#5B84BD',
          500: '#3A63A0',
          600: '#2A4C85',
          700: '#1D3A6B',
          800: '#132B52',
          900: '#0B1E3D',
          950: '#061228'
        },
        // Brand teal — accents, highlights, success emphasis.
        teal: {
          50: '#EFFCF9',
          100: '#D5F7F0',
          200: '#AEEFE4',
          300: '#7BE2D4',
          400: '#3FCDBD',
          500: '#16B3A3',
          600: '#0C9185',
          700: '#0C746C',
          800: '#0E5C57',
          900: '#0F4C48',
          950: '#022D2B'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif']
      },
      boxShadow: {
        card: '0 1px 2px rgba(11, 30, 61, 0.06), 0 6px 20px rgba(11, 30, 61, 0.06)',
        lift: '0 12px 40px rgba(11, 30, 61, 0.16)'
      }
    }
  },
  plugins: []
}
