/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        // Backgrounds
        bg: {
          base:       '#0A0A0F',
          surface:    '#13131C',
          overlay:    '#1A1A24',
          elevated:   '#1F1F2B',
          glass:      'rgba(255,255,255,0.035)',
          'glass-strong': 'rgba(255,255,255,0.06)',
        },
        // Borders
        border: {
          subtle:  'rgba(255,255,255,0.06)',
          DEFAULT: 'rgba(255,255,255,0.09)',
          strong:  'rgba(255,255,255,0.14)',
          accent:  'rgba(99,102,241,0.4)',
        },
        // Text
        text: {
          primary:   '#F5F5F7',
          secondary: '#A1A1AA',
          muted:     '#71717A',
          dim:       '#52525B',
        },
        // Accent
        accent: {
          indigo:       '#6366F1',
          'indigo-hover':'#7679F3',
          violet:       '#8B5CF6',
          glow:         'rgba(99,102,241,0.18)',
          'glow-strong':'rgba(99,102,241,0.35)',
        },
        // Status
        status: {
          success:    '#10B981',
          'success-bg':'rgba(16,185,129,0.12)',
          warning:    '#F59E0B',
          'warning-bg':'rgba(245,158,11,0.12)',
          error:      '#EF4444',
          'error-bg': 'rgba(239,68,68,0.12)',
          info:       '#6366F1',
          'info-bg':  'rgba(99,102,241,0.12)',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        sm:   '4px',
        md:   '6px',
        lg:   '8px',
        xl:   '12px',
        pill: '999px',
      },
      boxShadow: {
        card:     '0 1px 0 rgba(255,255,255,0.04) inset, 0 1px 2px rgba(0,0,0,0.3)',
        elevated: '0 12px 32px -8px rgba(0,0,0,0.5), 0 4px 12px -4px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.06)',
        modal:    '0 30px 80px -20px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08)',
        glow:     '0 0 0 1px rgba(99,102,241,0.5), 0 0 0 4px rgba(99,102,241,0.15)',
        focus:    '0 0 0 2px #0A0A0F, 0 0 0 4px #6366F1',
        'focus-ring': '0 0 0 3px rgba(99,102,241,0.18)',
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
