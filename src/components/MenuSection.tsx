import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import {
  formatINR,
  MENU_CATEGORIES,
  MENU_ITEMS,
  SEASONAL_ITEMS,
} from '../data/farziData';
import type { DietaryType, MenuItem } from '../types/restaurant';
import { DishPhoto } from './DishPhoto';
import { Reveal } from './MotionPrimitives';

function DietaryMark({ dietary }: { dietary: DietaryType }) {
  if (dietary === 'unspecified') return <span className="h-4 w-4 shrink-0" />;
  const isVeg = dietary === 'veg';
  return (
    <span
      role="img"
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
        isVeg ? 'border-[#3f7d3a]' : 'border-[#a8322d]'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${isVeg ? 'bg-[#3f7d3a]' : 'bg-[#a8322d]'}`}
      />
    </span>
  );
}

export function MenuSection() {
  const [activeCategory, setActiveCategory] = useState<string>(MENU_CATEGORIES[1].id);
  const [searchTerm, setSearchTerm] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);

  // --- Hover preview: follows the cursor smoothly and stays correct while scrolling ---
  const [previewDish, setPreviewDish] = useState<MenuItem | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const cursor = useRef({ x: -1, y: -1, inside: false });
  const pos = useRef({ x: 0, y: 0, snap: true });
  const dishLookup = useRef<Map<string, MenuItem>>(new Map());
  const hoveredId = useRef<string | null>(null);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = selectedDish !== null;

  const resolveHover = useCallback(() => {
    const { x, y, inside } = cursor.current;
    let id: string | null = null;
    if (inside && !modalOpenRef.current) {
      const el = document.elementFromPoint(x, y);
      id = el?.closest<HTMLElement>('[data-dish-id]')?.dataset.dishId ?? null;
    }
    if (id === hoveredId.current) return;
    hoveredId.current = id;
    if (id) {
      const dish = dishLookup.current.get(id) ?? null;
      if (dish) {
        setPreviewDish(dish);
        setPreviewVisible(true);
        return;
      }
    }
    setPreviewVisible(false);
  }, []);

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        resolveHover();
      });
    };
    const onMove = (e: PointerEvent) => {
      cursor.current.x = e.clientX;
      cursor.current.y = e.clientY;
      cursor.current.inside = true;
      schedule();
    };
    const onLeave = () => {
      cursor.current.inside = false;
      schedule();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', schedule);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [resolveHover]);

  // Hide preview whenever the detail modal opens or the list changes under the cursor.
  useEffect(() => {
    if (selectedDish) {
      hoveredId.current = null;
      setPreviewVisible(false);
    }
  }, [selectedDish]);
  useEffect(() => {
    const t = window.setTimeout(resolveHover, 320);
    return () => window.clearTimeout(t);
  }, [activeCategory, searchTerm, vegOnly, resolveHover]);

  // Smooth follow loop (runs only while the preview is visible)
  useEffect(() => {
    if (!previewVisible) {
      pos.current.snap = true;
      return;
    }
    let raf = 0;
    const tick = () => {
      const el = previewRef.current;
      if (el) {
        const { x, y } = cursor.current;
        const w = 240;
        const h = 230;
        const tx = x + 28 + w > window.innerWidth ? x - w - 20 : x + 28;
        const ty = Math.max(16, Math.min(y - h / 2, window.innerHeight - h - 16));
        const p = pos.current;
        if (p.snap) {
          p.x = tx;
          p.y = ty;
          p.snap = false;
        } else {
          p.x += (tx - p.x) * 0.22;
          p.y += (ty - p.y) * 0.22;
        }
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [previewVisible]);

  const tabs = useMemo(
    () => [
      ...MENU_CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
      { id: 'seasonal', label: 'Seasonal Tasting' },
    ],
    [],
  );

  if (dishLookup.current.size === 0) {
    [...MENU_ITEMS, ...SEASONAL_ITEMS].forEach((d) => dishLookup.current.set(d.id, d));
  }

  const filteredDishes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    let list = q
      ? [...MENU_ITEMS, ...SEASONAL_ITEMS].filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            (item.description && item.description.toLowerCase().includes(q)),
        )
      : activeCategory === 'seasonal'
        ? SEASONAL_ITEMS
        : MENU_ITEMS.filter((item) => item.category === activeCategory);

    if (vegOnly) {
      list = list.filter((item) => item.dietary === 'veg');
    }
    return list;
  }, [activeCategory, searchTerm, vegOnly]);

  useEffect(() => {
    if (!selectedDish) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDish(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedDish]);

  return (
    <section
      id="menu"
      className="bg-ivory px-6 py-24 text-obsidian lg:px-12 lg:py-32"
    >
      <div className="mx-auto max-w-[1160px]">
        <Reveal>
          <p className="eyebrow !text-burgundy">Culinary Index</p>
          <div className="mt-4 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h2 className="font-serif text-5xl leading-[0.95] lg:text-7xl">
              Eat, <em className="text-burgundy">explore.</em>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-obsidian/70">
              From smoked shorbas and molecular chaat to tandoor kulchas and slow-braised mains. Select any dish to inspect plating notes.
            </p>
          </div>
        </Reveal>

        <div className="mt-10 flex flex-col gap-4 border-b border-obsidian/15 pb-6 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search dishes</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-burgundy"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search dishes by name or ingredient..."
              className="w-full bg-transparent py-2.5 pl-7 pr-4 text-base text-obsidian outline-none placeholder:text-obsidian/45"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium tracking-wider text-obsidian/80 whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
              className="h-4 w-4 accent-burgundy"
            />
            <span>Vegetarian only</span>
          </label>
        </div>

        <div
          role="tablist"
          aria-label="Menu categories"
          className="sticky top-[68px] z-20 -mx-6 mt-4 flex gap-2 overflow-x-auto bg-ivory/96 px-6 py-3 lg:mx-0 lg:px-0"
        >
          {tabs.map((tab) => {
            const isSelected = !searchTerm && activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSearchTerm('');
                  setActiveCategory(tab.id);
                }}
                className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-medium tracking-wider transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'border-burgundy bg-burgundy text-ivory'
                    : 'border-obsidian/20 text-obsidian/80 hover:border-burgundy hover:text-burgundy'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.ul
            key={searchTerm ? 'search' : `${activeCategory}-${vegOnly}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="mt-4 divide-y divide-obsidian/12"
          >
            {filteredDishes.length === 0 && (
              <li className="py-12 text-center text-sm text-obsidian/60">
                No dishes match your current filter.
              </li>
            )}
            {filteredDishes.map((dish) => (
              <li key={dish.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  data-dish-id={dish.id}
                  onClick={() => setSelectedDish(dish)}
                  className="group flex w-full items-center gap-4 rounded-xl py-4 text-left transition-all hover:bg-gold/10 hover:px-3"
                >
                  <DietaryMark dietary={dish.dietary} />
                  <DishPhoto
                    name={dish.name}
                    category={dish.category}
                    className="h-12 w-12 shrink-0 rounded-lg border border-obsidian/10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="font-serif text-xl font-medium leading-tight text-obsidian transition-colors group-hover:text-burgundy sm:text-2xl">
                        {dish.name}
                      </span>
                      {(dish.featured || dish.popular) && (
                        <span className="text-xs font-medium text-burgundy/80">
                          · {dish.featured ? 'Signature' : 'Guest Favourite'}
                        </span>
                      )}
                    </div>
                    {dish.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-obsidian/65">
                        {dish.description}
                      </p>
                    )}
                  </div>
                  <span className="ml-auto shrink-0 font-mono text-sm font-medium text-obsidian tabular-nums">
                    {formatINR(dish.price)}
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        </AnimatePresence>

        <p className="mt-10 max-w-2xl text-xs leading-relaxed text-obsidian/60">
          Dishes may contain or come into contact with gluten, dairy, nuts, soy, egg, or shellfish. Please inform your server of any dietary requirements when booking. Prices are in INR excluding taxes.
        </p>
      </div>

      {/* Desktop hover preview: portaled to <body> so no ancestor transform/containment can break position:fixed */}
      {previewDish &&
        createPortal(
          <div
            ref={previewRef}
            aria-hidden="true"
            style={{ transform: "translate3d(-9999px, 0, 0)" }}
            className="pointer-events-none fixed left-0 top-0 z-[70] hidden will-change-transform lg:block"
          >
            <div
              className={`w-[240px] overflow-hidden rounded-3xl border border-gold/40 bg-obsidian text-ivory shadow-[0_24px_60px_-16px_rgba(0,0,0,0.7)] transition-[opacity,transform] duration-200 ease-out ${
                previewVisible ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-2 scale-95 opacity-0'
              }`}
            >
              <DishPhoto
                name={previewDish.name}
                category={previewDish.category}
                className="aspect-[4/3] w-full"
              />
              <div className="p-3.5">
                <p className="font-serif text-lg leading-tight text-ivory">{previewDish.name}</p>
                <div className="mt-1.5 flex items-center justify-between text-xs text-gold">
                  <span className="font-mono tabular-nums">{formatINR(previewDish.price)}</span>
                  <span className="text-stone">Click for notes</span>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Dish Detail Modal */}
      <AnimatePresence>
        {selectedDish && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={selectedDish.name}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedDish(null)}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-obsidian/85 p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gold/30 bg-ivory text-obsidian shadow-2xl"
            >
              <button
                type="button"
                aria-label="Close dish details"
                onClick={() => setSelectedDish(null)}
                className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-obsidian/80 text-ivory transition-colors hover:bg-burgundy"
              >
                <X size={18} />
              </button>
              <div className="grid sm:grid-cols-2">
                <DishPhoto
                  name={selectedDish.name}
                  category={selectedDish.category}
                  className="aspect-[4/3] h-full w-full sm:aspect-auto"
                />
                <div className="flex flex-col justify-between p-6 sm:p-8">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-burgundy">
                      <DietaryMark dietary={selectedDish.dietary} />
                      <span>
                        {selectedDish.dietary === 'veg'
                          ? 'Vegetarian'
                          : selectedDish.dietary === 'non-veg'
                            ? 'Non-Vegetarian'
                            : 'Chef Selection'}
                      </span>
                    </div>
                    <h3 className="mt-3 font-serif text-3xl leading-tight text-obsidian">
                      {selectedDish.name}
                    </h3>
                    <p className="mt-2 font-mono text-lg font-medium text-burgundy tabular-nums">
                      {formatINR(selectedDish.price)}
                    </p>
                    <p className="mt-4 text-sm leading-relaxed text-obsidian/75">
                      {selectedDish.description ||
                        'Prepared to order in our Connaught Place kitchen with seasonal Indian produce and modern technique.'}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-obsidian/15">
                    <a
                      href="#reservations"
                      onClick={() => setSelectedDish(null)}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-burgundy px-6 py-3 text-xs font-semibold tracking-[0.16em] text-ivory transition-colors hover:bg-obsidian"
                    >
                      Reserve a Table
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
