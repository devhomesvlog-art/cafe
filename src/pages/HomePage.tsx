import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUpRight, Clock, MapPin, Phone, X } from 'lucide-react';
import {
  CHAAT_THEATRE_IMAGE,
  COCKTAIL_BAR_IMAGE,
  DEFAULT_RESTAURANT_SETTINGS,
  EXPERIENCES_DATA,
  formatINR,
  GUEST_REVIEWS,
  HERO_AMBIENCE_IMAGE,
  HERO_PLATE_IMAGE,
  LIVE_DINING_IMAGE,
  RESTAURANT_LOCATION,
  SIGNATURE_DISHES,
} from '../data/farziData';
import { formatTime12h, subscribeSettings } from '../services/reservationService';
import type { MenuItem, RestaurantSettings } from '../types/restaurant';
import { DishPhoto } from '../components/DishPhoto';
import { GallerySection } from '../components/GallerySection';
import { MenuSection } from '../components/MenuSection';
import {
  LUXURY_EASE,
  ParallaxFrame,
  Reveal,
  TiltCard3D,
} from '../components/MotionPrimitives';
import { IntroSplash } from '../components/IntroSplash';
import { Navbar } from '../components/Navbar';
import { ReservationSection } from '../components/ReservationSection';
const ThreeSpiceAmbient = lazy(() =>
  import('../components/ThreeSpiceAmbient').then((m) => ({ default: m.ThreeSpiceAmbient })),
);
import { WaveTransition } from '../components/WaveTransition';

const MARQUEE_DISHES = [
  'Dal Chawal Arancini',
  'Cheese & Truffle Kulcha',
  'Butter Chicken Bao',
  'Farzi Fried Chicken',
  'Illusion Chicken Tikka Biryani',
  'Ras Malai Tres Leches',
];

