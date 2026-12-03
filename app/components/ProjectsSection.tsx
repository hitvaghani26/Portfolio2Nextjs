import Image from 'next/image';
import Link from 'next/link';
import projectsData from '../data/projects';
import ProjectVisual from './ProjectVisual';
import ProjectScroll from './ProjectScroll';

const ProjectsSection = () => {

  return (
    <>
      <div className="content-surface project-title-text-section my-2 sm:my-4 md:my-6 lg:my-8 xl:my-12" id='projects'>
        <h2 className="project-title font-swear-display text-3xl md:text-5xl lg:text-6xl px-4 md:px-12 lg:px-20 text-center">Selected Work</h2>
        <p className="mx-auto mt-5 max-w-2xl px-6 text-center font-retail text-base leading-relaxed text-gray-600">Healthcare testing, scroll-driven websites, content platforms and selected frontend work.</p>
      </div>
      <ProjectScroll>
        {projectsData.map((project, index) => (
          <div
            key={project.slug}
            className="w-full min-h-screen lg:h-screen flex items-center px-4 py-10 md:px-12 lg:px-20 lg:py-6 will-change-transform bg-white project-card overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center w-full">
              {/* Left big number */}
              <div className="lg:col-span-3 flex justify-start">
                <span aria-hidden="true" className="text-[10vw] lg:text-[6vw] font-retail leading-none">
                  ({String(index + 1).padStart(2, '0')})
                </span>
              </div>

              {/* Right section */}
              <div className="lg:col-span-9 h-full flex flex-col justify-center">
                <div className="mb-3 flex flex-wrap items-center gap-3 font-retail text-xs uppercase tracking-[0.15em] text-gray-500 sm:text-xs">
                  <span>{project.category}</span>
                  {project.status && <span className="rounded-full border border-gray-300 px-3 py-1 text-xs tracking-normal">{project.status}</span>}
                </div>
                {/* Heading */}
                <h3 className="text-2xl sm:text-3xl xl:text-4xl font-swear-display leading-tight mb-5">
                  {project.title}
                </h3>

                {/* Image */}
                <div className="w-full mb-6">
                  {project.image ? <Image
                    src={project.image.src}
                    alt={project.title}
                    width={800}
                    height={480}
                    className="h-[clamp(180px,32vh,300px)] object-contain w-full rounded-xl bg-gray-50 shadow-[0_3px_10px_rgb(0,0,0,0.1)]"
                  /> : <ProjectVisual kind={project.visual} />}
                </div>

                {/* Paragraph */}
                <p className="project-card-description leading-relaxed text-base xl:text-lg font-retail text-black max-w-3xl">
                  {project.description}
                </p>
                <div className="project-tags mt-5 flex flex-wrap items-center gap-2">
                  {project.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 font-retail text-xs text-gray-600 border border-gray-200 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <Link href={`/projects/${project.slug}`} className="project-learn-link mt-6 inline-flex w-fit items-center gap-4 border-b border-black pb-1.5 font-retail text-sm text-black transition-colors hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black" aria-label={`View case study: ${project.title}`}>
                  View case study <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
          </div>
        ))}
      </ProjectScroll>
    </>
  );
};

export default ProjectsSection;
