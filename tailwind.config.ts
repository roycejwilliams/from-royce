import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  safelist: [
    'reveal', 
  ],
  theme: {
    extend: {
      fontFamily: {
        cylburn: ['Cylburn', 'cursive'],
        anonymous: ['Anonymous Pro Minus', 'monospace'],
      },
      colors: {
        royce: {
          cream: '#fff6f6',
          dark: '#161210',
          warm: '#312623',
          mid: '#775253',
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  // daisyUI removed: no daisyUI component classes are used, and light-mode
  // screenshots of every page were pixel-identical without it.
  plugins: [],
} satisfies Config;
