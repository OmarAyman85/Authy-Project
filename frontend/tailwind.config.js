/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        bg: {
          base:           '#020617',
          surface:        '#0F172A',
          overlay:        '#162036',
          elevated:       '#1E293B',
          glass:          'rgba(15, 23, 42, 0.72)',
          'glass-strong': 'rgba(15, 23, 42, 0.88)',
        },
        border: {
          subtle:  'rgba(255, 255, 255, 0.07)',
          DEFAULT: 'rgba(255, 255, 255, 0.11)',
          strong:  'rgba(34, 211, 238, 0.28)',
          accent:  'rgba(34, 211, 238, 0.5)',
        },
        text: {
          primary:   '#F8FAFC',
          secondary: '#94A3B8',
          muted:     '#64748B',
          dim:       '#475569',
        },
        accent: {
          indigo:        '#22D3EE',
          'indigo-hover':'#38BDF8',
          violet:        '#A78BFA',
          glow:          'rgba(34, 211, 238, 0.22)',
          'glow-strong': 'rgba(34, 211, 238, 0.42)',
        },
        status: {
          success:      '#10B981',
          'success-bg': 'rgba(16, 185, 129, 0.12)',
          warning:      '#F59E0B',
          'warning-bg': 'rgba(245, 158, 11, 0.12)',
          error:        '#F43F5E',
          'error-bg':   'rgba(244, 63, 94, 0.12)',
          info:         '#22D3EE',
          'info-bg':    'rgba(34, 211, 238, 0.12)',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        sm:   '4px',
        md:   '6px',
        lg:   '10px',
        xl:   '16px',
        pill: '999px',
      },
      boxShadow: {
        card:         '0 1px 0 rgba(255,255,255,0.05) inset, 0 4px 20px rgba(0,0,0,0.4)',
        elevated:     '0 20px 44px -12px rgba(2,6,23,0.8), 0 0 0 1px rgba(255,255,255,0.08)',
        modal:        '0 30px 80px -20px rgba(2,6,23,0.85), 0 0 0 1px rgba(34,211,238,0.16)',
        glow:         '0 0 0 1px rgba(34,211,238,0.55), 0 0 24px rgba(34,211,238,0.25)',
        focus:        '0 0 0 2px #020617, 0 0 0 4px #22D3EE',
        'focus-ring': '0 0 0 3px rgba(34,211,238,0.24)',
      },
      animation: {
        'spin-slow': 'spin 0.8s linear infinite',
        shimmer:     'shimmer 1.6s ease-in-out infinite',
        blink:       'blink 1s step-end infinite',
      },
      keyframes: {
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%':      { opacity: '0' },
        },
      },
      backdropBlur: {
        xs: '4px',
      },
    },
  },
  plugins: [],
};
