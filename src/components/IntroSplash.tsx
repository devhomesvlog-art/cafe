import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import farziMedallion from '../assets/images/farzi_medallion.png';
import { finishIntro, isIntroDone } from '../lib/intro';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const TITLE = 'FARZI CAFÉ'.split('');
const SHOW_MS = 2700;

export function IntroSplash() {
  const [show, setShow] = useState(() => !isIntroDone());

  useEffect(() => {
    if (!show) return;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => {
      document.body.style.overflow = '';
      finishIntro();
      setShow(false);
    }, SHOW_MS);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = '';
    };
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          aria-hidden="true"
          initial={{ clipPath: 'ellipse(150% 150% at 50% 0%)' }}
          animate={{ clipPath: 'ellipse(150% 150% at 50% 0%)' }}
          exit={{ clipPath: 'ellipse(120% 0% at 50% 0%)' }}
          transition={{ duration: 1, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-obsidian bg-[radial-gradient(ellipse_at_50%_45%,rgba(182,154,104,0.16),transparent_60%)]"
        >
          {/* Medallion with a ring that draws itself */}
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg viewBox="0 0 144 144" className="absolute inset-0 h-full w-full -rotate-90">
              <motion.circle
                cx="72"
                cy="72"
                r="69"
                fill="none"
                stroke="#B69A68"
                strokeWidth="1.5"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.4, delay: 0.15, ease: EASE }}
              />
            </svg>
            <motion.img
              src={farziMedallion}
              alt=""
              width={104}
              height={104}
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.35, ease: EASE }}
              className="h-[104px] w-[104px] object-contain"
            />
          </div>

          {/* Letters rise into place one by one */}
          <h1 className="mt-8 flex overflow-hidden font-serif text-4xl font-medium tracking-[0.26em] text-ivory sm:text-5xl">
            {TITLE.map((ch, i) => (
              <motion.span
                key={i}
                initial={{ y: '110%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 0.7, delay: 0.9 + i * 0.05, ease: EASE }}
                className={`inline-block ${ch === ' ' ? 'w-[0.5em]' : ''}`}
              >
                {ch === ' ' ? '\u00A0' : ch}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, letterSpacing: '0.6em' }}
            animate={{ opacity: 1, letterSpacing: '0.34em' }}
            transition={{ duration: 1, delay: 1.5, ease: EASE }}
            className="mt-4 text-[10px] uppercase text-gold sm:text-xs"
          >
            Modern Indian Bistro
          </motion.p>

          <motion.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: SHOW_MS / 1000 - 0.4, delay: 0.2, ease: 'easeInOut' }}
            className="absolute bottom-14 h-px w-40 origin-left bg-gradient-to-r from-gold/20 via-gold to-gold-light"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
