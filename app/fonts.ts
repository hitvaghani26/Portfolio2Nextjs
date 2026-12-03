import localFont from 'next/font/local';

// Same Inter glyphs and metrics, with unused character ranges removed.
export const bodyFont = localFont({
  src: './assets/font/InterLatin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-body',
  adjustFontFallback: false,
});
