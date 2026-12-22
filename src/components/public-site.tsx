'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, X, Phone, Mail, MapPin, Ruler, Hammer, Layers, ShieldCheck } from 'lucide-react';
import { portfolio } from '@/lib/portfolio-content';
import './public-site.css';
import { WorkshopGallery } from './workshop-gallery';
import { ThemeSwitcher } from './theme-switcher';

export function SiteHeader({ reviewer = false }: { reviewer?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header site-container">
      <a className="site-skip" href="#main-content">
        Skip to content
      </a>
      <Link href="/" className="site-brand" aria-label="ITZ Engineering home">
        <Image
          className="site-brand-image"
          src="/brand/logo/helmet.webp"
          alt=""
          width={62}
          height={62}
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
        {open ? <X /> : <Menu />}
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
  );
}
export function SiteFooter() {
  return (
    <footer className="site-footer site-container">
      <div>
        <Image
          src="/brand/logo/emblem-mono-navy.webp"
          alt="I.T.Z Fabrications welder emblem"
          width={160}
          height={83}
          className="site-footer-emblem"
        />
        <strong>I.T.Z METAL WORKS LTD</strong>
        <p>Bwaise, opposite Total · Kampala, Uganda</p>
      </div>
      <div>
        <Link href="/reviewer">Investor overview</Link>
        <Link href="/admin">Admin sign in</Link>
        <a href="tel:+256704758195">0704 758 195</a>
      </div>
      <span>Built with purpose. Made in Uganda.</span>
    </footer>
  );
}
export function ProjectGallery() {
  const [filter, setFilter] = useState('All work');
  const categories = ['All work', ...new Set(portfolio.map((p) => p.category))];
  const items = portfolio.filter((p) => filter === 'All work' || p.category === filter);
  return (
    <>
      <div className="site-filters" aria-label="Filter work">
        {categories.map((c) => (
          <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>
            {c}
          </button>
        ))}
      </div>
      <p className="site-sr-only" role="status">
        {items.length} examples shown
      </p>
      <div className="site-project-grid">
        {items.map((p) => (
          <article className="site-project" key={p.id}>
            <div className="site-project-image">
              <Image
                src={p.image}
                alt={p.alt}
                fill
                sizes="(max-width: 700px) 100vw, (max-width: 1000px) 50vw, 33vw"
              />
            </div>
            <div className="site-project-copy">
              <span className="site-kicker">{p.category}</span>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <a href="#contact">Discuss a similar project</a>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
export function EnquiryForm() {
  const [prepared, setPrepared] = useState(false);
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
          <select name="service">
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
      <button className="site-button" type="submit">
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
export function PublicHome() {
  return (
    <div className="public-site">
      <SiteHeader />
      <main id="main-content">
        <section className="site-hero site-container">
          <div className="site-hero-copy">
            <p className="site-kicker">Independent craftsmanship · Kampala, Uganda</p>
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
              </a>
              <a href="#contact" className="site-button secondary">
                Start a project
              </a>
            </div>
            <div className="site-hero-footnote">
              <Ruler size={20} />
              <span>
                Your space. Your measurements.
                <br />
                <strong>Our craft.</strong>
              </span>
            </div>
          </div>
          <figure className="site-hero-media">
            <Image
              className="site-hero-image"
              src="/site/canopy-detail.webp"
              alt="Steel canopy structure beneath a translucent green roof against the sky"
              fill
              priority
              sizes="(max-width: 700px) 100vw, 55vw"
            />
            <div className="site-image-label">STEEL / LIGHT / SPACE</div>
            <figcaption className="site-hero-caption">
              <span>Outdoor living, thoughtfully framed.</span>
              <span>From the workshop archive</span>
            </figcaption>
          </figure>
        </section>
        <div className="site-strip site-container">
          <span>Gates & entrances</span>
          <span>Doors & windows</span>
          <span>Canopies & structures</span>
          <span>Railings & custom fabrication</span>
        </div>
        <section className="site-section site-container" id="work">
          <div className="site-heading">
            <div>
              <p className="site-kicker">Material possibilities</p>
              <h2>
                Good work.
                <br />
                In every detail.
              </h2>
            </div>
            <p>
              A look through our supplied workshop archive and design studies. Different spaces. One
              hands-on approach.
            </p>
          </div>
          <ProjectGallery />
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
                Personal all the way.
              </h2>
              <p className="site-section-intro">
                A good result starts before the first cut. Agree the design, understand the
                materials and keep the paperwork together.
              </p>
              <Image
                className="site-process-photo"
                src="/site/workshop-frame.webp"
                alt="Steel frame components assembled during fabrication"
                width={600}
                height={430}
              />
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
        <section className="site-section site-container site-split">
          <div>
            <p className="site-kicker">The workshop, connected</p>
            <h2>
              Craft you can see.
              <br />
              Details you can follow.
            </h2>
            <p className="site-section-intro">
              Our business studio brings the project conversation and the paperwork into one place.
            </p>
            <Link href="/reviewer" className="site-button secondary">
              Inside the business
            </Link>
          </div>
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
                  <I size={24} />
                  <h3>{String(title)}</h3>
                  <p>{String(text)}</p>
                </article>
              );
            })}
          </div>
        </section>
        <WorkshopGallery />
        <section className="site-contact site-container" id="contact">
          <div>
            <p className="site-kicker">Make room for your next idea</p>
            <h2>
              Let’s make
              <br />
              something lasting.
            </h2>
            <p>Bring the idea. We’ll help work out the details.</p>
            <div className="site-contact-details">
              <a href="tel:+256704758195">
                <Phone size={18} />
                0704 758 195
              </a>
              <a href="mailto:mulumbakacm@gmail.com">
                <Mail size={18} />
                mulumbakacm@gmail.com
              </a>
              <span>
                <MapPin size={18} />
                Bwaise, opposite Total · Kampala
              </span>
            </div>
          </div>
          <EnquiryForm />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
