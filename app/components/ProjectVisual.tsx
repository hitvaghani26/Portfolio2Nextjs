import type { ProjectVisualKind } from '../data/projects';

const visuals: Record<ProjectVisualKind, { title: string; caption: string; description: string }> = {
  animation: {
    title: 'Full-page scroll animation',
    caption: 'GSAP · ScrollTrigger · Flip',
    description: 'Illustrated motion storyboard showing the techniques used across the page: scroll reveals, Flip transitions, pinned scenes and frame-by-frame playback. This is an illustration, not a client screenshot.',
  },
  workflow: {
    title: 'From test kit to lab report',
    caption: 'Kit registration · Sample collection · Online lab reports',
    description: 'Healthcare testing journey: a customer registers a test kit, staff collect the sample, a laboratory runs the tests and the customer views the report online. My work includes booking rules, matching kits to lab tests and delivering PDF reports.',
  },
  performance: {
    title: 'Less data. Same response contract.',
    caption: 'Database result rows · Documented 60-patient test case',
    description: 'Historical test-case comparison: database result rows reduced from 21,600 to 301 for a 60-patient order. This is not a production-wide benchmark.',
  },
  integration: {
    title: 'A reliable handoff between systems',
    caption: 'Durable retries · Idempotency · Reconciliation',
    description: 'Architecture illustration: a healthcare storefront saves an order to a durable outbox before submitting it to a partner. Signed events and reconciliation connect the status updates. Integration in development.',
  },
  content: {
    title: 'One editing workflow. Multiple audiences.',
    caption: 'Localized content · Mobile media · Customer-facing pages',
    description: 'Publishing illustration: content and media managed in an admin editor feed localized website pages and mobile-specific covers. This is not a product screenshot.',
  },
  mobile: {
    title: 'The appointment, out in the field',
    caption: 'Photo & location evidence · Collection feedback · API uploads',
    description: 'Mobile workflow illustration: collection staff record visit evidence, attach a photo and location, and upload collection feedback to the backend. This is not a product screenshot.',
  },
  cms: {
    title: 'From editor to website',
    caption: 'Text & images · Typography & colours · Carousels',
    description: 'CMS workflow illustration: a page editor manages text, images, typography, colours and carousel content, which feed the public website. This is not a product screenshot.',
  },
};

function MotionFrame({ kind }: { kind: 'reveal' | 'flip' | 'pin' | 'frames' }) {
  return (
    <svg className="motion-frame" viewBox="0 0 160 80" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
      <rect x="12" y="8" width="136" height="64" rx="5" fill="white" stroke="#d6d6d6" />
      {kind === 'reveal' && <>
        <rect x="30" y="22" width="100" height="8" rx="2" fill="#262626" opacity="0.15" />
        <rect x="30" y="36" width="100" height="8" rx="2" fill="#262626" opacity="0.5" />
        <rect x="30" y="50" width="100" height="8" rx="2" fill="#262626" />
      </>}
      {kind === 'flip' && <>
        <rect x="26" y="42" width="34" height="20" rx="2" stroke="#a3a3a3" strokeDasharray="3 3" />
        <path d="M66 51C78 51 74 30 86 30" stroke="#a3a3a3" strokeDasharray="3 3" />
        <rect x="94" y="21" width="38" height="30" rx="3" fill="#262626" transform="rotate(-8 113 36)" />
      </>}
      {kind === 'pin' && <>
        <path d="M28 18v44M42 20h86M42 60h86" stroke="#d4d4d4" />
        <circle cx="28" cy="40" r="3" fill="#262626" />
        <rect x="50" y="30" width="68" height="20" rx="3" fill="#262626" />
        <path d="M60 40h48" stroke="white" opacity="0.7" />
      </>}
      {kind === 'frames' && <>
        {[24, 64, 104].map((x, index) => <g key={x}>
          <rect x={x} y="22" width="30" height="30" rx="3" stroke="#d4d4d4" />
          <rect x={x + 10} y={40 - index * 6} width="10" height="8" rx="1" fill="#262626" opacity={0.3 + index * 0.35} />
        </g>)}
        <path d="M24 62h110" stroke="#dedede" strokeWidth="3" />
        <path d="M24 62h68" stroke="#262626" strokeWidth="3" />
      </>}
    </svg>
  );
}

function Glyph({ kind }: { kind: 'calendar' | 'kit' | 'lab' | 'report' | 'camera' }) {
  return <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
    {kind === 'calendar' && <><rect x="5" y="7" width="22" height="21" rx="2" /><path d="M5 13h22M11 4v6m10-6v6M11 19h3m4 0h3m-10 5h3" /></>}
    {kind === 'kit' && <><path d="m5 11 11-6 11 6v15H5V11Zm0 0 11 6 11-6M16 17v9M11 8l11 6" /><path d="M11 22H8" /></>}
    {kind === 'lab' && <><path d="M12 5h8m-6 0v9L6 25a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3l-8-11V5M10 21h12" /><circle cx="16" cy="24" r=".8" /></>}
    {kind === 'report' && <><path d="M8 4h12l5 5v19H8V4Zm12 0v6h5M12 15h9m-9 5h9m-9 5h5" /></>}
    {kind === 'camera' && <><path d="M5 10h6l2-4h7l2 4h5v17H5V10Z" /><circle cx="16" cy="18" r="5" /></>}
  </svg>;
}

