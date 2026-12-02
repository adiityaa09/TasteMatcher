import { useState } from 'react';
import { API_URL } from '../api/config';

export default function HomePage() {
  const [isRedirecting, setIsRedirecting] = useState(false);

  function handleConnectSpotify() {
    setIsRedirecting(true);
    window.location.href = `${API_URL}/auth/login`;
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-8 text-center">
        <div className="space-y-3">
          <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium tracking-wide text-emerald-400">
            SPOTIFY TASTE CARD
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            TasteMatch
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
            Turn your top Spotify artists, tracks, and genres into a shareable
            Wrapped card and compare your music taste with friends.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 shadow-xl">
          <button
            type="button"
            onClick={handleConnectSpotify}
            disabled={isRedirecting}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-500 px-5 py-3.5 text-base font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isRedirecting ? 'Connecting to Spotify...' : 'Connect Spotify'}
          </button>

          <p className="mt-4 text-xs text-zinc-500">
            Read-only access to your top artists and tracks. We never store your
            email or Spotify tokens.
          </p>
        </div>
      </div>
    </main>
  );
}
