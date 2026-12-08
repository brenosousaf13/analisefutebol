/** @type {import('tailwindcss').Config} */

// Design system Zona 14 v1.0 (Vidro, docs/design-system.html). Tokens em src/design-system/ds.css.
// Em telas Tailwind use as cores "z-*" (bg-z-glass, text-z-text-2, border-z-edge...), os raios da
// escala do sistema e as fontes ui/field. As escalas gray/lime/red... continuam por compatibilidade,
// com valores aproximados da paleta nova (tokens.css).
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
    borderRadius: {
      none: '0', sm: '6px', DEFAULT: '6px', md: '10px', lg: '12px', xl: '16px', '2xl': '22px', '3xl': '22px', full: '9999px',
    },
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

        // Tokens do design system (valores por tema em ds.css). Sem opacidade: o token já traz a sua.
        z: {
          bg: 'var(--bg)', glass: 'var(--glass)', 'glass-strong': 'var(--glass-strong)', pop: 'var(--pop)',
          fill: 'var(--fill)', 'fill-subtle': 'var(--fill-subtle)', 'fill-hover': 'var(--fill-hover)',
          edge: 'var(--edge)', sep: 'var(--sep)', 'sep-strong': 'var(--sep-strong)',
          text: 'var(--text)', 'text-2': 'var(--text-2)', 'text-3': 'var(--text-3)',
          lime: 'var(--lime)', 'lime-soft': 'var(--lime-soft)', 'lime-text': 'var(--lime-text)', 'lime-ring': 'var(--lime-ring)', 'on-lime': 'var(--on-lime)',
          danger: 'var(--danger)', 'danger-soft': 'var(--danger-soft)', warning: 'var(--warning)', 'warning-soft': 'var(--warning-soft)',
          pitch: 'var(--pitch)', 'pitch-line': 'var(--pitch-line)', ink: 'var(--ink)',
        },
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
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        ui: ['Manrope', 'system-ui', 'sans-serif'],
        field: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--r-lg)',
        control: 'var(--r-md)',
        shape: '30%',
      },
      boxShadow: {
        card: 'var(--sh-1)',
        pop: 'var(--sh-3)',
        'z-1': 'var(--sh-1)',
        'z-2': 'var(--sh-2)',
        'z-3': 'var(--sh-3)',
      },
      fontSize: {
        eyebrow: ['11px', { lineHeight: '16px', letterSpacing: '0.07em', fontWeight: '700' }],
        label: ['11px', { lineHeight: '16px', letterSpacing: '0.07em', fontWeight: '700' }],
        caption: ['12px', { lineHeight: '1.45' }],
        ui: ['13.5px', { lineHeight: '1.5' }],
        body: ['15px', { lineHeight: '1.6' }],
        'title-s': ['18px', { lineHeight: '1.3', letterSpacing: '-0.015em' }],
        title: ['24px', { lineHeight: '1.2', letterSpacing: '-0.02em' }],
        display: ['34px', { lineHeight: '1.1', letterSpacing: '-0.03em' }],
      },
      transitionDuration: {
        sidebar: '200ms',
        fast: '120ms',
        base: '200ms',
        slow: '320ms',
      },
      zIndex: {
        // Prefixo layer-: z-pop, z-modal, z-tip e z-toast já são componentes de ds.css.
        'layer-sticky': '10', 'layer-top': '20', 'layer-rail': '30', 'layer-pop': '40', 'layer-modal': '50', 'layer-toast': '60', 'layer-tip': '70',
      },
    },
  },
  plugins: [],
}