'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Menu,
  X,
  Phone,
  Mail,
  MapPin,
  Ruler,
  Hammer,
  Layers,
  ShieldCheck,
  ArrowUpRight,
  Copy,
  Check,
  FileCheck2,
  Compass,
  Eye,
} from 'lucide-react';
import { portfolio } from '@/lib/portfolio-content';
import './public-site.css';
import { WorkshopGallery } from './workshop-gallery';
import { ThemeSwitcher } from './theme-switcher';

type PortfolioItem = (typeof portfolio)[number];

const serviceMap: Record<string, string> = {
  Canopies: 'Canopies & outdoor structures',
  Gates: 'Gates & entrances',
  'Doors & windows': 'Doors & windows',
  Railings: 'Railings & stairs',
  'Design studies': 'Something else',
};

export function SiteHeader({ reviewer = false }: { reviewer?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="site-header-wrap">
      <header className="site-header site-container">
        <a className="site-skip" href="#main-content">
          Skip to content
        </a>
        <Link href="/" className="site-brand" aria-label="ITZ Engineering home">
          <Image
            className="site-brand-image"
            src="/brand/logo/helmet.webp"
            alt=""
            width={52}
            height={52}
          />
          <span>
            ITZ ENGINEERING<small>Metal works. Made personal.</small>
          </span>
        </Link>
        <button
          className="site-menu-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav
          id="site-navigation"
          className={'site-nav ' + (open ? 'is-open' : '')}
          aria-label="Main navigation"
        >
          <Link href="/#work" onClick={() => setOpen(false)}>
            Our work
          </Link>
          <Link href="/#approach" onClick={() => setOpen(false)}>
            How we work
          </Link>
          <Link href="/#archive" onClick={() => setOpen(false)}>
            Archive
          </Link>
          <Link href="/reviewer" aria-current={reviewer ? 'page' : undefined}>
            Investor overview
          </Link>
          <ThemeSwitcher />
          <Link className="site-admin-link" href="/admin">
            Business studio
          </Link>
          <Link className="site-button" href="/#contact" onClick={() => setOpen(false)}>
            Let’s build something
          </Link>
        </nav>
      </header>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer site-container">
      <div className="site-footer-brand">
        <Image
          src="/brand/logo/emblem-mono-navy.webp"
          alt="I.T.Z Fabrications welder emblem"
          width={150}
          height={78}
          className="site-footer-emblem"
        />
        <div>
          <strong>I.T.Z METAL WORKS LTD</strong>
          <p>Bwaise, opposite Total · Kampala, Uganda</p>
        </div>
      </div>
      <div className="site-footer-links">
        <Link href="/#work">Selected work</Link>
        <Link href="/reviewer">Investor overview</Link>
        <Link href="/admin">Admin sign in</Link>
        <a href="tel:+256704758195">0704 758 195</a>
      </div>
      <span className="site-footer-origin">Built with purpose. Made in Uganda.</span>
    </footer>
  );
}

