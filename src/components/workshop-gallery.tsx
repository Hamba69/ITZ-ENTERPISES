'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import images from '@/data/gallery-images.json';

export function WorkshopGallery() {
  const [category, setCategory] = useState('All photographs'),
    [expanded, setExpanded] = useState(false),
    [selected, setSelected] = useState<(typeof images)[number] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  const filtered = images.filter((i) => category === 'All photographs' || i.category === category);
  const touchStart = useRef<number | null>(null);

  const movePhoto = (direction: number) => {
    if (!selected || !filtered.length) return;
    const index = filtered.findIndex((item) => item.id === selected.id);
    setSelected(filtered[(index + direction + filtered.length) % filtered.length]);
  };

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
          <h2>
            Inside the <em>archive.</em>
          </h2>
        </div>
        <p>
          Explore {images.length} photographs of metalwork, structures and fabrication details from
          the supplied collection.
        </p>
      </div>
      <div className="site-filters" aria-label="Filter archive photographs">
        {['All photographs', ...new Set(images.map((i) => i.category))].map((c) => {
          const count =
            c === 'All photographs'
              ? images.length
              : images.filter((i) => i.category === c).length;
          return (
            <button
              key={c}
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c);
                setExpanded(false);
              }}
            >
              {c}
              <span className="site-filter-count">{count}</span>
            </button>
          );
        })}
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
              <span className="site-archive-expand" aria-hidden="true">
                <Expand size={14} />
              </span>
            </span>
            <span className="site-archive-meta">
              <span className="site-archive-title">{i.title}</span>
              <small>{i.category}</small>
            </span>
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
        onClick={(e) => {
          if (e.target === e.currentTarget) setSelected(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            movePhoto(1);
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            movePhoto(-1);
          }
        }}
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const end = event.changedTouches[0]?.clientX;
          if (
            touchStart.current !== null &&
            end !== undefined &&
            Math.abs(end - touchStart.current) > 60
          ) {
            movePhoto(end < touchStart.current ? 1 : -1);
          }
          touchStart.current = null;
        }}
      >
        <div className="site-dialog-topbar">
          <span className="site-kicker">{selected?.category}</span>
          <button className="site-button secondary" onClick={() => setSelected(null)}>
            Close photograph
          </button>
        </div>
        {selected && (
          <>
            <Image
              src={selected.image}
              alt={selected.alt}
              width={selected.width}
              height={selected.height}
              sizes="90vw"
            />
            <div className="site-photo-controls" aria-label="Photograph controls">
              <button type="button" onClick={() => movePhoto(-1)}>
                <ChevronLeft size={16} /> Previous photograph
              </button>
              <p aria-live="polite">
                {selected.title}{' '}
                <small>
                  ({filtered.findIndex((item) => item.id === selected.id) + 1} of {filtered.length})
                </small>
              </p>
              <button type="button" onClick={() => movePhoto(1)}>
                Next photograph <ChevronRight size={16} />
              </button>
            </div>
            <small>{selected.category} · Supplied workshop archive · Use arrow keys to browse</small>
          </>
        )}
      </dialog>
    </section>
  );
}
