import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchSnapshot } from '../api/snapshots';
import ErrorBanner from '../components/ErrorBanner';

const TIME_RANGES = [
  { id: 'short_term', label: 'Last 4 Weeks' },
  { id: 'medium_term', label: 'Last 6 Months' },
  { id: 'long_term', label: 'All Time' },
];

export default function SharePage() {
  const { shareId } = useParams();
  const [snapshot, setSnapshot] = useState(null);
  const [timeRange, setTimeRange] = useState('medium_term');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchSnapshot(shareId)
      .then((data) => {
        if (!cancelled) setSnapshot(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shareId]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center px-5">
        <p className="text-sm text-zinc-400">Loading snapshot...</p>
      </main>
    );
  }

  if (error || !snapshot) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-5">
          <ErrorBanner message={error || 'Snapshot not found.'} />
          <Link
            to="/"
            className="block w-full rounded-xl border border-zinc-700 px-4 py-3 text-center text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const artists = snapshot.topArtists.filter((a) => a.timeRange === timeRange);
  const tracks = snapshot.topTracks.filter((t) => t.timeRange === timeRange);

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            Snapshot #{snapshot.shareId}
          </p>
          <h1 className="text-2xl font-bold text-white">
            {snapshot.displayName}&apos;s TasteMatch
          </h1>
        </div>
        <Link
          to="/"
          className="rounded-xl border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
        >
          New Snapshot
        </Link>
      </header>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-zinc-200">Top Genres</h2>
        {snapshot.genres.length === 0 ? (
          <p className="text-xs text-zinc-500">No genre tags found from Spotify.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {snapshot.genres.slice(0, 10).map((g) => (
              <span
                key={g.name}
                className="rounded-full border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs text-zinc-200"
              >
                {g.name} ({g.count})
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="flex gap-2">
        {TIME_RANGES.map((range) => (
          <button
            key={range.id}
            type="button"
            onClick={() => setTimeRange(range.id)}
            className={`flex-1 rounded-xl px-3 py-2 text-xs font-medium transition ${
              timeRange === range.id
                ? 'bg-emerald-500 text-zinc-950'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {range.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200">Top 10 Artists</h2>
          <ol className="space-y-2">
            {artists.map((artist) => (
              <li key={`${artist.timeRange}-${artist.id || artist.spotifyId}`} className="flex items-center gap-3 text-sm">
                <span className="w-5 text-xs text-zinc-500">{artist.rank}.</span>
                {artist.image ? (
                  <img
                    src={artist.image}
                    alt={artist.name}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <div className="h-9 w-9 rounded-full bg-zinc-800" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-zinc-100">{artist.name}</p>
                  {typeof artist.popularity === 'number' && (
                    <p className="text-[11px] text-zinc-500">Popularity: {artist.popularity}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200">Top 10 Tracks</h2>
          <ol className="space-y-2">
            {tracks.map((track) => (
              <li key={`${track.timeRange}-${track.id || track.spotifyId}`} className="flex items-center gap-3 text-sm">
                <span className="w-5 text-xs text-zinc-500">{track.rank}.</span>
                {track.albumImage ? (
                  <img
                    src={track.albumImage}
                    alt={track.name}
                    className="h-9 w-9 rounded object-cover"
                  />
                ) : (
                  <div className="h-9 w-9 rounded bg-zinc-800" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-zinc-100">{track.name}</p>
                  <p className="truncate text-xs text-zinc-400">
                    {Array.isArray(track.artistNames) ? track.artistNames.join(', ') : track.artistName}
                    {track.releaseDate ? ` · ${track.releaseDate.slice(0, 4)}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
