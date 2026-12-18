"use client";

import { useEffect, useRef, useState } from "react";
import { AnchorLink } from "@/components/ui/anchor-link";
import { SectionIndex } from "@/components/brand/section-index";
import { GridBackground } from "@/components/visual/grid-background";
import "./mini-kgb-investigation-roadmap.css";

type SourceTile = {
  number: string;
  title: string;
  detail: string;
  group: "recruitment" | "company" | "candidate" | "engineering";
  mark: string;
};

type StepVisual =
  | "sources"
  | "dataset"
  | "clean"
  | "taxonomy"
  | "embeddings"
  | "topics"
  | "ranking"
  | "ml"
  | "questions"
  | "evaluation";

type RoadmapStep = {
  number: string;
  title: string;
  description: string;
  visual: StepVisual;
};

const SOURCE_GROUPS: {
  key: SourceTile["group"];
  title: string;
  sources: SourceTile[];
}[] = [
  {
    key: "recruitment",
    title: "Recruitment",
    sources: [
      {
        number: "01",
        title: "Recruiter calls & notes",
        detail: "Technologies & stages",
        group: "recruitment",
        mark: "REC",
      },
      {
        number: "02",
        title: "Job descriptions",
        detail: "Skills & seniority",
        group: "recruitment",
        mark: "JD",
      },
      {
        number: "03",
        title: "Common role questions",
        detail: "Most common interview questions",
        group: "recruitment",
        mark: "Q&A",
      },
    ],
  },
  {
    key: "company",
    title: "Company & people",
    sources: [
      {
        number: "04",
        title: "Company website",
        detail: "Products & services",
        group: "company",
        mark: "WEB",
      },
      {
        number: "05",
        title: "LinkedIn company page",
        detail: "Org & growth signals",
        group: "company",
        mark: "in",
      },
      {
        number: "06",
        title: "Employee profiles",
        detail: "Hiring team context",
        group: "company",
        mark: "PEP",
      },
      {
        number: "07",
        title: "Social media",
        detail: "YouTube, Instagram, X & TikTok",
        group: "company",
        mark: "SOC",
      },
    ],
  },
  {
    key: "candidate",
    title: "Candidate experiences",
    sources: [
      {
        number: "08",
        title: "Glassdoor",
        detail: "Interview reports",
        group: "candidate",
        mark: "G",
      },
      {
        number: "09",
        title: "Indeed",
        detail: "Candidate insights",
        group: "candidate",
        mark: "IN",
      },
      {
        number: "10",
        title: "Reddit",
        detail: "Loop discussions",
        group: "candidate",
        mark: "r/",
      },
      {
        number: "11",
        title: "YouTube",
        detail: "Interview recaps",
        group: "candidate",
        mark: "YT",
      },
      {
        number: "12",
        title: "Medium",
        detail: "Candidate stories",
        group: "candidate",
        mark: "M",
      },
    ],
  },
  {
    key: "engineering",
    title: "Engineering & technical signals",
    sources: [
      {
        number: "13",
        title: "GitHub",
        detail: "Public repositories",
        group: "engineering",
        mark: "GH",
      },
      {
        number: "14",
        title: "Engineering & company blogs",
        detail: "Blogs, articles & tech posts",
        group: "engineering",
        mark: "BLOG",
      },
      {
        number: "15",
        title: "HackerRank & LeetCode",
        detail: "Challenge patterns",
        group: "engineering",
        mark: "{ }",
      },
    ],
  },
];

