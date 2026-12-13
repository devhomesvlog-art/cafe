import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { isIntroDone, onIntroDone } from '../lib/intro';
import farziMedallion from '../assets/images/farzi_medallion.png';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const NAV_LINKS = [
  { id: 'discover', label: 'Discover', href: '#discover' },
  { id: 'philosophy', label: 'Our Philosophy', href: '#philosophy' },
  { id: 'menu', label: 'Menu', href: '#menu' },
  { id: 'experiences', label: 'Experiences', href: '#experiences' },
  { id: 'gallery', label: 'Gallery', href: '#gallery' },
  { id: 'locations', label: 'Locations', href: '#locations' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState<string>('discover');
  const progressRef = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(isIntroDone());

  // Wait for the opening animation before the bar slides in.
  useEffect(() => onIntroDone(() => setReady(true)), []);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      setScrolled(y > 36);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sectionIds = [...NAV_LINKS.map((l) => l.id), 'signature', 'reservations'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-30% 0px -45% 0px', threshold: [0.1, 0.4] },
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const solid = scrolled && !mobileOpen;

  return (
    <motion.header
      initial={{ y: -70, opacity: 0 }}
      animate={{ y: ready ? 0 : -70, opacity: ready ? 1 : 0 }}
      transition={{ duration: 0.7, ease: EASE }}
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-500 ${
        solid
          ? 'bg-obsidian/95 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.9)]'
          : 'bg-gradient-to-b from-obsidian/70 via-obsidian/20 to-transparent'
      }`}
    >
      <nav
        key={String(ready)}
        aria-label="Primary"
        className={`${ready ? '' : 'invisible '}mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-6 transition-[padding] duration-500 lg:px-12 ${
          solid ? 'py-3' : 'py-5'
        }`}
      >
        {/* Wordmark with animated brass ornament */}
        <motion.a
          href="#discover"
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: EASE }}
          className="group relative z-[70] flex shrink-0 items-center gap-3 whitespace-nowrap"
        >
          <span className="relative inline-flex h-10 w-10 items-center justify-center lg:h-11 lg:w-11">
            <img
              src={farziMedallion}
              alt=""
              width={44}
              height={44}
              className="h-full w-full object-contain transition-all duration-500 ease-out group-hover:scale-110 group-hover:drop-shadow-[0_0_10px_rgba(182,154,104,0.75)]"
            />
          </span>
          <span className="font-serif text-lg font-medium tracking-[0.26em] text-ivory transition-colors duration-300 group-hover:text-gold-light lg:text-xl">
            FARZI CAFÉ
          </span>
        </motion.a>

        <div className="hidden items-center gap-6 md:flex lg:gap-9">
          <ul className="flex items-center gap-1 lg:gap-2">
            {NAV_LINKS.map((item, i) => {
              const isActive =
                activeId === item.id || (item.id === 'philosophy' && activeId === 'signature');
              return (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.25 + i * 0.06, ease: EASE }}
                >
                  <a
                    href={item.href}
                    className={`group relative block px-3 pb-3 pt-2 text-[10px] font-medium uppercase tracking-[0.16em] whitespace-nowrap transition-colors duration-300 lg:px-3.5 lg:text-[11px] lg:tracking-[0.2em] ${
                      isActive ? 'text-gold-light' : 'text-ivory/85 hover:text-gold'
                    }`}
                  >
                    {/* Label rolls up on hover to reveal a gold duplicate */}
                    <span className="relative block h-[1.4em] overflow-hidden leading-[1.4em]">
                      <span className="flex flex-col transition-transform duration-300 ease-out group-hover:-translate-y-1/2">
                        <span className="block h-[1.4em]">{item.label}</span>
                        <span aria-hidden="true" className="block h-[1.4em] text-gold">
                          {item.label}
                        </span>
                      </span>
                    </span>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-indicator"
                        aria-hidden="true"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-x-3 bottom-0 flex flex-col items-center lg:inset-x-3.5"
                      >
                        <span className="h-px w-full bg-gradient-to-r from-transparent via-gold-light to-transparent" />
                        <span className="mt-[3px] h-1 w-1 rotate-45 bg-gold-light" />
                      </motion.span>
                    )}
                  </a>
                </motion.li>
              );
            })}
          </ul>

          <motion.a
            href="#reservations"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.7, ease: EASE }}
            className="group relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-full border border-gold/70 bg-gold/5 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] whitespace-nowrap text-gold transition-all duration-300 hover:border-gold hover:text-obsidian hover:shadow-[0_10px_30px_-8px_rgba(182,154,104,0.65)] lg:px-7 lg:py-3 lg:text-[11px] lg:tracking-[0.2em]"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 origin-left scale-x-0 bg-gradient-to-r from-gold to-gold-light transition-transform duration-500 ease-out group-hover:scale-x-100"
            />
            <span
              aria-hidden="true"
              className="nav-shimmer pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-ivory/30 to-transparent"
            />
            <span className="relative">Reservations</span>
            <ArrowUpRight
              size={13}
              className="relative transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </motion.a>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="relative z-[70] inline-flex h-11 w-11 items-center justify-center rounded-full border border-gold/30 text-ivory transition-colors hover:border-gold hover:text-gold md:hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={mobileOpen ? 'x' : 'menu'}
              initial={{ rotate: -80, opacity: 0, scale: 0.6 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 80, opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.2 }}
              className="inline-flex"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </motion.span>
          </AnimatePresence>
        </button>
      </nav>

      {/* Gold hairline + scroll progress */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gold/15 transition-opacity duration-300 ${
          solid ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span
          ref={progressRef}
          className="absolute inset-x-0 -top-px block h-[2px] origin-left scale-x-0 bg-gradient-to-r from-gold/30 via-gold to-gold-light"
        />
      </span>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[65] flex flex-col justify-center bg-burgundy px-8"
          >
            <ul className="space-y-3">
              {[...NAV_LINKS, { id: 'reservations', label: 'Reservations', href: '#reservations' }].map(
                (item, idx) => (
                  <motion.li
                    key={item.id}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.1 + idx * 0.04, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <a
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex items-baseline gap-4 py-1.5 font-serif text-4xl text-ivory transition-colors hover:text-gold"
                    >
                      <span className="font-mono text-xs text-gold">0{idx + 1}</span>
                      <span>{item.label}</span>
                    </a>
                  </motion.li>
                ),
              )}
            </ul>
            <p className="mt-10 border-t border-gold/25 pt-5 text-xs tracking-wider text-ivory/75">
              E-38/39, Inner Circle, Connaught Place, New Delhi
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
