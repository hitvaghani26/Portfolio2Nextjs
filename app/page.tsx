import HeroSection from "./components/HeroSection";
import AboutSection from "./components/AboutSection";
import Skill from "./components/Skill";
import ProjectsSection from "./components/ProjectsSection";
import Gsap from "./components/Gsap";
import ContactMe from "./components/ContactMe";
import Navbar from "./components/Navbar";
import SmoothScroll from './components/SmoothScroll';

export default function Home() {
  return (
    <>
      <SmoothScroll />
      <a href="#main-content" className="skip-content">Skip to content</a>
      <Navbar />
      <main id="main-content" tabIndex={-1}>
      <HeroSection />
      <AboutSection />
      <Skill />
      <ProjectsSection />
      <Gsap />
      <ContactMe />
      </main>
    </>
  );
}
