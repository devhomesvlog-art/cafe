import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { resolveDishPhoto } from '../data/farziData';

export function DishPhoto({
  name,
  category,
  src,
  alt,
  className = '',
  eager = false,
}: {
  name: string;
  category?: string;
  src?: string;
  alt?: string;
  className?: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = src || resolveDishPhoto(name, category);

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-burgundy-deep via-charcoal to-obsidian p-4 text-center ${className}`}
      >
        <UtensilsCrossed className="h-6 w-6 text-gold/70" aria-hidden="true" />
        <span className="mt-2 font-serif text-sm text-ivory/80">{name}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt || name}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
