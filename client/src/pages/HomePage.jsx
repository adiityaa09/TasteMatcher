import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createRoom } from '../api/rooms';
import { API_URL } from '../api/config';
import ErrorBanner from '../components/ErrorBanner';
import { saveHostToken } from '../utils/roomTokens';

export default function HomePage() {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function handleCreateRoom(e) {
    e.preventDefault();
    const trimmed = roomName.trim();
    if (!trimmed) {
      setError('Enter a room name first.');
      return;
    }

    setError('');
    setCreating(true);
    try {
      const data = await createRoom(trimmed);
      saveHostToken(data.code, data.hostToken);
      navigate(`/room/${data.code}`);
    } catch (err) {
      setError(err.message);
      setCreating(false);
    }
  }

  function handleJoinRoom(e) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(cleaned)) {
      setError('Join code must be 6 letters/numbers.');
      return;
    }
    setError('');
    navigate(`/room/${cleaned}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-3 text-center">
          <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium tracking-wide text-emerald-400">
            TASTEPARTY · STORY REVEALS
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            TasteParty
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Join a room with friends, keep everything secret until you hit{' '}
            <span className="text-zinc-200 font-medium">Reveal</span>, and get a
            cinematic story of why your music tastes click or clash.
          </p>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        <form
          onSubmit={handleCreateRoom}
          className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 shadow-xl"
        >
          <h2 className="text-sm font-semibold text-zinc-200">Start a Room</h2>
          <input
            type="text"
            maxLength={60}
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="e.g. Late Night Hostel Crew"
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating}
            className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {creating ? 'Creating Room...' : 'Create Room'}
          </button>
        </form>

        <form
          onSubmit={handleJoinRoom}
          className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 shadow-xl"
        >
          <h2 className="text-sm font-semibold text-zinc-200">Have a Join Code?</h2>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm uppercase tracking-widest text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700"
            >
              Join
            </button>
          </div>
        </form>

        <div className="text-center">
          <a
            href={`${API_URL}/auth/login`}
            className="text-xs text-zinc-400 underline underline-offset-4 hover:text-zinc-200"
          >
            Or connect Spotify for a solo snapshot
          </a>
        </div>
      </div>
    </main>
  );
}