export default function ProjectVisual({ kind }: { kind: ProjectVisualKind }) {
  const visual = visuals[kind];
  return (
    <div className={`project-visual project-visual-${kind}`} role="img" aria-label={visual.description}>
      <div className="visual-topline"><span>{visual.title}</span><span className="visual-kind">{kind === 'performance' ? 'Test-case comparison' : kind === 'animation' ? 'Motion storyboard' : 'Workflow illustration'}</span></div>
      {kind === 'animation' && (
        <div className="motion-storyboard">
          {([
            ['reveal', 'Scroll reveal'],
            ['flip', 'Flip transition'],
            ['pin', 'Pinned scene'],
            ['frames', 'Frame playback'],
          ] as const).map(([technique, label]) => <div key={technique} className="motion-scene"><MotionFrame kind={technique} /><span className="motion-scene-label">{label}</span></div>)}
        </div>
      )}
      {kind === 'workflow' && (
        <div className="visual-flow">
          {([
            ['kit', 'Register kit', 'Customer'],
            ['calendar', 'Collect sample', 'Collection staff'],
            ['lab', 'Lab testing', 'Laboratory'],
            ['report', 'View report', 'Customer'],
          ] as const).map(([icon, step, person], index) => (
            <div key={step} className="visual-flow-step"><span className="visual-step-number">0{index + 1}</span><Glyph kind={icon} /><strong>{step}</strong><span className="visual-step-detail">{person}</span></div>
          ))}
        </div>
      )}
      {kind === 'performance' && (
        <div className="visual-query">
          <div className="visual-metrics"><div><span>Before / joined collections</span><strong>21,600</strong></div><span className="visual-metric-arrow" aria-hidden="true">→</span><div><span>After / focused queries</span><strong>301</strong></div></div>
          <div className="visual-query-track"><div className="visual-query-before" /><div className="visual-query-after" /></div>
        </div>
      )}
      {kind === 'integration' && (
        <div className="visual-integration"><div className="visual-system-flow">
          {[
            ['Storefront', 'Save the order'],
            ['Outbox', 'Retry with a lease'],
            ['Partner', 'One order identity'],
          ].map(([step, detail], index) => (
            <div key={step} className="visual-system-node"><span className="visual-step-number">0{index + 1}</span><strong>{step}</strong><span className="visual-step-detail">{detail}</span></div>
          ))}
        </div><div className="visual-return"><span aria-hidden="true">←</span> Signed status events &amp; reconciliation</div></div>
      )}
      {kind === 'content' && (
        <div className="visual-content"><div className="visual-editor"><span className="visual-step-number">ADMIN / CONTENT &amp; MEDIA</span><span className="visual-editor-title">Article editor</span><span className="visual-line" /><span className="visual-line" /><span className="visual-line short" /><div className="visual-editor-media"><span aria-hidden="true">↗</span><span>Cover image</span></div></div><span className="visual-publish-arrow" aria-hidden="true">→</span><div className="visual-output"><div><span className="visual-step-number">WEB</span><strong>Localized pages</strong><span className="visual-line" /><span className="visual-line short" /></div><div><span className="visual-step-number">MOBILE</span><strong>Dedicated covers</strong><span className="visual-line" /></div></div></div>
      )}
      {kind === 'cms' && (
        <div className="visual-content">
          <div className="visual-editor">
            <span className="visual-step-number">ADMIN</span>
            <span className="visual-editor-title">Page editor</span>
            <div className="visual-cms-fields">{['Text & images', 'Typography & colours', 'Carousel content'].map(field => <span key={field}>{field}</span>)}</div>
          </div>
          <span className="visual-publish-arrow" aria-hidden="true">→</span>
          <div className="visual-cms-page">
            <div className="visual-cms-browser"><i /><i /><i /><span>Website</span></div>
            <div className="visual-cms-hero"><div><span className="visual-line" /><span className="visual-line short" /><span className="visual-line" /></div><div className="visual-cms-media" /></div>
            <div className="visual-cms-columns"><span /><span /><span /></div>
          </div>
        </div>
      )}
      {kind === 'mobile' && (
        <div className="visual-mobile"><div className="visual-phone"><span className="visual-phone-notch" /><span className="visual-phone-title">Visit evidence</span><div className="visual-photo"><Glyph kind="camera" /></div>{['Photo', 'Location', 'Collection feedback'].map((item) => <div key={item} className="visual-phone-row"><span>{item}</span><span aria-hidden="true">✓</span></div>)}</div><div className="visual-visit-flow">{['Record the visit', 'Attach evidence', 'Upload to the API'].map((step, index) => <div key={step}><span className="visual-step-number">0{index + 1}</span><span>{step}</span></div>)}</div></div>
      )}
      <p className="visual-caption">{visual.caption}</p>
    </div>
  );
}