const STEPS: RoadmapStep[] = [
  {
    number: "01",
    title: "Collect company intelligence",
    description:
      "Start with the role, then scrape and gather data across the company, its people, social media (YouTube, Instagram, X), blogs, engineering environment, most common interview questions for the role, and previous candidate experiences—combining publicly available sources with candidate-provided notes.",
    visual: "sources",
  },
  {
    number: "02",
    title: "Build a dataset",
    description:
      "Store the findings in a structured database. Capture the company, job title, seniority, interview stage, source, publication date and extracted technical topics so that different records can be compared.",
    visual: "dataset",
  },
  {
    number: "03",
    title: "Clean and normalize the data",
    description:
      "Remove duplicates, irrelevant records and outdated information. Standardize technology names and extract skills, engineering concepts, interview stages and reported questions.",
    visual: "clean",
  },
  {
    number: "04",
    title: "Create an interview taxonomy",
    description:
      "Classify findings into consistent categories such as System Design, Algorithms, Databases, Backend Engineering, Distributed Systems and Behavioral Questions.",
    visual: "taxonomy",
  },
  {
    number: "05",
    title: "Generate embeddings",
    description:
      "Convert job descriptions, historical interview questions and engineering publications into vector representations. Use semantic similarity to connect related ideas, even when different terminology is used.",
    visual: "embeddings",
  },
  {
    number: "06",
    title: "Identify likely interview topics",
    description:
      "Combine role requirements, candidate-reported interview history and public engineering signals to identify topic clusters and question categories relevant to the specific position.",
    visual: "topics",
  },
  {
    number: "07",
    title: "Build a ranking algorithm",
    description:
      "Prioritize topics using role similarity, seniority, source reliability, recency, frequency and independent supporting evidence. Start with a transparent weighted-scoring baseline.",
    visual: "ranking",
  },
  {
    number: "08",
    title: "Add machine learning",
    description:
      "When enough labeled historical interview data is available, train an XGBoost model to learn which signals are associated with topics appearing in interview loops. Validate it against held-out examples.",
    visual: "ml",
  },
  {
    number: "09",
    title: "Generate predicted questions",
    description:
      "Use an LLM to transform the highest-ranked topics into realistic, company-specific practice questions. Attach supporting evidence to every prediction.",
    visual: "questions",
  },
  {
    number: "10",
    title: "Evaluate and improve",
    description:
      "Compare predictions against actual interview questions. Measure Precision@5, Recall@10 and ranking quality. Use new interview reports to continuously improve the system.",
    visual: "evaluation",
  },
];

function StepIcon({ type }: { type: StepVisual }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (type) {
    case "sources":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
      );
    case "dataset":
      return (
        <svg {...common}>
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
        </svg>
      );
    case "clean":
      return (
        <svg {...common}>
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>
      );
    case "taxonomy":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case "embeddings":
      return (
        <svg {...common}>
          <circle cx="6" cy="18" r="2" />
          <circle cx="18" cy="6" r="2" />
          <circle cx="18" cy="18" r="2" />
          <path d="M7.5 16.5L16.5 7.5M8 18h8" />
        </svg>
      );
    case "topics":
      return (
        <svg {...common}>
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
      );
    case "ranking":
      return (
        <svg {...common}>
          <path d="M3 18h18M7 14v4M12 10v8M17 6v12" />
        </svg>
      );
    case "ml":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6v6H9z" />
        </svg>
      );
    case "questions":
      return (
        <svg {...common}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "evaluation":
      return (
        <svg {...common}>
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      );
  }
}

