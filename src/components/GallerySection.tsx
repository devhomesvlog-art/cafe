import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { GALLERY_ITEMS, type GalleryEntry } from '../data/farziData';
import { DishPhoto } from './DishPhoto';
import { Reveal } from './MotionPrimitives';

function GalleryArtwork({ art }: { art: NonNullable<GalleryEntry['art']> }) {
  if (art === 'ivory-orbit') {
    return (
      <div className="relative h-full w-full overflow-hidden bg-ivory">
        <svg viewBox="0 0 640 240" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
          <circle cx="250" cy="-20" r="145" fill="#541D27" />
          <circle cx="250" cy="30" r="205" fill="none" stroke="#541D27" strokeWidth="1.75" />
          <circle cx="426" cy="118" r="24" fill="#F3EBDD" stroke="#541D27" strokeWidth="1.75" />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-stone">
      <svg viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <circle cx="158" cy="118" r="102" fill="none" stroke="#1A1816" strokeWidth="1.2" opacity="0.85" />
        <circle cx="158" cy="118" r="52" fill="#1A1816" />
        <circle cx="176" cy="96" r="14" fill="none" stroke="#36322D" strokeWidth="1" opacity="0.7" />
      </svg>
    </div>
  );
}

export function GallerySection() {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIdx === null) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % GALLERY_ITEMS.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxIdx]);

  return (
    <section
      id="gallery"
      className="bg-obsidian px-6 py-20 text-ivory lg:px-12 lg:py-28"
    >
      <div className="mx-auto max-w-[1160px]">
        <Reveal>
          <p className="eyebrow">Gallery</p>
          <h2 className="mt-4 font-serif text-5xl leading-[0.95] lg:text-7xl">
            Moments, <em className="text-gold">framed.</em>
          </h2>
          <p className="mt-4 max-w-xl text-xs leading-relaxed text-stone">
            Live acoustic performances, champagne celebrations, courtyard terrace nights, and private soirées inside Connaught Place.
          </p>
        </Reveal>

        <div className="mt-10 grid grid-flow-dense auto-rows-[160px] grid-cols-2 gap-3.5 lg:auto-rows-[185px] lg:grid-cols-4">
          {GALLERY_ITEMS.map((item, idx) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              aria-label={`View ${item.title} full screen`}
              className={`group relative overflow-hidden rounded-2xl bg-charcoal text-left transition-transform duration-300 hover:-translate-y-0.5 ${item.span}`}
            >
              {item.art ? (
                <div className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.03]">
                  <GalleryArtwork art={item.art} />
                </div>
              ) : (
                <DishPhoto
                  name={item.title}
                  src={item.src}
                  className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                <div>
                  <p className="text-[11px] tracking-wider text-gold">
                    {item.category}
                  </p>
                  <p className="mt-0.5 font-serif text-base leading-tight text-ivory sm:text-lg">
                    {item.title}
                  </p>
                </div>
                <Expand
                  size={15}
                  className="shrink-0 text-ivory/80"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Gallery Lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-obsidian/95 p-4"
          >
            <button
              type="button"
              aria-label="Close gallery viewer"
              onClick={() => setLightboxIdx(null)}
              className="absolute right-5 top-5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-gold/30 text-ivory transition-colors hover:bg-gold hover:text-obsidian"
            >
              <X size={20} />
            </button>

            <button
              type="button"
              aria-label="Previous image"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx(
                  (lightboxIdx - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length,
                );
              }}
              className="absolute left-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-gold/30 bg-obsidian/70 text-ivory transition-colors hover:bg-gold hover:text-obsidian"
            >
              <ChevronLeft size={20} />
            </button>

            <figure
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl"
            >
              <div className="overflow-hidden rounded-2xl border border-gold/30 bg-charcoal">
                {GALLERY_ITEMS[lightboxIdx].art ? (
                  <div className="aspect-[16/10] w-full">
                    <GalleryArtwork art={GALLERY_ITEMS[lightboxIdx].art!} />
                  </div>
                ) : (
                  <DishPhoto
                    name={GALLERY_ITEMS[lightboxIdx].title}
                    src={GALLERY_ITEMS[lightboxIdx].src}
                    className="aspect-[16/10] w-full"
                  />
                )}
              </div>
              <figcaption className="mt-4 flex items-center justify-between text-xs text-stone">
                <span>
                  <strong className="font-serif text-lg font-normal text-ivory">
                    {GALLERY_ITEMS[lightboxIdx].title}
                  </strong>
                  {' · '}
                  {GALLERY_ITEMS[lightboxIdx].category}
                </span>
                <span className="font-mono tabular-nums text-gold">
                  {lightboxIdx + 1} / {GALLERY_ITEMS.length}
                </span>
              </figcaption>
            </figure>

            <button
              type="button"
              aria-label="Next image"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx + 1) % GALLERY_ITEMS.length);
              }}
              className="absolute right-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-gold/30 bg-obsidian/70 text-ivory transition-colors hover:bg-gold hover:text-obsidian"
            >
              <ChevronRight size={20} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
