import { useState } from 'react';
import { joinRoomWithJsonApi } from '../api/rooms';
import { saveDeleteToken } from '../utils/deleteTokens';
import { saveRoomMember } from '../utils/roomTokens';
import {
  computeTier2Aggregates,
  getAvailableYears,
  parseStreamingFilesText,
} from '../utils/streamingHistoryParser';

/**
 * Allows joining a room using Spotify's downloadable streaming history JSON
 * (parsed entirely in the browser; no Spotify OAuth or allowlist needed).
 */
export default function JoinJsonCard({ roomCode, consentChecked, onJoined }) {
  const [displayName, setDisplayName] = useState('');
  const [entries, setEntries] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [fileNames, setFileNames] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleFilesChange(event) {
    const files = Array.from(event.target.files || []);
    setError('');
    setEntries([]);
    setYears([]);
    setSelectedYear('');

    if (files.length === 0) {
      setFileNames([]);
      return;
    }

    try {
      const texts = await Promise.all(files.map((file) => file.text()));
      const parsed = parseStreamingFilesText(texts);
      if (parsed.length === 0) {
        setError('No music plays found in those JSON files (podcasts are ignored).');
        setFileNames([]);
        return;
      }

      const foundYears = getAvailableYears(parsed);
      setEntries(parsed);
      setYears(foundYears);
      setSelectedYear(String(foundYears[0]));
      setFileNames(files.map((f) => f.name));
    } catch (err) {
      setError(err.message || 'Could not parse the selected JSON files.');
      setFileNames([]);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!consentChecked) {
      setError('Please check the consent box above first.');
      return;
    }

    const cleanName = displayName.trim();
    if (!cleanName) {
      setError('Please enter your display name.');
      return;
    }
    if (entries.length === 0 || !selectedYear) {
      setError('Please select your Spotify streaming history JSON file(s).');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const tier2Stats = computeTier2Aggregates(entries, Number(selectedYear));
      const data = await joinRoomWithJsonApi(roomCode, {
        displayName: cleanName,
        consentAccepted: true,
        topArtists: tier2Stats.topArtistsByMinutes.map((a) => ({ name: a.name })),
        topTracks: tier2Stats.topTracksByPlays.map((t) => ({
          name: t.name,
          artistName: t.artistName,
        })),
        tier2Stats,
      });

      saveRoomMember(roomCode, {
        memberId: data.memberId,
        memberToken: data.memberToken,
      });
      if (data.deleteToken && data.shareId) {
        saveDeleteToken(data.shareId, data.deleteToken);
      }

      await onJoined();
    } catch (err) {
      setError(err.message || 'Could not join room with JSON.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold text-zinc-200">
          Join with Spotify Export JSON (No Spotify Login Needed)
        </p>
        <p className="text-[11px] text-zinc-400">
          Supports <code>StreamingHistory_music_*.json</code> or{' '}
          <code>Streaming_History_Audio_*.json</code>. Raw files stay in your browser.
        </p>
      </div>

      <input
        type="text"
        maxLength={50}
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Your display name"
        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
      />

      <label className="block cursor-pointer rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 px-3 py-2.5 text-center text-xs text-zinc-300 hover:border-emerald-500/60">
        {fileNames.length > 0
          ? `${fileNames.length} file(s) loaded (${entries.length.toLocaleString()} plays)`
          : 'Choose Spotify history .json file(s)'}
        <input
          type="file"
          accept=".json,application/json"
          multiple
          onChange={handleFilesChange}
          className="hidden"
        />
      </label>

      {years.length > 0 && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-zinc-400">Year to use:</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white focus:border-emerald-500 focus:outline-none"
          >
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={!consentChecked || submitting || entries.length === 0}
        className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting ? 'Matching Catalog & Joining...' : 'Join Room with JSON'}
      </button>
    </form>
  );
}