function MiniVisual({ type }: { type: StepVisual }) {
  switch (type) {
    case "sources":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">
            15 Source Categories · Public &amp; Candidate-Provided
          </span>
          <div className="mk-source-groups">
            {SOURCE_GROUPS.map((group) => (
              <div
                key={group.key}
                className={`mk-source-group mk-source-group--${group.key}`}
              >
                <p className="mk-source-group__heading">{group.title}</p>
                <div className="mk-source-group__tiles">
                  {group.sources.map((src) => (
                    <div key={src.number} className="mk-source-tile">
                      <span className="mk-source-tile__mark" aria-hidden="true">
                        {src.mark}
                      </span>
                      <div className="mk-source-tile__copy">
                        <strong>{src.title}</strong>
                        <small>{src.detail}</small>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "dataset":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Structured Record Schema</span>
          <div className="mk-chip-grid">
            {[
              "company",
              "job_title",
              "seniority",
              "interview_stage",
              "source",
              "published_at",
              "extracted_topics[]",
            ].map((field) => (
              <span key={field} className="mk-chip mk-chip--brass">
                {field}
              </span>
            ))}
          </div>
        </div>
      );

    case "clean":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Normalization Pipeline</span>
          <div className="mk-chip-grid">
            <span className="mk-chip">Deduplicate records</span>
            <span className="mk-chip">Drop stale threads</span>
            <span className="mk-chip mk-chip--brass">
              Standardize stack &amp; skills
            </span>
          </div>
        </div>
      );

    case "taxonomy":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Interview Classification</span>
          <div className="mk-chip-grid">
            {[
              "System Design",
              "Algorithms",
              "Databases",
              "Backend Engineering",
              "Distributed Systems",
              "Behavioral",
            ].map((cat) => (
              <span key={cat} className="mk-chip">
                {cat}
              </span>
            ))}
          </div>
        </div>
      );

    case "embeddings":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Semantic Vector Space</span>
          <div className="mk-embeddings">
            {Array.from({ length: 18 }).map((_, idx) => (
              <span
                key={idx}
                className={`mk-embeddings__point mk-point-${(idx % 5) + 1}`}
              />
            ))}
            <span className="mk-embeddings__vector mk-embeddings__vector--a">
              JD Rubric
            </span>
            <span className="mk-embeddings__vector mk-embeddings__vector--b">
              Eng Blog
            </span>
            <span className="mk-embeddings__vector mk-embeddings__vector--c">
              Loop Report
            </span>
          </div>
        </div>
      );

    case "topics":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Signal Convergence</span>
          <div className="mk-topics__inputs">
            <span>Role Requirements</span>
            <span>Interview History</span>
            <span>Engineering Footprint</span>
          </div>
          <div className="mk-topics__connector" aria-hidden="true">
            <i />
            <i />
          </div>
          <div className="mk-topics__output">
            <span>RELEVANT TOPIC CLUSTERS</span>
            <b>Production Stack Integration · System Trade-Offs · Compliance</b>
          </div>
        </div>
      );

    case "ranking":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Weighted Scoring Baseline</span>
          {[
            { num: "01", name: "Role similarity & seniority", pct: 92 },
            { num: "02", name: "Source reliability & recency", pct: 84 },
            { num: "03", name: "Frequency & independent evidence", pct: 76 },
          ].map((row) => (
            <div key={row.num} className="mk-ranking__row">
              <span className="mk-ranking__number">{row.num}</span>
              <span className="mk-ranking__name">{row.name}</span>
              <span className="mk-ranking__track">
                <i style={{ width: `${row.pct}%` }} />
              </span>
              <b>{row.pct}</b>
            </div>
          ))}
        </div>
      );

    case "ml":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">XGBoost Loop Predictor</span>
          <div className="mk-ml__tree">
            <span className="mk-ml__node">XGBoost Ranker</span>
            <div className="mk-ml__branches" aria-hidden="true">
              <i />
              <i />
            </div>
            <div className="mk-ml__leaves">
              <span>Labeled Loop Outcomes</span>
              <span>Held-out Validation</span>
            </div>
          </div>
        </div>
      );

    case "questions":
      return (
        <div className="mk-visual mk-question">
          <span className="mk-visual__label">Evidence-Backed Synthesis</span>
          <div className="mk-question__topic">
            <span>TOPIC #01</span>
            <b>Stack Integration</b>
          </div>
          <blockquote>
            &ldquo;How would you integrate a Python-based ML model into an
            existing PHP Laravel &amp; Vue.js stack?&rdquo;
          </blockquote>
          <div className="mk-question__sources">
            <span>[1] Team Profiles</span>
            <span>[2] Production Stack</span>
            <span>[3] Role Spec</span>
          </div>
        </div>
      );

    case "evaluation":
      return (
        <div className="mk-visual">
          <span className="mk-visual__label">Continuous Evaluation</span>
          <div className="mk-evaluation__metrics">
            <div>
              <b>Precision@5</b>
              <span>Top-5 relevance</span>
            </div>
            <div>
              <b>Recall@10</b>
              <span>Loop coverage</span>
            </div>
            <div>
              <b>NDCG</b>
              <span>Ranking quality</span>
            </div>
          </div>
          <div className="mk-evaluation__loop">
            <span>New interview reports → re-evaluate &amp; refine</span>
            <i aria-hidden="true">↻</i>
          </div>
        </div>
      );
  }
}

