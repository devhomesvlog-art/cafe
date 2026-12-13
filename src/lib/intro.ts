// Tiny shared flag so the page can wait for the opening animation.
let done =
  typeof window === 'undefined' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const listeners = new Set<() => void>();

export const isIntroDone = () => done;

export function finishIntro() {
  if (done) return;
  done = true;
  listeners.forEach((l) => l());
  listeners.clear();
}

export function onIntroDone(cb: () => void) {
  if (done) {
    cb();
    return () => undefined;
  }
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