export function ProjectGallery({
  onSelectService,
}: {
  onSelectService?: (service: string) => void;
}) {
  const [filter, setFilter] = useState('All work');
  const [inspecting, setInspecting] = useState<PortfolioItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const categories = ['All work', ...new Set(portfolio.map((p) => p.category))];
  const items = portfolio.filter((p) => filter === 'All work' || p.category === filter);

  useEffect(() => {
    if (inspecting) dialogRef.current?.showModal();
    else {
      dialogRef.current?.close();
      triggerRef.current?.focus();
    }
  }, [inspecting]);

  return (
    <>
      <div className="site-filters" aria-label="Filter work">
        {categories.map((c) => {
          const count =
            c === 'All work'
              ? portfolio.length
              : portfolio.filter((p) => p.category === c).length;
          return (
            <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {c}
              <span className="site-filter-count" aria-hidden="true">{count}</span>
            </button>
          );
        })}
      </div>
      <p className="site-sr-only" role="status">
        {items.length} examples shown
      </p>
      <div className="site-project-grid">
        {items.map((p, idx) => (
          <article className="site-project" key={p.id}>
            <div className="site-project-image">
              <Image
                src={p.image}
                alt={p.alt}
                fill
                sizes="(max-width: 700px) 100vw, (max-width: 1000px) 50vw, 33vw"
              />
              <span className="site-project-index" aria-hidden="true">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <button
                type="button"
                className="site-project-zoom"
                aria-label={`Inspect ${p.title}`}
                onClick={(e) => {
                  triggerRef.current = e.currentTarget;
                  setInspecting(p);
                }}
              >
                <Eye size={15} />
                Quick view
              </button>
            </div>
            <div className="site-project-copy">
              <div className="site-project-meta">
                <span className="site-kicker">{p.category}</span>
                {p.category === 'Design studies' && (
                  <span className="site-study-tag">Proposed study</span>
                )}
              </div>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <a
                href="#contact"
                className="site-project-cta"
                onClick={() => onSelectService?.(serviceMap[p.category] || 'Something else')}
              >
                Discuss a similar project
                <ArrowUpRight size={15} />
              </a>
            </div>
          </article>
        ))}
      </div>

      <dialog
        ref={dialogRef}
        className="site-photo-dialog site-project-dialog"
        aria-label="Project detail view"
        onCancel={() => setInspecting(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setInspecting(null);
        }}
      >
        <div className="site-dialog-topbar">
          <span className="site-kicker">{inspecting?.category}</span>
          <button
            type="button"
            className="site-button secondary"
            onClick={() => setInspecting(null)}
          >
            Close view
          </button>
        </div>
        {inspecting && (
          <div className="site-project-dialog-body">
            <div className="site-project-dialog-media">
              <Image
                src={inspecting.image}
                alt={inspecting.alt}
                width={900}
                height={675}
                sizes="(max-width: 760px) 92vw, 58vw"
              />
            </div>
            <div className="site-project-dialog-copy">
              <h3>{inspecting.title}</h3>
              <p>{inspecting.description}</p>
              <div className="site-dialog-facts">
                <div>
                  <span>Category</span>
                  <strong>{inspecting.category}</strong>
                </div>
                <div>
                  <span>Source</span>
                  <strong>
                    {inspecting.category === 'Design studies'
                      ? 'Proposed CAD study'
                      : 'ITZ workshop archive'}
                  </strong>
                </div>
              </div>
              <a
                href="#contact"
                className="site-button"
                onClick={() => {
                  onSelectService?.(serviceMap[inspecting.category] || 'Something else');
                  setInspecting(null);
                }}
              >
                Enquire about this style
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

export function EnquiryForm({ selectedService }: { selectedService?: string }) {
  const [prepared, setPrepared] = useState(false);
  const [service, setService] = useState(selectedService || 'Gates & entrances');

  useEffect(() => {
    if (selectedService) setService(selectedService);
  }, [selectedService]);

  return (
    <form
      className="site-enquiry"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const body = `Hello ITZ Engineering,\n\nI would like to discuss ${f.get('service')}.\nName: ${f.get('name')}\nPhone: ${f.get('phone')}\nSite: ${f.get('location')}\n\n${f.get('message')}`;
        window.location.href = `mailto:mulumbakacm@gmail.com?subject=${encodeURIComponent('New project enquiry — ' + f.get('service'))}&body=${encodeURIComponent(body)}`;
        setPrepared(true);
      }}
    >
      <div className="site-form-grid">
        <label>
          Your name
          <input name="name" autoComplete="name" required maxLength={100} placeholder="Name" />
        </label>
        <label>
          Phone number
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            maxLength={40}
            placeholder="Your contact number"
          />
        </label>
        <label>
          What are you planning?
          <select
            name="service"
            value={service}
            onChange={(e) => setService(e.target.value)}
          >
            <option>Gates & entrances</option>
            <option>Doors & windows</option>
            <option>Canopies & outdoor structures</option>
            <option>Railings & stairs</option>
            <option>Storage & custom furniture</option>
            <option>Something else</option>
          </select>
        </label>
        <label>
          Site location
          <input name="location" maxLength={160} placeholder="Town or neighbourhood" />
        </label>
      </div>
      <label>
        A little about your project
        <textarea
          name="message"
          rows={3}
          required
          maxLength={2000}
          placeholder="Measurements, finishes, timing — tell us what you have in mind."
        />
      </label>
      <button className="site-button site-enquiry-submit" type="submit">
        <Mail size={18} /> Prepare email enquiry
      </button>
      <p className="site-form-help">
        Opens your email app with a draft. Review and send it there. You can also call us directly.
      </p>
      {prepared && (
        <p role="status" className="site-form-status">
          Your email draft is ready. If your email app did not open, call 0704 758 195 or email
          mulumbakacm@gmail.com.
        </p>
      )}
    </form>
  );
}

function CopyPhoneButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="site-copy-chip"
      aria-label="Copy workshop phone number"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText('+256704758195');
          setCopied(true);
          setTimeout(() => setCopied(false), 2400);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function PublicHome() {
  const [selectedService, setSelectedService] = useState<string | undefined>(undefined);

  return (
    <div className="public-site">
      <SiteHeader />
      <main id="main-content">
        <section className="site-hero site-container">
          <div className="site-hero-copy">
            <div className="site-hero-coord">
              <Compass size={14} />
              <span>00°21′N 32°33′E · BWAISE, KAMPALA</span>
            </div>
            <p className="site-kicker">Independent craftsmanship · Uganda</p>
            <h1>
              You imagine it.
              <br />
              We <em>build it.</em>
            </h1>
            <p>
              Thoughtful metalwork for the places you live, work and gather. Designed with you.
              Fabricated in steel. Made to fit.
            </p>
            <div className="site-actions">
              <a href="#work" className="site-button">
                Explore the work
                <ArrowUpRight size={17} />
              </a>
              <a href="#contact" className="site-button secondary">
                Start a project
              </a>
            </div>
            <ul className="site-hero-specs" aria-label="Workshop approach">
              <li>
                <Ruler size={15} />
                <span>Custom to mm</span>
              </li>
              <li>
                <Layers size={15} />
                <span>Itemised scope</span>
              </li>
              <li>
                <FileCheck2 size={15} />
                <span>Private client links</span>
              </li>
            </ul>
            <div className="site-hero-footnote">
              <Ruler size={19} />
              <span>
                Your space. Your measurements. <strong>Our craft.</strong>
              </span>
            </div>
          </div>

          <div className="site-hero-composition">
            <figure className="site-hero-media">
              <Image
                className="site-hero-image"
                src="/site/canopy-detail.webp"
                alt="Steel canopy structure beneath a translucent green roof against the sky"
                fill
                priority
                sizes="(max-width: 700px) 100vw, 52vw"
              />
              <div className="site-image-label">STEEL / LIGHT / SPACE</div>
              <figcaption className="site-hero-caption">
                <span>Outdoor living, thoughtfully framed.</span>
                <span>Translucent canopy · Workshop archive</span>
              </figcaption>
            </figure>
            <div className="site-hero-inset" aria-hidden="true">
              <div className="site-hero-inset-img">
                <Image
                  src="/site/steel-door.webp"
                  alt=""
                  fill
                  sizes="190px"
                />
              </div>
              <div className="site-hero-inset-meta">
                <span>DETAIL 02</span>
                <strong>Glazed Steel Door</strong>
              </div>
            </div>
          </div>
        </section>

        <nav className="site-strip site-container" aria-label="Fabrication categories">
          {[
            ['01', 'Gates & entrances'],
            ['02', 'Doors & windows'],
            ['03', 'Canopies & structures'],
            ['04', 'Railings & custom fabrication'],
            ['05', 'Dimensioned studies'],
          ].map(([num, label]) => (
            <a key={num} href="#work" className="site-strip-item">
              <span>{num}</span>
              {label}
            </a>
          ))}
        </nav>

        <section className="site-section site-container" id="work">
          <div className="site-heading">
            <div>
              <p className="site-kicker">Material possibilities</p>
              <h2>
                Good work.
                <br />
                In every <em>detail.</em>
              </h2>
            </div>
            <p>
              A look through our supplied workshop archive and design studies. Different spaces. One
              hands-on approach.
            </p>
          </div>
          <ProjectGallery onSelectService={(s) => setSelectedService(s)} />
          <p className="site-archive-note">
            Archive imagery supplied by ITZ. Design studies are labelled separately; project dates
            and commissioning details are not independently verified.
          </p>
        </section>

        <section className="site-approach-band" id="approach">
          <div className="site-section site-container site-split">
            <div>
              <p className="site-kicker">From a first idea to a finished piece</p>
              <h2>
                Clear at every step.
                <br />
                Personal <em>all the way.</em>
              </h2>
              <p className="site-section-intro">
                A good result starts before the first cut. Agree the design, understand the
                materials and keep the paperwork together.
              </p>
              <div className="site-process-photo-wrap">
                <Image
                  className="site-process-photo"
                  src="/site/workshop-frame.webp"
                  alt="Steel frame components assembled during fabrication"
                  width={600}
                  height={430}
                />
                <span className="site-photo-stamp">WORKSHOP / FABRICATION IN PROGRESS</span>
              </div>
            </div>
            <div className="site-process">
              {[
                [
                  'Tell us about your space',
                  'Share an idea, a reference or a few measurements. We discuss the site, the purpose and the finish.',
                ],
                [
                  'Shape the design',
                  'Work through dimensions and material choices. Drawings and design options help make the proposal tangible.',
                ],
                [
                  'Agree the quotation',
                  'Review the scope, materials, labour, transport and payment terms before work begins.',
                ],
                [
                  'Fabricate & keep in touch',
                  'Use your private project link for the shared document, updates and supporting payment evidence.',
                ],
                [
                  'Fit, finish & hand over',
                  'Coordinate installation and keep the final documents and recorded payments together.',
                ],
              ].map(([title, text], i) => (
                <div className="site-process-row" key={title}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="site-section site-container site-split site-connected-section">
          <div>
            <p className="site-kicker">The workshop, connected</p>
            <h2>
              Craft you can see.
              <br />
              Details you can <em>follow.</em>
            </h2>
            <p className="site-section-intro">
              Our business studio brings the project conversation, drawings, quotations and
              paperwork into one place.
            </p>
            <div className="site-capabilities">
              {[
                [
                  Ruler,
                  'Designed to measure',
                  'Dimensioned drawings and specifications give the work a clear starting point.',
                ],
                [
                  Layers,
                  'Itemised from the start',
                  'Quotations set out materials, labour and transport for the scope agreed.',
                ],
                [
                  Hammer,
                  'A shared project record',
                  'Private client links keep documents and project updates close at hand.',
                ],
                [
                  ShieldCheck,
                  'Payment evidence, organised',
                  'Attach external receipts for review, alongside separately recorded payments.',
                ],
              ].map(([Icon, title, text]) => {
                const I = Icon as typeof Ruler;
                return (
                  <article className="site-capability" key={String(title)}>
                    <div className="site-capability-icon">
                      <I size={20} />
                    </div>
                    <h3>{String(title)}</h3>
                    <p>{String(text)}</p>
                  </article>
                );
              })}
            </div>
            <div className="site-actions">
              <Link href="/reviewer" className="site-button secondary">
                Inside the business
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>

          <aside className="site-studio-artifact" aria-label="Illustrative workflow preview">
            <div className="site-artifact-header">
              <span>ITZ CLIENT SPACE · EXAMPLE FLOW</span>
              <span className="site-artifact-badge">Illustrative view</span>
            </div>
            <div className="site-artifact-body">
              <div className="site-artifact-title">
                <strong>Custom Steelwork Brief</strong>
                <small>Shared link · Private to client</small>
              </div>
              <ol className="site-artifact-steps">
                <li className="done">
                  <span className="dot" />
                  <div>
                    <strong>01 · Design & measurements</strong>
                    <small>Dimensioned drawings & material finish options</small>
                  </div>
                </li>
                <li className="done">
                  <span className="dot" />
                  <div>
                    <strong>02 · Itemised quotation</strong>
                    <small>Steel sections, hardware, labour & transport listed</small>
                  </div>
                </li>
                <li className="active">
                  <span className="dot" />
                  <div>
                    <strong>03 · Proof awaiting review</strong>
                    <small>Client uploads receipt; balance updates only once confirmed</small>
                  </div>
                </li>
                <li>
                  <span className="dot" />
                  <div>
                    <strong>04 · Handover record</strong>
                    <small>Final invoice, gallery and recorded payment history</small>
                  </div>
                </li>
              </ol>
              <div className="site-artifact-footer">
                <span>One private link per issued document</span>
                <Link href="/reviewer">
                  Review facts <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </aside>
        </section>

        <WorkshopGallery />

        <section className="site-contact site-container" id="contact">
          <div className="site-contact-info">
            <p className="site-kicker">Make room for your next idea</p>
            <h2>
              Let’s make
              <br />
              something <em>lasting.</em>
            </h2>
            <p>Bring the idea. We’ll help work out the measurements, materials and finish.</p>
            <div className="site-contact-details">
              <div className="site-contact-card">
                <a href="tel:+256704758195">
                  <span className="site-contact-icon">
                    <Phone size={18} />
                  </span>
                  <div>
                    <small>Call or WhatsApp</small>
                    <strong>0704 758 195</strong>
                  </div>
                </a>
                <CopyPhoneButton />
              </div>
              <a className="site-contact-card" href="mailto:mulumbakacm@gmail.com">
                <span className="site-contact-icon">
                  <Mail size={18} />
                </span>
                <div>
                  <small>Direct email</small>
                  <strong>mulumbakacm@gmail.com</strong>
                </div>
              </a>
              <div className="site-contact-card static">
                <span className="site-contact-icon">
                  <MapPin size={18} />
                </span>
                <div>
                  <small>Workshop location</small>
                  <strong>Bwaise, opposite Total · Kampala</strong>
                </div>
              </div>
            </div>
          </div>
          <EnquiryForm selectedService={selectedService} />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
