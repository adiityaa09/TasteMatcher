import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import ErrorBanner from '../ErrorBanner';
import RevealProgressBar from './RevealProgressBar';
import { buildRevealSlides } from './RevealSlides';

const slideVariants = {
  enter: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? 32 : -32,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction >= 0 ? -32 : 32,
  }),
};

/**
 * Full-screen mobile-first story deck with progress bar, tap-to-advance, and animations.
 */
export default function RevealStoryDeck({
  reveal,
  roomCode,
  isPublicView = false,
  storyLoading = false,
  storyError = '',
  shareSaving = false,
  onDismissStoryError,
  onRegenerateStory,
  onToggleShare,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const slides = buildRevealSlides(reveal, {
    storyLoading,
    isPublicView,
    shareSaving,
    onRegenerateStory,
    onToggleShare,
  });

  const safeIndex = Math.min(currentIndex, slides.length - 1);
  const activeSlide = slides[safeIndex];

  const goNext = useCallback(() => {
    setDirection(1);
    setCurrentIndex((prev) => Math.min(prev + 1, slides.length - 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  const selectSlide = useCallback(
    (nextIndex) => {
      setDirection(nextIndex >= safeIndex ? 1 : -1);
      setCurrentIndex(nextIndex);
    },
    [safeIndex]
  );

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'ArrowRight') {
        goNext();
      } else if (event.key === 'ArrowLeft') {
        goPrev();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev]);

  function handleDeckTap(event) {
    if (event.target.closest('a, button')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    if (clickX < rect.width * 0.3) {
      goPrev();
    } else {
      goNext();
    }
  }

  return (
    <main className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.14),transparent_55%)]" />

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-6 pt-4">
        <header className="space-y-3">
          <RevealProgressBar
            total={slides.length}
            currentIndex={safeIndex}
            onSelectSlide={selectSlide}
          />

          <div className="flex items-center justify-between text-xs">
            <Link
              to={isPublicView ? '/' : `/room/${roomCode}`}
              className="rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-zinc-300 hover:bg-zinc-800"
            >
              {isPublicView ? '← TasteParty' : '← Room'}
            </Link>
            <span className="truncate px-2 font-medium text-zinc-400">
              {reveal.memberA.displayName} × {reveal.memberB.displayName}
            </span>
            <span className="text-zinc-500">
              {safeIndex + 1} / {slides.length}
            </span>
          </div>
        </header>

        {storyError && (
          <div className="mt-3">
            <ErrorBanner message={storyError} onDismiss={onDismissStoryError} />
          </div>
        )}

        <div
          onClick={handleDeckTap}
          className="flex flex-1 cursor-pointer select-none flex-col justify-center py-6"
        >
          <AnimatePresence mode="wait" custom={direction}>
            <motion.section
              key={activeSlide.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="w-full"
            >
              {activeSlide.render()}
            </motion.section>
          </AnimatePresence>
        </div>

        <footer className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={goPrev}
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900/80 py-2.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-35"
          >
            Previous
          </button>

          {safeIndex < slides.length - 1 ? (
            <button
              type="button"
              onClick={goNext}
              className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Next Slide
            </button>
          ) : (
            <Link
              to={isPublicView ? '/' : `/room/${roomCode}`}
              className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-center text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              {isPublicView ? 'Create Your Room' : 'Back to Room'}
            </Link>
          )}
        </footer>
      </div>
    </main>
  );
}
