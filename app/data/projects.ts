import type { StaticImageData } from 'next/image';
import { thumbnail1, thumbnail3, thumbnail5 } from '../assets/photos';

export type ProjectVisualKind = 'workflow' | 'performance' | 'integration' | 'content' | 'mobile' | 'cms' | 'animation';

type ProjectMetric = { before: string; after: string; label: string; context: string };
type ProjectDecision = { title: string; explanation: string };

export interface ProjectModule {
  id: string;
  title: string;
  overview: string;
  challenge: string;
  contributions: string[];
  decisions: ProjectDecision[];
  outcome: string;
  takeaway: string;
  metric?: ProjectMetric;
  status?: string;
}

export interface Project {
  slug: string;
  title: string;
  category: string;
  description: string;
  contributionSummary?: string;
  organization: string;
  role: string;
  audience: string;
  period?: string;
  status?: string;
  tags: string[];
  visual: ProjectVisualKind;
  image?: StaticImageData;
  liveUrl?: string;
  caseStudyLayout?: 'compact' | 'detailed';
  overview: string;
  challenge: string;
  contributions: string[];
  decisions: ProjectDecision[];
  outcome: string;
  takeaway: string;
  metric?: ProjectMetric;
  modules?: ProjectModule[];
}

// Keep the healthcare platform first, the US frontend second, then earlier projects.
const projects: Project[] = [
  {
    "slug": "healthcare-and-wellness",
    "title": "Healthcare Testing & Wellness Platform",
    "category": "Full-stack web & mobile development",
    "description": "A healthcare testing platform where customers register test kits, book sample collection and receive their lab reports online.",
    "contributionSummary": "I worked on booking rules, matching test kits to lab tests, PDF reports and the staff app used during collection visits.",
    "organization": "OPEN-Healthcare project work",
    "role": "Full-stack contributor",
    "audience": "Customers, collection staff, labs, content teams & administrators",
    "period": "2026",
    "tags": [
      "Next.js",
      "Node.js",
      "React Native",
      "PostgreSQL",
      "MongoDB"
    ],
    "visual": "workflow",
    "overview": "The product supports the journey from a healthcare test kit to a laboratory report. Customers register their kits, arrange sample collection and access their results online. Collection staff use a mobile app to manage visits, while lab teams and administrators handle tests, schedules and reports. I contribute to the websites, backend services and staff app behind that journey, including booking validation, matching kits to the right laboratory tests and PDF result delivery.",
    "challenge": "A test kit, a collection appointment and a lab report must stay connected to the right customer and the right tests. The customer website, staff app and internal tools need to agree on available slots, what should be collected and where the results belong, even when a visit is incomplete or an external system responds late.",
    "contributions": [
      "Built booking validation and temporary slot holds so customers can choose collection appointments against laboratory availability.",
      "Matched test kits to their laboratory tests and extended PDF report upload, retrieval and customer access.",
      "Improved order queries and batched backend operations used by collection staff and administrators.",
      "Added visit photos, location evidence, permission handling and incomplete-collection feedback in the React Native staff app.",
      "Extended multilingual content tools and worked on partner order handoff, retries and status updates; the partner integration remains in development."
    ],
    "decisions": [
      {
        "title": "Follow the complete service journey",
        "explanation": "I work across the handoffs between customers, collection staff, labs and administrators, rather than treating each screen as an isolated feature."
      },
      {
        "title": "Keep shared rules in the backend",
        "explanation": "Availability validation, order data and external event handling need consistent behavior across the web and mobile tools that use them."
      },
      {
        "title": "Improve existing flows carefully",
        "explanation": "The work extends an existing team-built platform. Query changes preserve API responses, while the partner integration remains explicitly described as in development."
      }
    ],
    "outcome": "Contributed connected improvements across booking, results, database access, content management and collection-staff workflows. The workstream sections describe my specific contributions, including the documented database test case and the partner integration that remains in development.",
    "takeaway": "Working across web, mobile and backend services taught me to trace what happens before and after each user action. A useful change needs to support the people and systems on both sides of that handoff.",
    "modules": [
      {
        "id": "booking-and-results",
        "title": "Booking & lab results",
        "overview": "This work sits within a team-built healthcare and wellness ecosystem, with customer websites, test-kit workflows, laboratory tools and collection-staff applications. A booking moves through several hands before the customer receives a result. I contributed to the web and API flows connecting availability, temporary slot holds, kit-to-lab test mappings and PDF result delivery.",
        "challenge": "Availability, registration, collection, and results involve different people and rules. A booking that looks valid in the interface can still conflict with laboratory capacity or an appointment already in progress. The challenge was to make these rules work consistently across the customer and internal tools.",
        "contributions": [
          "Developed appointment availability and validation across customer-facing pages and backend services.",
          "Worked on temporary slot holds, laboratory scheduling, and explicit administrator overrides.",
          "Added kit-to-laboratory test mappings and normalization to keep test information consistent.",
          "Extended PDF result upload, retrieval, and management, alongside the customer-facing result views."
        ],
        "decisions": [
          {
            "title": "Validate the booking on the server",
            "explanation": "The interface helps a customer choose a slot, but the backend has to check whether that choice is still available. Keeping that check close to the booking rules reduces disagreement between what a page shows and what the system accepts."
          },
          {
            "title": "Treat a slot hold as temporary",
            "explanation": "A customer may leave registration before finishing. A temporary hold can protect the slot during that process without treating every unfinished registration as a confirmed appointment."
          },
          {
            "title": "Make exceptions explicit",
            "explanation": "Administrators sometimes need to override the normal schedule. I worked on a separate override path so the ordinary customer journey can keep its normal validation rules."
          },
          {
            "title": "Connect results to the same journey",
            "explanation": "Result upload is useful only when the correct customer can find the correct document. I worked across the admin, laboratory, and customer parts of that flow."
          }
        ],
        "outcome": "Implemented booking and result-management improvements across an existing platform, with shared rules supporting the customer journey and internal workflows. The work spans interface behavior, API validation, and the underlying data.",
        "takeaway": "I learned to follow the whole workflow before changing one screen. The most useful questions were about what happens before a booking, who acts next, and how the customer eventually receives the result."
      },
      {
        "id": "order-performance",
        "title": "Order & database performance",
        "overview": "Healthcare order details feed several operational screens: patient groups, service assignments, collection tasks and dashboards. Slow or oversized reads affect those connected workflows, not just one endpoint. I worked on an existing NestJS and PostgreSQL backend to reduce unnecessary database work while keeping the response contract used by the applications intact.",
        "challenge": "One order-detail query joined several one-to-many collections together. Those joins multiplied each other, creating many more result rows than the order actually needed. Other paths repeated lookups or wrote existing patients one at a time.",
        "contributions": [
          "Separated row-multiplying TypeORM joins into focused queries and attached their results to the same order object.",
          "Batched writes for existing order patients instead of issuing a separate update for every patient.",
          "Batched order lookups used by collection and dashboard workflows.",
          "Reused authenticated profiles and previously loaded task data rather than reading the same records again."
        ],
        "decisions": [
          {
            "title": "Look beyond query count",
            "explanation": "A single query is not automatically cheaper than three queries. Joining sibling collections can create a large intermediate result that has to be transferred and rebuilt into objects. I separated those collections so each query retrieves the data it actually needs."
          },
          {
            "title": "Preserve the object the caller expects",
            "explanation": "The queries changed internally, but downstream mapping still needed the same relationships. Attaching the separately loaded collections to the root order kept that contract intact, including the existing handling of deleted patients."
          },
          {
            "title": "Batch work with the same purpose",
            "explanation": "Existing patients can be persisted together. Batching that operation reduces round trips without changing which patient fields are saved. New patients still need their generated identifiers handled correctly."
          },
          {
            "title": "Keep the measurement specific",
            "explanation": "The documented comparison uses a 60-patient order. It demonstrates the join problem clearly, but it does not establish an average production latency improvement."
          }
        ],
        "outcome": "A documented 60-patient test case reduced database result rows from 21,600 to 301 and database transfer volume from 32.5 MB to 194 KB. The change record also documents unchanged response bodies across 19 GET routes. These are historical test-case measurements, not a production-wide benchmark.",
        "takeaway": "The goal is to move and rebuild less unnecessary data. Understanding the shape of the relationships mattered more than simply trying to minimize the number of SQL statements.",
        "metric": {
          "before": "21,600",
          "after": "301",
          "label": "database result rows",
          "context": "Documented 60-patient test case. Historical measurements; not a production-wide average."
        }
      },
      {
        "id": "partner-integration",
        "title": "Partner integration",
        "overview": "A customer-facing booking and a partner’s order need to describe the same real-world service, even when their systems temporarily disagree. I implemented an integration layer connecting the healthcare storefront, customer and admin interfaces, partner order submission and incoming status updates. It is one part of an existing platform, with durable processing and reconciliation around the handoff; the integration remains in development.",
        "challenge": "Two systems do not always respond at the same time. A request can time out after the partner has accepted it, and a webhook can arrive more than once or out of order. The implementation needed to recover from those situations without creating duplicate orders or applying stale updates.",
        "contributions": [
          "Implemented a durable MongoDB outbox with retry backoff and expiring worker leases.",
          "Added idempotent order submission, booking payload mapping, and customer/admin integration routes.",
          "Implemented HMAC-SHA256 verification over the raw webhook body, with duplicate and out-of-order event handling.",
          "Worked on order reconciliation, supporting automated tests, and mock API scenarios."
        ],
        "decisions": [
          {
            "title": "Save the intent before sending",
            "explanation": "An order submission should not depend on the partner responding during the customer’s click. A durable outbox records the work locally, allowing a worker to send it and retry when the partner becomes available."
          },
          {
            "title": "Keep one identity across retries",
            "explanation": "A timeout does not tell us whether an order was created. Reusing the same idempotency key gives the partner a way to recognize a repeat request instead of creating a second order."
          },
          {
            "title": "Expect events to repeat",
            "explanation": "Webhook delivery can be retried. Event identifiers and ordering checks let the receiver distinguish a new update from a duplicate or an older snapshot."
          },
          {
            "title": "Roll out the new flow deliberately",
            "explanation": "The integration was introduced alongside existing flows with explicit enablement switches. That makes it possible to compare and enable the new behavior deliberately rather than assuming every connected screen is already live."
          }
        ],
        "outcome": "Implemented the integration foundation, related customer/admin flows, and supporting test scenarios. The integration remains presented here as work in development; a full production rollout is not claimed.",
        "takeaway": "Reliability comes from designing for the awkward cases early: a lost response, a duplicate event, a worker stopping halfway through, or two systems temporarily disagreeing.",
        "status": "Integration in development"
      },
      {
        "id": "multilingual-content",
        "title": "Multilingual content & media",
        "overview": "A regional healthcare website needs to explain services and product information in the right language and layout. Editors also need a way to maintain that information without a developer changing each page. I contributed to the Kazakhstan website, its admin tools and shared backend, connecting localized blogs, FAQs, product information and mobile-specific media.",
        "challenge": "Blog posts, FAQs, and product information have different content needs, and a desktop image may not work well on a phone. The challenge was to give editors useful control while keeping content and media consistent between the admin panel and the public pages.",
        "contributions": [
          "Extended blog and FAQ models and editing tools with multilingual and mobile-specific fields.",
          "Added support for mobile blog images and localized content.",
          "Implemented media management, media-listing permissions, and improvements to image URL handling.",
          "Worked on localized product-information pages and reusable article-cover handling."
        ],
        "decisions": [
          {
            "title": "Give mobile content its own place",
            "explanation": "Some content needs a different image or presentation on a smaller screen. Explicit mobile fields give editors control over that experience instead of relying on one asset to work in every layout."
          },
          {
            "title": "Connect the editor to the final page",
            "explanation": "Adding an admin field is only one part of the work. The backend has to store it consistently, and the customer-facing page has to use the right value for the language and layout."
          },
          {
            "title": "Handle media consistently",
            "explanation": "Uploads, stored paths, and generated URLs need to agree. I worked on that shared media behavior so pages can resolve the assets selected in the admin tools."
          }
        ],
        "outcome": "Extended the content-management workflow with multilingual and mobile-specific editing, media support, and corresponding website updates. The result gives content teams more control over how information is presented.",
        "takeaway": "A good content feature serves two users: the person reading the page and the person maintaining it. I try to consider both when deciding how content should be modeled and displayed."
      },
      {
        "id": "collection-app",
        "title": "Collection staff app",
        "overview": "The collection app carries a customer’s appointment into a real visit. Staff need to record what happened, provide photo and location evidence, and report incomplete collections as well as completed ones. I contributed focused improvements to an existing React Native app and its backend, covering evidence uploads, device permissions, feedback, notifications and navigation.",
        "challenge": "Photo and location capture depend on device permissions, and a visit does not always produce a complete collection. Navigation and notifications also need to lead staff to the right place without leaving stale state behind.",
        "contributions": [
          "Added proof of visit with photo and location capture, connected to multipart backend uploads.",
          "Worked on camera, photo-library, and location permission handling.",
          "Improved feedback for incomplete collections without treating every warning as a blocked action.",
          "Refined Android back navigation, notification-state cleanup, and English/Vietnamese messages."
        ],
        "decisions": [
          {
            "title": "Keep the real visit in view",
            "explanation": "A collection may be incomplete while the visit itself still needs to be recorded. Advisory warnings help staff understand missing information without making it impossible to report what actually happened."
          },
          {
            "title": "Treat permissions as part of the feature",
            "explanation": "A photo or location feature is incomplete if the app cannot explain or handle the required device access. I worked on the permission behavior alongside the capture and upload flow."
          },
          {
            "title": "Make returning to the app predictable",
            "explanation": "Back-button handling and notification cleanup affect repeated daily use. I worked on those transitions as part of the appointment experience rather than treating them as separate polish."
          }
        ],
        "outcome": "Implemented focused improvements to visit evidence, collection feedback, permissions, and navigation in an existing mobile product, with corresponding backend support.",
        "takeaway": "The small transitions matter in a working app. A useful feature has to account for a permission being unavailable, an incomplete task, and the user coming back later."
      }
    ]
  },
  {
    "slug": "at-home-testing-website",
    "title": "Scroll-Driven Website Animation",
    "category": "Frontend animation",
    "description": "A complete GSAP and ScrollTrigger animation for a healthcare website: scroll reveals, pinned scenes, Flip transitions and a 73-frame unboxing sequence.",
    "organization": "Healthcare client · US website",
    "role": "Frontend developer · GSAP animation",
    "audience": "US customers exploring at-home testing",
    "tags": ["GSAP", "ScrollTrigger", "Flip", "Next.js", "React"],
    "visual": "animation",
    "overview": "This project focuses on the complete animation of a healthcare website's How It Works page. I built a sequence of scroll-controlled scenes using GSAP and ScrollTrigger: text and image reveals, pinned laboratory visuals and a frame-by-frame unboxing sequence. GSAP Flip connects elements between sections, while responsive layouts and refreshed scroll measurements keep the sequences aligned across screen sizes.",
    "challenge": "The page needed to explain a multi-step testing journey while coordinating text, product imagery, a frame-by-frame box animation and laboratory visuals. Scroll timing, different screen sizes and images loading at different times all affect how those sequences line up.",
    "contributions": [
      "Built and animated the full How It Works page using GSAP and ScrollTrigger, coordinating the motion across its sections.",
      "Implemented the scroll-controlled kit-box sequence using 73 frames from a sprite sheet, alongside registration and collection content.",
      "Connected image and text reveals, a GSAP Flip transition and a pinned laboratory visual into the page narrative.",
      "Adapted layouts and animation positions across mobile, tablet and desktop breakpoints.",
      "Used deferred mounting for heavier sections and refreshed scroll measurements after media, fonts and layout changes."
    ],
    "decisions": [
      {
        "title": "Tie the story to scroll progress",
        "explanation": "ScrollTrigger scrub connects the animation state to the visitor's position. The box frames, reveals and lab sequences can move forward and backward as the visitor explores the page."
      },
      {
        "title": "Treat the box as one part of the page",
        "explanation": "The sprite sequence is supported by the surrounding ordering, collection, laboratory and results sections. GSAP timelines, Flip and a pinned lab visual help connect those stages into a complete experience."
      },
      {
        "title": "Account for the layout changing",
        "explanation": "Responsive settings adjust positions for different viewports. Deferred sections reserve space before mounting, and debounced ScrollTrigger refreshes re-measure the page after images, fonts and size changes."
      }
    ],
    "outcome": "Implemented a complete responsive page animation, combining scroll reveals, pinned scenes, Flip transitions and the 73-frame kit-box sequence into one connected experience.",
    "takeaway": "A long animated page depends on layout and loading behavior as much as individual tweens. Breaking the experience into focused sections makes it easier to coordinate the story and adjust its timing across screen sizes."
  },
  {
    "slug": "dynamic-content-management",
    "caseStudyLayout": "compact",
    "title": "Dynamic Content Management Website",
    "category": "Earlier selected work",
    "description": "A customer-facing website and admin panel for maintaining content, images and presentation without routine developer changes.",
    "organization": "Earlier portfolio work",
    "role": "Web development contributor",
    "audience": "Content teams & website visitors",
    "tags": [
      "React",
      "Content management",
      "Admin tools"
    ],
    "visual": "cms",
    "overview": "This earlier project focused on making a website easier to maintain. Instead of treating every text or visual update as a development task, the site included an admin panel for managing page content and presentation.",
    "challenge": "A content team needs enough control to keep a website current without having to ask a developer for each small change. The website and admin panel needed to work together so edits were reflected in the public experience.",
    "contributions": [
      "Contributed to a dynamic website with an integrated admin panel.",
      "Enabled management of text, images, typography, colors, and carousel content.",
      "Connected the managed content to the customer-facing pages."
    ],
    "decisions": [
      {
        "title": "Start with the editor’s everyday changes",
        "explanation": "The useful controls were the ones a content team actually needed: updating copy, changing images, and adjusting presentation. The admin experience centered on those tasks."
      },
      {
        "title": "Connect content and presentation",
        "explanation": "The website needed to use the values maintained in the admin panel so the team could see its changes reflected in the pages people visit."
      }
    ],
    "outcome": "Delivered a CMS-driven editing experience that reduced the need for a developer to make routine page updates.",
    "takeaway": "This project helped me think beyond the public page. The tools used to maintain a website are part of the product experience too.",
    "image": thumbnail1
  },
  {
    "slug": "fashion-website-homepage",
    "caseStudyLayout": "compact",
    "title": "Fashion Website Homepage",
    "category": "Frontend development",
    "description": "A responsive fashion homepage focused on a clean layout and engaging visuals.",
    "organization": "Earlier portfolio work",
    "role": "Frontend contributor",
    "audience": "Fashion website visitors",
    "tags": [
      "Homepage",
      "Responsive design",
      "Visual layout"
    ],
    "visual": "workflow",
    "overview": "This project involved developing the homepage for a fashion website, with attention to the first impression, page layout and responsive styling.",
    "challenge": "The homepage needed to present visual content clearly across different screen sizes.",
    "contributions": [
      "Developed the fashion website homepage.",
      "Built responsive styling and arranged the visual content into a clean layout."
    ],
    "decisions": [
      {
        "title": "Let the layout support the visuals",
        "explanation": "The page uses a clear structure so imagery and content have room to communicate without competing with one another."
      }
    ],
    "outcome": "Created a responsive homepage for the fashion website.",
    "takeaway": "Spacing, visual hierarchy and responsive behavior shape how quickly someone understands a homepage.",
    "image": thumbnail3
  },
  {
    "slug": "academic-website",
    "caseStudyLayout": "compact",
    "title": "Academic Website",
    "category": "Frontend development",
    "description": "Frontend work on an academic platform, including the homepage and authentication screens.",
    "organization": "Earlier portfolio work",
    "role": "Frontend contributor",
    "audience": "Students & faculty",
    "tags": [
      "Homepage",
      "Authentication UI",
      "Responsive design"
    ],
    "visual": "workflow",
    "overview": "I contributed frontend pages to an academic platform, including its homepage and authentication flow.",
    "challenge": "Students and faculty needed clear entry points into the platform across screen sizes.",
    "contributions": [
      "Built key frontend pages, including the homepage.",
      "Contributed to the authentication interface and responsive styling."
    ],
    "decisions": [
      {
        "title": "Keep the entry flow clear",
        "explanation": "The homepage and authentication screens need to help visitors understand where to go and how to access the platform."
      }
    ],
    "outcome": "Contributed responsive frontend pages for the academic platform.",
    "takeaway": "The screens people encounter first need clear structure and straightforward navigation.",
    "image": thumbnail5
  }
];

export function getProject(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug);
}

export default projects;
