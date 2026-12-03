import { useState } from 'react';
import { saveTier2StatsApi } from '../api/rooms';
import {
  computeTier2Aggregates,
  getAvailableYears,
  parseStreamingFilesText,
} from '../utils/streamingHistoryParser';
import ErrorBanner from './ErrorBanner';

export default function Tier2UploadCard({ roomCode, memberId, currentYear, onSaved }) {
  const [entries, setEntries] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(null);
  const [preview, setPreview] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  async function handleFileChange(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    setError('');
    setSavedSuccess(false);
    setParsing(true);

    try {
      // Read and parse strictly inside the browser — raw files never leave the device
      const texts = await Promise.all(files.map((file) => file.text()));
      const parsedEntries = parseStreamingFilesText(texts);
      const foundYears = getAvailableYears(parsedEntries);

      if (foundYears.length === 0) {
        throw new Error('No valid track plays found in those JSON files.');
      }

      const defaultYear = foundYears[0];
      setEntries(parsedEntries);
      setYears(foundYears);
      setSelectedYear(defaultYear);
      setPreview(computeTier2Aggregates(parsedEntries, defaultYear));
    } catch (err) {
      setEntries([]);
      setYears([]);
      setSelectedYear(null);
      setPreview(null);
      setError(err.message || 'Could not parse those JSON files.');
    } finally {
      setParsing(false);
    }
  }

  function handleYearChange(yearValue) {
    const yr = Number(yearValue);
    setSelectedYear(yr);
    setSavedSuccess(false);
    setPreview(computeTier2Aggregates(entries, yr));
  }

  async function handleSaveAggregates() {
    if (!preview) return;
    setSaving(true);
    setError('');

    try {
      await saveTier2StatsApi(roomCode, memberId, preview);
      setSavedSuccess(true);
      if (onSaved) await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Optional: Upload Extended Streaming History
          </h2>
          {currentYear && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
              {currentYear} Saved
            </span>
          )}
        </div>
        <p className="text-xs text-zinc-400">
          Parsed 100% in your browser — raw history files never leave your device.
          Only summary totals are saved for Tier 2 slides.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <label className="block cursor-pointer rounded-xl border border-dashed border-zinc-700 bg-zinc-950/60 px-4 py-3 text-center text-xs text-zinc-300 hover:border-emerald-500/50">
        <input
          type="file"
          multiple
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />
        {parsing
          ? 'Parsing files locally...'
          : 'Choose Streaming_History_Audio_*.json file(s)'}
      </label>

      {preview && years.length > 0 && (
        <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-400">Select year to summarize:</span>
            <select
              value={selectedYear}
              onChange={(e) => handleYearChange(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              {years.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-zinc-900 p-2.5">
              <p className="text-zinc-500">Minutes</p>
              <p className="font-semibold text-white">{preview.totalMinutes.toLocaleString()}</p>
            </div>
            <div className="rounded-lg bg-zinc-900 p-2.5">
              <p className="text-zinc-500">Unique Artists</p>
              <p className="font-semibold text-white">{preview.uniqueArtistsCount}</p>
            </div>
            <div className="rounded-lg bg-zinc-900 p-2.5">
              <p className="text-zinc-500">Skip Rate</p>
              <p className="font-semibold text-white">{preview.skipRate}%</p>
            </div>
            <div className="rounded-lg bg-zinc-900 p-2.5">
              <p className="text-zinc-500">Best Streak</p>
              <p className="font-semibold text-white">{preview.longestStreakDays} days</p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAggregates}
            className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {saving ? 'Saving Summary...' : `Save ${selectedYear} Summary`}
          </button>

          {savedSuccess && (
            <p className="text-center text-xs text-emerald-400">
              Summary saved! Tier 2 slides will appear when you and a friend both upload.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
