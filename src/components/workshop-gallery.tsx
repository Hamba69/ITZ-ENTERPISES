'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import images from '@/data/gallery-images.json';
export function WorkshopGallery() {
  const [category, setCategory] = useState('All photographs'),
    [expanded, setExpanded] = useState(false),
    [selected, setSelected] = useState<(typeof images)[number] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  const filtered = images.filter((i) => category === 'All photographs' || i.category === category);
  const visible = expanded ? filtered : filtered.slice(0, 8);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
    else {
      dialog.current?.close();
      trigger.current?.focus();
    }
  }, [selected]);
  return (
    <section className="site-section site-container" id="archive">
      <div className="site-heading">
        <div>
          <p className="site-kicker">The work, up close</p>
          <h2>Inside the archive.</h2>
        </div>
        <p>
          Explore {images.length} photographs of metalwork, structures and fabrication details from
          the supplied collection.
        </p>
      </div>
      <div className="site-filters" aria-label="Filter archive photographs">
        {['All photographs', ...new Set(images.map((i) => i.category))].map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => {
              setCategory(c);
              setExpanded(false);
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="site-archive-grid">
        {visible.map((i) => (
          <button
            className="site-archive-tile"
            key={i.id}
            onClick={(e) => {
              trigger.current = e.currentTarget;
              setSelected(i);
            }}
            aria-label={`View photograph: ${i.title}`}
          >
            <span className="site-archive-photo">
              <Image src={i.image} alt={i.alt} fill sizes="(max-width:600px) 50vw, 25vw" />
            </span>
            <span>{i.title}</span>
            <small>{i.category}</small>
          </button>
        ))}
      </div>
      <div className="site-archive-bottom">
        <p role="status">
          Showing {visible.length} of {filtered.length} photographs
        </p>
        {filtered.length > 8 && (
          <button className="site-button secondary" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show fewer photographs' : 'View all photographs'}
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        className="site-photo-dialog"
        aria-label="Workshop photograph"
        onCancel={() => setSelected(null)}
      >
        <button className="site-button secondary" onClick={() => setSelected(null)}>
          Close photograph
        </button>
        {selected && (
          <>
            <Image
              src={selected.image}
              alt={selected.alt}
              width={selected.width}
              height={selected.height}
              sizes="90vw"
            />
            <p>{selected.title}</p>
            <small>{selected.category} · Supplied workshop archive</small>
          </>
        )}
      </dialog>
    </section>
  );
}
