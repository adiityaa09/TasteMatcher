import { motion } from 'framer-motion';

/**
 * Top segmented progress bar for the story-style Reveal deck.
 */
export default function RevealProgressBar({ total, currentIndex, onSelectSlide }) {
  return (
    <div className="flex w-full gap-1.5" role="tablist" aria-label="Reveal slides">
      {Array.from({ length: total }).map((_, idx) => {
        const isDone = idx < currentIndex;
        const isActive = idx === currentIndex;

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectSlide(idx)}
            aria-label={`Go to slide ${idx + 1}`}
            aria-selected={isActive}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800 transition hover:bg-zinc-700"
          >
            <motion.div
              className="h-full rounded-full bg-emerald-400"
              initial={false}
              animate={{ width: isDone || isActive ? '100%' : '0%' }}
              transition={{ duration: isActive ? 0.35 : 0.2, ease: 'easeOut' }}
            />
          </button>
        );
      })}
    </div>
  );
}
