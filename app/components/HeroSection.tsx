import BlockSharks from './BlockSharks';
import localFont from 'next/font/local';

const heroRetail = localFont({
  src: '../assets/font/HeroRetailLatin.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-hero-retail',
  adjustFontFallback: false,
});

const heroSwear = localFont({
  src: '../assets/font/HeroSwearLatin.woff2',
  weight: '100',
  style: 'italic',
  display: 'swap',
  variable: '--font-hero-swear',
  adjustFontFallback: false,
});
const HeroSection = () => {

  return (
    <section className={`${heroRetail.variable} ${heroSwear.variable} hero-section relative min-h-svh w-full`} id="home" aria-labelledby="hero-heading">
      <BlockSharks />
      <div className="relative z-10 flex min-h-svh flex-col items-center justify-center px-6 pb-20 pt-32 text-center sm:px-8">
        <div className="content-surface flex max-w-full flex-col items-center px-2 py-8 sm:px-6">
          <h1 id="hero-heading" className="hero-heading">
            <span className="hero-heading-line">
              <span className="hero-heading-accent">Hi, I’m</span>{' '}
              <span>Hit Vaghani</span>
            </span>
            <span className="hero-heading-line">
              <span className="hero-heading-accent">a</span>{' '}
              <span>Full-Stack Developer</span>
            </span>
            <span className="hero-heading-line">
              <span className="hero-heading-accent">who loves</span>{' '}
              <span>modern web &amp; tea</span>
            </span>
          </h1>
        <p className="mt-7 max-w-2xl font-retail text-base leading-relaxed text-gray-700 md:text-lg">
          I build web interfaces, APIs and mobile workflows with TypeScript, React and Node.js.
          My recent work connects healthcare booking, lab operations and partner systems.
        </p>
        <a href="#projects" className="mt-8 inline-flex items-center rounded-full bg-black px-6 py-3 font-retail text-sm font-medium text-white transition-colors hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">
          Explore my work
        </a>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
