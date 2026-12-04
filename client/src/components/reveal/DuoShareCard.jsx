import { useRef, useState } from 'react';
import { toPng } from 'html-to-image';

/**
 * Renders a compact summary card for the duo and exports it as a PNG via html-to-image.
 * Uses pure text/vector styling (no external <img>) so canvas export never hits CORS issues.
 */
export default function DuoShareCard({ reveal }) {
  const cardRef = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const { memberA, memberB, metrics, aiStory } = reveal;
  const tier1 = metrics?.tier1 || {};
  const sharedArtists = (tier1.sharedArtists || []).slice(0, 4).map((a) => a.name);
  const sharedGenres = (tier1.sharedGenres || []).slice(0, 4);
  const anthem = tier1.commonAnthem || aiStory?.vibeSong || null;

  async function handleDownload() {
    if (!cardRef.current) return;
    setDownloading(true);
    setError('');

    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#09090b',
      });

      const link = document.createElement('a');
      link.download = `tasteparty-${reveal.revealId}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setError('Could not generate card image. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div
        ref={cardRef}
        className="mx-auto w-full max-w-sm rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-zinc-900 via-zinc-950 to-emerald-950/40 p-5 text-left shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            TasteParty Duo
          </span>
          <span className="text-2xl font-black text-emerald-400">
            {tier1.matchScore ?? 0}%
          </span>
        </div>

        <div className="mt-3 space-y-1">
          <p className="text-xs font-medium text-zinc-400">
            {memberA.displayName} × {memberB.displayName}
          </p>
          <h3 className="text-lg font-bold leading-snug text-white">
            {aiStory?.title || 'Music Match Reveal'}
          </h3>
          {aiStory?.oneLineSummary && (
            <p className="text-xs leading-relaxed text-zinc-300">{aiStory.oneLineSummary}</p>
          )}
        </div>

        {anthem && (
          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              {tier1.commonAnthem ? 'Common Anthem' : 'Vibe Song'}
            </p>
            <p className="truncate text-xs font-semibold text-white">{anthem.name}</p>
            <p className="truncate text-[11px] text-zinc-400">
              {Array.isArray(anthem.artistNames)
                ? anthem.artistNames.join(', ')
                : anthem.artistName || ''}
            </p>
          </div>
        )}

        {(sharedArtists.length > 0 || sharedGenres.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {sharedArtists.map((name) => (
              <span
                key={name}
                className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-200"
              >
                {name}
              </span>
            ))}
            {sharedGenres.map((genre) => (
              <span
                key={genre}
                className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300"
              >
                {genre}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-zinc-800/80 pt-2.5 text-[10px] text-zinc-500">
          <span>
            Era: {tier1.listeningEra?.avgYearA || '—'} / {tier1.listeningEra?.avgYearB || '—'}
          </span>
          <span>tasteparty</span>
        </div>
      </div>

      {error && <p className="text-center text-xs text-red-400">{error}</p>}

      <button
        type="button"
        disabled={downloading}
        onClick={handleDownload}
        className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {downloading ? 'Rendering PNG...' : 'Download Duo Card'}
      </button>
    </div>
  );
}