export function MiniKgbInvestigationRoadmap() {
  const trackRef = useRef<HTMLOListElement>(null);
  const nodeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const finalRef = useRef<HTMLDivElement>(null);

  const [visibleSteps, setVisibleSteps] = useState<Set<number>>(new Set());
  const [finalVisible, setFinalVisible] = useState(false);
  const [stepPosition, setStepPosition] = useState(0);
  const nodeYsRef = useRef<number[]>([]);
  const [pathGeometry, setPathGeometry] = useState<{
    width: number;
    height: number;
    leadIn: string;
    segments: string[];
  }>({ width: 0, height: 0, leadIn: "", segments: [] });

  // Reveal steps and finale via IntersectionObserver (with fallback).
  useEffect(() => {
    const rows = Array.from(
      trackRef.current?.querySelectorAll<HTMLElement>("[data-roadmap-index]") ??
        []
    );
    if (rows.length === 0) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisibleSteps(new Set(rows.map((_, i) => i)));
      setFinalVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target.hasAttribute("data-roadmap-finale")) {
            setFinalVisible(true);
            return;
          }
          const idx = Number(entry.target.getAttribute("data-roadmap-index"));
          if (Number.isNaN(idx)) return;
          setVisibleSteps((prev) => {
            if (prev.has(idx)) return prev;
            const next = new Set(prev);
            next.add(idx);
            return next;
          });
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
    );

    rows.forEach((row) => observer.observe(row));
    if (finalRef.current) observer.observe(finalRef.current);
    return () => observer.disconnect();
  }, []);

  // Scroll-driven progress locked to the actual Y positions of each milestone node.
  useEffect(() => {
    const updateScroll = () => {
      const track = trackRef.current;
      const ys = nodeYsRef.current;
      if (!track || ys.length < 2) return;

      const rect = track.getBoundingClientRect();
      const anchorY = window.innerHeight * 0.52 - rect.top;

      if (anchorY <= ys[0]) {
        setStepPosition(0);
        return;
      }

      const lastIdx = ys.length - 1;
      if (anchorY >= ys[lastIdx]) {
        setStepPosition(lastIdx);
        return;
      }

      for (let i = 0; i < lastIdx; i++) {
        if (anchorY >= ys[i] && anchorY <= ys[i + 1]) {
          const t = (anchorY - ys[i]) / Math.max(1, ys[i + 1] - ys[i]);
          setStepPosition(i + t);
          return;
        }
      }
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll);
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [pathGeometry]);

  // Compute winding SVG path segments between milestone nodes.
  useEffect(() => {
    const computeSegments = () => {
      const track = trackRef.current;
      if (!track) return;
      const trackRect = track.getBoundingClientRect();
      const centers = nodeRefs.current
        .map((node) => {
          if (!node) return null;
          const r = node.getBoundingClientRect();
          return {
            x: r.left - trackRect.left + r.width / 2,
            y: r.top - trackRect.top + r.height / 2,
          };
        })
        .filter((pt): pt is { x: number; y: number } => pt !== null);

      if (centers.length < 2) return;

      nodeYsRef.current = centers.map((c) => c.y);

      const first = centers[0];
      const railCenterX = trackRect.width / 2;
      const startX =
        Math.abs(first.x - railCenterX) < 120 ? railCenterX : first.x;
      const leadMidY = first.y * 0.5;
      const leadIn = `M ${startX.toFixed(1)} 0 C ${startX.toFixed(1)} ${leadMidY.toFixed(1)}, ${first.x.toFixed(1)} ${leadMidY.toFixed(1)}, ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;

      const segments: string[] = [];
      for (let i = 0; i < centers.length - 1; i++) {
        const a = centers[i];
        const b = centers[i + 1];
        const midY = (a.y + b.y) / 2;
        segments.push(
          `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${a.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
        );
      }

      setPathGeometry({
        width: trackRect.width,
        height: trackRect.height,
        leadIn,
        segments,
      });
    };

    computeSegments();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", computeSegments);
      return () => window.removeEventListener("resize", computeSegments);
    }

    const ro = new ResizeObserver(computeSegments);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, []);

  const activeIndex = Math.min(STEPS.length - 1, Math.floor(stepPosition));

  return (
    <section id="how-it-works" className="mk-roadmap-section">
      <GridBackground tone="neutral" size={64} withSpotlight />
      <div className="mk-roadmap-shell">
        <header className="mk-roadmap-intro">
          <div className="flex justify-center">
            <SectionIndex
              index="03"
              label="The Investigation"
              tone="brass"
              meta="Manual Research"
            />
          </div>
          <h2>
            You could research <span>all of this yourself.</span>
          </h2>
          <p>
            From company research to a machine-learning-powered question ranking
            system.
          </p>
          <div className="mk-roadmap-stats">
            <div className="mk-roadmap-stat">
              <strong>15</strong>
              <span>RESEARCH SOURCE CATEGORIES</span>
            </div>
            <div className="mk-roadmap-stat__divider" />
            <div className="mk-roadmap-stat">
              <strong>10</strong>
              <span>INVESTIGATION &amp; ANALYSIS STEPS</span>
            </div>
          </div>
        </header>

        <ol className="mk-roadmap-track" ref={trackRef}>
          {pathGeometry.segments.length > 0 && (
            <svg
              className="mk-roadmap-svg"
              width={pathGeometry.width}
              height={pathGeometry.height}
              viewBox={`0 0 ${pathGeometry.width} ${pathGeometry.height}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {pathGeometry.leadIn && (
                <g>
                  <path d={pathGeometry.leadIn} className="mk-roadmap-path-base" />
                  <path
                    d={pathGeometry.leadIn}
                    pathLength={100}
                    className="mk-roadmap-path-progress"
                    style={{
                      strokeDasharray: 100,
                      strokeDashoffset: 0,
                    }}
                  />
                </g>
              )}
              {pathGeometry.segments.map((segment, index) => (
                <g key={index}>
                  <path d={segment} className="mk-roadmap-path-base" />
                  <path
                    d={segment}
                    pathLength={100}
                    className="mk-roadmap-path-progress"
                    style={{
                      strokeDasharray: 100,
                      strokeDashoffset:
                        100 *
                        (1 - Math.max(0, Math.min(1, stepPosition - index))),
                    }}
                  />
                </g>
              ))}
            </svg>
          )}

          {STEPS.map((step, index) => {
            const side = index % 2 === 0 ? "left" : "right";
            const visible = visibleSteps.has(index);
            const active = activeIndex === index;
            const complete = index < activeIndex;
            return (
              <li
                className={`mk-roadmap-row mk-roadmap-row--${side} ${
                  visible ? "is-visible" : ""
                }`}
                data-roadmap-index={index}
                key={step.number}
              >
                <div className="mk-roadmap-card-slot">
                  <article className="mk-roadmap-card">
                    <div className="mk-roadmap-card__topline">
                      <span className="mk-roadmap-card__step">
                        STEP {step.number} / 10
                      </span>
                      <span className="mk-roadmap-card__status">
                        {complete
                          ? "COMPLETED"
                          : active
                            ? "CURRENT STAGE"
                            : "INVESTIGATION"}
                      </span>
                    </div>
                    <h3>{step.title}</h3>
                    <p className="mk-roadmap-card__description">
                      {step.description}
                    </p>
                    <MiniVisual type={step.visual} />
                  </article>
                </div>
                <div className="mk-roadmap-node-column">
                  <div
                    className={`mk-roadmap-node ${visible ? "is-visible" : ""} ${
                      active ? "is-active" : ""
                    } ${complete ? "is-complete" : ""}`}
                    ref={(element) => {
                      nodeRefs.current[index] = element;
                    }}
                    aria-label={`Step ${step.number}: ${step.title}`}
                    title={`Step ${step.number}: ${step.title}`}
                  >
                    <StepIcon type={step.visual} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div
          className={`mk-roadmap-finale ${finalVisible ? "is-visible" : ""}`}
          data-roadmap-finale
          ref={finalRef}
        >
          {/* Playful perimeter patrol — decorative only, never interactive. */}
          <div
            aria-hidden="true"
            className="kgb-patrol-track pointer-events-none select-none"
          >
            {[0, -6, -12].map((delay) => (
              <span
                key={delay}
                aria-hidden="true"
                className="kgb-patrol-agent pointer-events-none select-none"
                style={{ animationDelay: `${delay}s` }}
              >
                <span
                  aria-hidden="true"
                  className="kgb-patrol-medallion pointer-events-none select-none"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.svg"
                    alt=""
                    aria-hidden="true"
                    className="kgb-patrol-icon pointer-events-none select-none"
                  />
                </span>
              </span>
            ))}
          </div>

          <div className="mk-roadmap-finale__signal">
            <span /> INVESTIGATION COMPLETE
          </div>
          <h2>
            But who has the <span>time?</span>
          </h2>
          <p>
            Collecting the data, investigating the company, connecting the
            evidence and building a ranking model takes serious time and
            technical work.
          </p>
          <div className="mk-roadmap-finale__cta-heading">
            Interview KGB agents do all of that <span>(and more)</span> for you!
          </div>
          <div className="mt-8 flex justify-center">
            <AnchorLink
              href="#early-access"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3.5 text-sm font-semibold text-black shadow-sm transition-all hover:bg-neutral-200"
            >
              <span>Join Wave 2 Early Access</span>
              <span aria-hidden="true">→</span>
            </AnchorLink>
          </div>
        </div>
      </div>
    </section>
  );
}
