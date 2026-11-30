/** @type {import('tailwindcss').Config} */

// Design system Zona 14 (v0.3): as cores vêm de variáveis CSS definidas em
// src/design-system/tokens.css. O tema (claro/escuro) troca os valores no <html>.
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const v = name => `rgb(var(--c-${name}) / <alpha-value>)`;
const scale = palette => Object.fromEntries(SHADES.map(s => [s, v(`${palette}-${s}`)]));

const neutral = scale('neutral');
const lime = scale('lime');
const red = scale('red');
const amber = scale('amber');
const yellow = scale('yellow');
const orange = scale('orange');
const blue = scale('blue');
const purple = scale('purple');

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        white: v('white'),
        black: v('black'),
        // Escalas que invertem no tema claro
        gray: neutral, slate: neutral, zinc: neutral, neutral, stone: neutral,
        emerald: lime, green: lime, lime, teal: lime,
        red, rose: red, amber, yellow, orange,
        blue, sky: blue, cyan: blue, indigo: blue,
        purple, violet: purple, fuchsia: purple, pink: red,
        // Cores fixas (não mudam com o tema)
        paper: '#ffffff',
        ink: '#0b0b0b',
        'field-green': '#2d5a3d',

        // Tokens antigos apontando para o novo sistema
        'nav-dark': v('on-lime'),
        'panel-dark': v('bg-panel'),
        'accent-green': v('lime-brand'),
        'accent-yellow': v('amber-500'),
        'app-bg': v('bg-panel'),
        'card-bg': v('bg-raised'),
        'brand-primary': v('lime-brand'),
        'brand-secondary': v('lime-brand'),
        'dashboard-page': v('bg-panel'),
        'dashboard-card': v('bg-raised'),

        surface: {
          base: v('bg-panel'),
          sunken: v('bg-app'),
          raised: v('bg-raised'),
          overlay: v('bg-subtle'),
          hover: v('bg-muted'),
        },
        line: {
          subtle: v('border-subtle'),
          DEFAULT: v('border'),
          strong: v('border-strong'),
        },
        content: {
          primary: v('text'),
          secondary: v('text-2'),
          muted: v('text-3'),
        },
      },
      backgroundImage: {
        'card-gradient': 'linear-gradient(to bottom right, rgb(var(--c-bg-raised)), rgb(var(--c-bg-subtle)))',
      },
      fontFamily: {
        sans: ['InterVariable', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        control: '8px',
      },
      boxShadow: {
        card: 'none',
        pop: 'var(--z-shadow-pop)',
      },
      fontSize: {
        eyebrow: ['11px', { lineHeight: '16px', letterSpacing: '0.04em', fontWeight: '500' }],
      },
      transitionDuration: {
        sidebar: '200ms',
      },
    },
  },
  plugins: [],
}