export function HomePage() {
  const [settings, setSettings] = useState<RestaurantSettings>(DEFAULT_RESTAURANT_SETTINGS);
  const [selectedSignature, setSelectedSignature] = useState<MenuItem | null>(null);
  const [showMap, setShowMap] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [showAmbient, setShowAmbient] = useState(false);

  // Load the 3D hero ornament only after the page is interactive, and skip it
  // on small / low-power devices where it would cost more than it adds.
  useEffect(() => {
    const lowPower =
      window.matchMedia('(max-width: 767px)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) < 4 ||
      (navigator.hardwareConcurrency ?? 8) < 4;
    if (lowPower) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const start = () => setShowAmbient(true);
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(start, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(start, 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    return subscribeSettings(setSettings);
  }, []);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || showMap) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShowMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '350px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [showMap]);

  useEffect(() => {
    if (!selectedSignature) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSignature(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedSignature]);

  return (
    <div className="min-h-screen bg-obsidian text-ivory">
      <IntroSplash />
      <Navbar />

      <main>
        {/* 1. HERO SECTION */}
        <section
          id="discover"
          className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-obsidian pt-20"
        >
          {/* Ambient Luxury Dining Room Backdrop */}
          <div className="pointer-events-none absolute inset-0">
            <img
              src={HERO_AMBIENCE_IMAGE}
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              decoding="async"
              className="h-full w-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-obsidian/95 via-obsidian/70 to-burgundy-deep/35" />
            <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-transparent to-obsidian/65" />
          </div>

          <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1440px] items-center gap-10 px-6 py-10 md:grid-cols-12 lg:gap-8 lg:px-12 lg:py-12">
            {/* Left Editorial Headline (always first in DOM so text never trails plate) */}
            <div className="md:col-span-6">
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1, ease: LUXURY_EASE }}
                className="eyebrow"
              >
                Connaught Place · New Delhi · Modern Indian
              </motion.p>

              <h1 className="mt-5 font-serif text-[clamp(3.2rem,7.8vw,6.8rem)] font-medium leading-[0.9] tracking-[-0.02em] text-ivory">
                <motion.span
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.85, delay: 0.2, ease: LUXURY_EASE }}
                  className="block"
                >
                  Tradition,
                </motion.span>
                <motion.span
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.85, delay: 0.34, ease: LUXURY_EASE }}
                  className="block"
                >
                  with a
                </motion.span>
                <motion.em
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.85, delay: 0.48, ease: LUXURY_EASE }}
                  className="block italic text-gold-light"
                >
                  twist.
                </motion.em>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.6, ease: LUXURY_EASE }}
                className="mt-6 max-w-lg text-base leading-relaxed text-ivory/85"
              >
                An avant-garde modern Indian bistro where nostalgic regional flavours meet culinary theatre, botanical mixology, and candlelit Connaught Place hospitality.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.72, ease: LUXURY_EASE }}
                className="mt-8 flex flex-wrap items-center gap-4"
              >
                <a
                  href="#reservations"
                  className="inline-flex items-center gap-2.5 rounded-xl bg-gold px-8 py-4 text-xs font-semibold tracking-[0.18em] text-obsidian shadow-[0_14px_34px_-10px_rgba(182,154,104,0.5)] transition-all hover:bg-ivory hover:shadow-[0_18px_40px_-10px_rgba(243,235,221,0.45)]"
                >
                  <span>Reserve a Table</span>
                  <ArrowUpRight size={15} />
                </a>
                <a
                  href="#menu"
                  className="inline-flex items-center gap-2 rounded-xl border border-gold/45 bg-charcoal/80 px-6 py-4 text-xs font-medium tracking-[0.16em] text-ivory transition-colors hover:border-gold hover:bg-charcoal hover:text-gold"
                >
                  <span>Explore Menu</span>
                  <ArrowDown size={14} />
                </a>
              </motion.div>
            </div>

            {/* Right 3D Architectural Astrolabe + Enlarged Signature Plate */}
            <div className="relative mx-auto aspect-square w-[min(92vw,540px)] md:col-span-6 md:w-full md:max-w-[640px] md:justify-self-end">
              {/* Soft Candlelit Stage Halo & Ambient Ground Shadow behind plate (pure radial gradient, zero expensive CSS filter blur) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[2%] rounded-full bg-[radial-gradient(circle,rgba(0,0,0,0.68)_36%,rgba(182,154,104,0.20)_54%,rgba(84,29,39,0.18)_66%,transparent_76%)]"
              />
              {showAmbient && (
                <Suspense fallback={null}>
                  <ThreeSpiceAmbient className="absolute inset-0 h-full w-full" />
                </Suspense>
              )}
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.65, ease: LUXURY_EASE }}
                className="relative z-10 flex h-full w-full items-center justify-center p-3 sm:p-5"
              >
                <img
                  src={HERO_PLATE_IMAGE}
                  alt="Farzi Café signature culinary creation"
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full select-none object-contain transition-transform duration-700 ease-out hover:rotate-3 hover:scale-[1.02]"
                />
              </motion.div>
            </div>
          </div>

          {/* Grounded First-Fold Hospitality Strip */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.55, ease: LUXURY_EASE }}
            className="relative z-10 border-t border-gold/20 bg-obsidian/88"
          >
            <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-3 px-6 py-4 text-xs sm:grid-cols-4 lg:px-12">
              <div>
                <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-gold/80">
                  Location
                </p>
                <p className="mt-1 text-ivory/90">
                  E-38/39, Inner Circle · CP
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-gold/80">
                  Lunch Service
                </p>
                <p className="mt-1 font-mono text-ivory/90 tabular-nums">
                  {formatTime12h(settings.lunchStart)} – {formatTime12h(settings.lunchEnd)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-gold/80">
                  Dinner Service
                </p>
                <p className="mt-1 font-mono text-ivory/90 tabular-nums">
                  {formatTime12h(settings.dinnerStart)} – {formatTime12h(settings.dinnerEnd)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-gold/80">
                  Desk &amp; Valet
                </p>
                <a
                  href={`tel:${RESTAURANT_LOCATION.phone}`}
                  className="mt-1 inline-block font-mono text-ivory/90 tabular-nums transition-colors hover:text-gold"
                >
                  {RESTAURANT_LOCATION.phone}
                </a>
              </div>
            </div>
          </motion.div>
        </section>

        <WaveTransition from="obsidian" to="charcoal" compact />

        {/* MARQUEE TICKER */}
        <div
          aria-hidden="true"
          style={{ contain: 'layout paint' }}
          className="relative overflow-hidden bg-charcoal py-4"
        >
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-charcoal to-transparent sm:w-28" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-charcoal to-transparent sm:w-28" />
          <div className="marquee-track flex w-max gap-10 whitespace-nowrap font-serif text-2xl italic text-gold-light lg:text-3xl">
            {[...MARQUEE_DISHES, ...MARQUEE_DISHES, ...MARQUEE_DISHES].map((dish, i) => (
              <span key={i} className="flex items-center gap-10">
                <span>{dish}</span>
                <span className="not-italic text-gold/55">✦</span>
              </span>
            ))}
          </div>
        </div>

        <WaveTransition from="charcoal" to="ivory" flip />

        {/* 2. RESTAURANT INTRODUCTION & CULINARY PHILOSOPHY */}
        <section
          id="philosophy"
          className="bg-ivory px-6 py-20 text-obsidian lg:px-12 lg:py-28"
        >
          <div className="mx-auto max-w-[1440px]">
            <div className="grid gap-12 lg:grid-cols-12">
              <Reveal className="lg:col-span-7">
                <p className="eyebrow !text-burgundy">Our Philosophy</p>
                <h2 className="mt-5 font-serif text-[clamp(2.6rem,6.5vw,6.2rem)] leading-[0.94] tracking-[-0.02em]">
                  Not just a meal.{' '}
                  <em className="text-burgundy">An experiment.</em>
                </h2>
              </Reveal>

              <Reveal delay={0.12} className="lg:col-span-4 lg:col-start-9 lg:pt-8">
                <p className="font-serif text-2xl leading-snug text-obsidian">
                  Familiar flavours, rearranged. The comfort of slow-simmered dal, street chaat, and charcoal tikka—reimagined through modern technique.
                </p>
                <p className="mt-5 text-sm leading-relaxed text-obsidian/75">
                  Located on the historic Inner Circle of Connaught Place, Farzi Café pairs rooted Indian hospitality with playful molecular illusion—honouring spice, smoke, and temperature in equal measure.
                </p>
                <div className="mt-7 grid grid-cols-3 gap-4 border-t border-obsidian/15 pt-5 text-xs">
                  <div>
                    <p className="font-mono text-[11px] text-burgundy">01</p>
                    <p className="mt-1 font-medium text-obsidian">Clay Tandoor</p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] text-burgundy">02</p>
                    <p className="mt-1 font-medium text-obsidian">Table Theatre</p>
                  </div>
                  <div>
                    <p className="font-mono text-[11px] text-burgundy">03</p>
                    <p className="mt-1 font-medium text-obsidian">Spice Craft</p>
                  </div>
                </div>
              </Reveal>
            </div>

            <div className="mt-16 grid items-end gap-8 lg:grid-cols-12 lg:gap-10">
              <Reveal className="lg:col-span-5">
                <ParallaxFrame range={18}>
                  <div className="group overflow-hidden rounded-2xl border border-obsidian/15 bg-obsidian shadow-2xl">
                    <DishPhoto
                      name="Margherita Kulcha"
                      src="/images/farzi/farzi_7.webp"
                      className="aspect-[4/5] w-full transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                </ParallaxFrame>
                <p className="mt-3.5 text-xs tracking-wider text-obsidian/70">
                  01 · Heritage Clay Tandoor &amp; Blistered Kulcha Craft
                </p>
              </Reveal>

              <Reveal delay={0.1} className="lg:col-span-4 lg:pb-8">
                <ParallaxFrame range={-16}>
                  <div className="group overflow-hidden rounded-2xl border border-burgundy/25 shadow-2xl">
                    <DishPhoto
                      name="Dal Chawal Arancini"
                      src="/images/farzi/farzi_5.webp"
                      className="aspect-square w-full transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </div>
                </ParallaxFrame>
                <p className="mt-3.5 text-xs tracking-wider text-obsidian/70">
                  02 · Comfort Reinvented: Dal Chawal Arancini
                </p>
              </Reveal>

              <Reveal delay={0.18} className="lg:col-span-3">
                <div className="group overflow-hidden rounded-2xl border border-obsidian/15 shadow-xl">
                  <DishPhoto
                    name="Saffron Espuma Chaat"
                    src={CHAAT_THEATRE_IMAGE}
                    className="aspect-[3/4] w-full transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
                <p className="mt-3.5 text-xs tracking-wider text-obsidian/70">
                  03 · Table-Side Saffron Espuma &amp; Lotus Crisp
                </p>
              </Reveal>
            </div>
          </div>
        </section>

        <WaveTransition from="ivory" to="obsidian" />

        {/* 3. SIGNATURE DISHES WITH 3D TILT INTERACTION */}
        <section
          id="signature"
          className="bg-obsidian px-6 py-20 text-ivory lg:px-12 lg:py-28"
        >
          <div className="mx-auto max-w-[1440px]">
            <Reveal>
              <p className="eyebrow">Signature Plates</p>
              <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <h2 className="font-serif text-5xl leading-[0.95] lg:text-7xl">
                  Six plates, <em className="text-gold">reimagined.</em>
                </h2>
                <p className="max-w-md text-sm leading-relaxed text-stone">
                  The dishes that define the Farzi Café table—crafted with heirloom spices, unexpected textures, and dramatic presentation.
                </p>
              </div>
            </Reveal>

            <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {SIGNATURE_DISHES.map((dish, idx) => (
                <Reveal key={dish.id} delay={(idx % 3) * 0.08}>
                  <TiltCard3D maxTilt={6}>
                    <article
                      onClick={() => setSelectedSignature(dish)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedSignature(dish);
                        }
                      }}
                      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-gold/25 bg-charcoal shadow-lg transition-all duration-300 hover:border-gold/65 hover:shadow-[0_24px_60px_-14px_rgba(182,154,104,0.2)]"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-obsidian">
                        <DishPhoto
                          name={dish.name}
                          category={dish.category}
                          className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/15 to-transparent" />
                        <span className="absolute bottom-3 left-4 font-mono text-[11px] tracking-[0.2em] text-gold/90">
                          0{idx + 1}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-6">
                        <div>
                          <div className="flex items-baseline justify-between gap-3">
                            <h3 className="font-serif text-2xl font-medium text-ivory transition-colors group-hover:text-gold-light">
                              {dish.name}
                            </h3>
                            <span className="shrink-0 font-mono text-sm text-gold tabular-nums">
                              {formatINR(dish.price)}
                            </span>
                          </div>
                          <p className="mt-2.5 text-xs leading-relaxed text-stone">
                            {dish.description}
                          </p>
                        </div>
                        <div className="mt-5 flex items-center justify-between border-t border-gold/15 pt-3.5 text-xs text-ivory/75">
                          <span className="capitalize">
                            {dish.dietary === 'veg' ? 'Vegetarian' : 'Non-Vegetarian'} ·{' '}
                            {dish.category.replace(/-/g, ' ')}
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-gold transition-transform group-hover:translate-x-0.5">
                            <span>Inspect</span>
                            <ArrowUpRight size={13} />
                          </span>
                        </div>
                      </div>
                    </article>
                  </TiltCard3D>
                </Reveal>
              ))}
            </div>
          </div>

          {selectedSignature && (
            <div
              role="dialog"
              aria-modal="true"
              onClick={() => setSelectedSignature(null)}
              className="fixed inset-0 z-[85] flex items-center justify-center bg-obsidian/85 p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-gold/40 bg-charcoal text-ivory shadow-2xl"
              >
                <button
                  type="button"
                  aria-label="Close dish preview"
                  onClick={() => setSelectedSignature(null)}
                  className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-obsidian/80 text-ivory transition-colors hover:bg-gold hover:text-obsidian"
                >
                  <X size={18} />
                </button>
                <DishPhoto
                  name={selectedSignature.name}
                  category={selectedSignature.category}
                  className="aspect-[16/10] w-full"
                />
                <div className="p-6 sm:p-8">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-serif text-3xl text-ivory">
                      {selectedSignature.name}
                    </h3>
                    <span className="font-mono text-lg text-gold tabular-nums">
                      {formatINR(selectedSignature.price)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone">
                    {selectedSignature.description}
                  </p>
                  <div className="mt-6 flex items-center justify-between gap-4 border-t border-gold/20 pt-4">
                    <a
                      href="#reservations"
                      onClick={() => setSelectedSignature(null)}
                      className="rounded-xl bg-gold px-6 py-2.5 text-xs font-semibold tracking-wider text-obsidian transition-colors hover:bg-ivory"
                    >
                      Book for Dinner
                    </a>
                    <button
                      type="button"
                      onClick={() => setSelectedSignature(null)}
                      className="rounded-xl border border-gold/25 px-4 py-2 text-xs text-stone transition-colors hover:border-gold hover:text-ivory"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <WaveTransition from="obsidian" to="ivory" flip />

        {/* 4. FULL INTERACTIVE FOOD MENU */}
        <MenuSection />

        <WaveTransition from="ivory" to="charcoal" />

        {/* 5. RESTAURANT AMBIENCE & EXPERIENCES */}
        <section
          id="experiences"
          className="bg-charcoal px-6 py-20 text-ivory lg:px-12 lg:py-28"
        >
          <div className="mx-auto max-w-[1440px]">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <Reveal>
                  <p className="eyebrow">Ambience & Craft</p>
                  <h2 className="mt-4 font-serif text-5xl leading-[0.95] lg:text-7xl">
                    More than <em className="text-gold">dinner.</em>
                  </h2>
                  <p className="mt-5 max-w-xl text-sm leading-relaxed text-stone">
                    Designed for unhurried evenings in New Delhi—pairing deep burgundy velvet, warm brushed brass lighting, and theatrical botanical mixology.
                  </p>
                </Reveal>

                <ol className="mt-10 divide-y divide-gold/20 border-y border-gold/20">
                  {EXPERIENCES_DATA.map((item) => (
                    <li key={item.number} className="grid gap-3 py-6 sm:grid-cols-12 sm:items-baseline">
                      <span className="font-mono text-sm text-gold sm:col-span-2">
                        {item.number}
                      </span>
                      <div className="sm:col-span-10">
                        <h3 className="font-serif text-2xl text-ivory">{item.title}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-stone">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid gap-6 lg:col-span-6">
                <Reveal>
                  <figure className="group relative overflow-hidden rounded-2xl border border-gold/25 bg-obsidian shadow-2xl">
                    <DishPhoto
                      name="Smoked Saffron Cocktail Bar"
                      src={COCKTAIL_BAR_IMAGE}
                      className="aspect-[16/10] w-full transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/20 to-transparent" />
                    <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5">
                      <div>
                        <p className="text-[11px] tracking-[0.2em] uppercase text-gold">
                          01 · Apothecary Bar
                        </p>
                        <p className="mt-0.5 font-serif text-xl text-ivory">
                          Botanical Mixology &amp; Smoked Saffron Elixirs
                        </p>
                      </div>
                    </figcaption>
                  </figure>
                </Reveal>
                <Reveal delay={0.1}>
                  <figure className="group relative overflow-hidden rounded-2xl border border-gold/25 bg-obsidian shadow-2xl">
                    <DishPhoto
                      name="Evening Dining Room"
                      src={LIVE_DINING_IMAGE}
                      className="aspect-[16/10] w-full transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/20 to-transparent" />
                    <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5">
                      <div>
                        <p className="text-[11px] tracking-[0.2em] uppercase text-gold">
                          02 · Inner Circle Salon
                        </p>
                        <p className="mt-0.5 font-serif text-xl text-ivory">
                          Candlelit Evenings &amp; Acoustic Performances
                        </p>
                      </div>
                    </figcaption>
                  </figure>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        <WaveTransition from="charcoal" to="obsidian" flip />

        {/* 6. FOOD & HOSPITALITY GALLERY */}
        <GallerySection />

        <WaveTransition from="obsidian" to="ivory" />

        {/* 7. GUEST REVIEWS & CRITICAL ACCLAIM */}
        <section className="bg-ivory px-6 py-20 text-obsidian lg:px-12 lg:py-28">
          <div className="mx-auto max-w-[1440px]">
            <Reveal>
              <p className="eyebrow !text-burgundy">Guest Reflections</p>
              <h2 className="mt-4 font-serif text-5xl leading-[0.95] lg:text-6xl">
                Words from <em className="text-burgundy">the table.</em>
              </h2>
            </Reveal>

            <div className="mt-12 grid gap-8 lg:grid-cols-3">
              {GUEST_REVIEWS.map((review, i) => (
                <Reveal key={review.author} delay={i * 0.08}>
                  <blockquote className="flex h-full flex-col justify-between rounded-2xl border border-obsidian/12 bg-white/85 p-8 shadow-[0_12px_36px_-18px_rgba(17,16,15,0.18)] transition-all duration-300 hover:-translate-y-1 hover:border-burgundy/30 hover:shadow-[0_24px_48px_-18px_rgba(84,29,39,0.2)]">
                    <div>
                      <span
                        aria-hidden="true"
                        className="block font-serif text-5xl leading-none text-burgundy/30"
                      >
                        “
                      </span>
                      <p className="mt-2 font-serif text-2xl leading-snug text-obsidian">
                        {review.quote}
                      </p>
                    </div>
                    <footer className="mt-8 border-t border-obsidian/12 pt-4 text-xs">
                      <p className="font-semibold text-obsidian">{review.author}</p>
                      <p className="mt-0.5 text-obsidian/65">{review.role}</p>
                      <p className="mt-1 font-medium text-burgundy">{review.course}</p>
                    </footer>
                  </blockquote>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <WaveTransition from="ivory" to="burgundy" flip />

        {/* 8. MULTI-STEP REAL-TIME RESERVATION ENGINE */}
        <ReservationSection />

        <WaveTransition from="burgundy" to="ivory" />

        {/* 9. LOCATION & CONTACT */}
        <section
          id="locations"
          className="bg-ivory px-6 py-20 text-obsidian lg:px-12 lg:py-28"
        >
          <div className="mx-auto grid max-w-[1440px] items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Reveal>
                <div className="rounded-2xl border border-obsidian/12 bg-white/80 p-8 shadow-[0_16px_42px_-20px_rgba(17,16,15,0.18)] sm:p-10">
                  <p className="eyebrow !text-burgundy">Visit Us</p>
                  <h2 className="mt-4 font-serif text-5xl leading-[0.95] lg:text-6xl">
                    Connaught <em className="text-burgundy">Place.</em>
                  </h2>

                  <address className="mt-7 space-y-1 font-serif text-2xl not-italic leading-snug text-obsidian">
                    {RESTAURANT_LOCATION.addressLines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </address>

                  <dl className="mt-7 space-y-3 border-t border-obsidian/15 pt-6 text-sm">
                    <div className="flex items-center gap-3">
                      <Phone size={15} className="shrink-0 text-burgundy" />
                      <a
                        href={`tel:${RESTAURANT_LOCATION.phone}`}
                        className="font-mono underline tabular-nums hover:text-burgundy"
                      >
                        {RESTAURANT_LOCATION.phone}
                      </a>
                    </div>
                    <div className="flex items-start gap-3">
                      <Clock size={15} className="mt-1 shrink-0 text-burgundy" />
                      <div className="tabular-nums">
                        <p>
                          Lunch: {formatTime12h(settings.lunchStart)} –{' '}
                          {formatTime12h(settings.lunchEnd)}
                        </p>
                        <p>
                          Dinner: {formatTime12h(settings.dinnerStart)} –{' '}
                          {formatTime12h(settings.dinnerEnd)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <MapPin size={15} className="shrink-0 text-burgundy" />
                      <span>Inner Circle, Block E · Valet Parking Available</span>
                    </div>
                  </dl>

                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${RESTAURANT_LOCATION.mapsQuery}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-8 inline-flex items-center gap-2 rounded-xl bg-burgundy px-7 py-3.5 text-xs font-semibold tracking-[0.16em] text-ivory transition-colors hover:bg-obsidian"
                  >
                    <span>Get Directions</span>
                    <ArrowUpRight size={15} />
                  </a>
                </div>
              </Reveal>
            </div>

            <div ref={mapContainerRef} className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-obsidian/20 bg-charcoal/10 shadow-2xl">
                {showMap ? (
                  <iframe
                    title="Map of Farzi Café, Connaught Place, New Delhi"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://www.google.com/maps?q=${RESTAURANT_LOCATION.mapsQuery}&output=embed`}
                    className="aspect-[4/3] w-full border-0 lg:aspect-[16/10]"
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-charcoal/5 p-6 text-center lg:aspect-[16/10]">
                    <MapPin size={24} className="text-burgundy/60" />
                    <p className="mt-2 font-serif text-xl text-obsidian/70">
                      Connaught Place · Inner Circle Map
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <WaveTransition from="ivory" to="obsidian" flip />

      {/* 10. EDITORIAL FOOTER */}
      <footer className="bg-obsidian px-6 pb-10 pt-16 text-ivory lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <p className="font-serif text-[clamp(2.5rem,10vw,8.5rem)] leading-none tracking-[0.12em] text-ivory/90">
            FARZI CAFÉ
          </p>

          <div className="mt-12 grid gap-10 border-t border-gold/20 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="eyebrow">Explore</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
                <li><a href="#philosophy" className="transition-colors hover:text-gold">Our Philosophy</a></li>
                <li><a href="#signature" className="transition-colors hover:text-gold">Signature Dishes</a></li>
                <li><a href="#menu" className="transition-colors hover:text-gold">Full Menu</a></li>
                <li><a href="#gallery" className="transition-colors hover:text-gold">Gallery</a></li>
                <li><a href="#reservations" className="transition-colors hover:text-gold">Reservations</a></li>
              </ul>
            </div>

            <div>
              <p className="eyebrow">Connaught Place</p>
              <address className="mt-4 space-y-1 text-sm not-italic leading-relaxed text-ivory/80">
                {RESTAURANT_LOCATION.addressLines.map((l) => (
                  <span key={l} className="block">{l}</span>
                ))}
              </address>
            </div>

            <div>
              <p className="eyebrow">Concierge</p>
              <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
                <li>
                  <a href={`tel:${RESTAURANT_LOCATION.phone}`} className="font-mono tabular-nums transition-colors hover:text-gold">
                    {RESTAURANT_LOCATION.phone}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${RESTAURANT_LOCATION.email}`} className="transition-colors hover:text-gold">
                    {RESTAURANT_LOCATION.email}
                  </a>
                </li>
                <li className="text-xs text-stone">
                  Private dining &amp; table inquiries
                </li>
              </ul>
            </div>

            <div>
              <p className="eyebrow">Notice</p>
              <p className="mt-4 text-xs leading-relaxed text-stone">
                Farzi Café · Connaught Place, New Delhi. All reservation times are displayed and stored in Asia/Kolkata (IST).
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-col justify-between gap-3 border-t border-gold/15 pt-6 text-xs text-stone sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Farzi Café · Connaught Place, New Delhi</p>
            <p className="tabular-nums">
              Open Daily · {formatTime12h(settings.lunchStart)} – {formatTime12h(settings.dinnerEnd)} IST
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
