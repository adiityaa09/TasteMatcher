/**
 * Normalize a single Spotify streaming history record (supports both
 * Extended Streaming History and classic Account Data formats).
 */
function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const timestamp = raw.ts || raw.endTime;
  const trackName = raw.master_metadata_track_name ?? raw.trackName;
  const artistName = raw.master_metadata_album_artist_name ?? raw.artistName;
  const msPlayed = Number(raw.ms_played ?? raw.msPlayed ?? 0);

  if (!timestamp || !trackName || !artistName || !Number.isFinite(msPlayed) || msPlayed <= 0) {
    return null;
  }

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;

  const skipped =
    raw.skipped === true || raw.reason_end === 'fwdbtn' || raw.reason_end === 'endplay';

  return {
    date,
    year: date.getFullYear(),
    hour: date.getHours(),
    dayKey: date.toISOString().slice(0, 10),
    trackName: String(trackName).trim(),
    artistName: String(artistName).trim(),
    msPlayed,
    skipped,
  };
}

export function parseStreamingFilesText(fileTexts) {
  const entries = [];

  for (const text of fileTexts) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new Error('Expected each Spotify history JSON file to contain an array.');
    }

    for (const raw of parsed) {
      const normalized = normalizeEntry(raw);
      if (normalized) entries.push(normalized);
    }
  }

  return entries;
}

export function getAvailableYears(entries) {
  const years = new Set();
  for (const entry of entries) {
    years.add(entry.year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

function computeLongestStreak(daySet) {
  if (daySet.size === 0) return 0;

  const sortedMs = Array.from(daySet)
    .map((day) => Date.parse(`${day}T00:00:00Z`))
    .sort((a, b) => a - b);

  let longest = 1;
  let current = 1;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  for (let i = 1; i < sortedMs.length; i += 1) {
    if (sortedMs[i] - sortedMs[i - 1] === ONE_DAY_MS) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }

  return longest;
}

/**
 * Compute Tier 2 aggregates entirely in the browser for the chosen year.
 */
export function computeTier2Aggregates(entries, chosenYear) {
  const firstYearByArtist = new Map();
  for (const entry of entries) {
    const prev = firstYearByArtist.get(entry.artistName);
    if (prev === undefined || entry.year < prev) {
      firstYearByArtist.set(entry.artistName, entry.year);
    }
  }

  let totalMs = 0;
  let totalPlays = 0;
  let skippedPlays = 0;

  const artistMs = new Map();
  const trackCounts = new Map();
  const playsByHour = new Array(24).fill(0);
  const yearArtists = new Set();
  const activeDays = new Set();

  for (const entry of entries) {
    if (entry.year !== chosenYear) continue;

    totalMs += entry.msPlayed;
    totalPlays += 1;
    if (entry.skipped) skippedPlays += 1;

    playsByHour[entry.hour] += 1;
    yearArtists.add(entry.artistName);
    activeDays.add(entry.dayKey);

    artistMs.set(entry.artistName, (artistMs.get(entry.artistName) || 0) + entry.msPlayed);

    const trackKey = `${entry.trackName}|||${entry.artistName}`;
    const existingTrack = trackCounts.get(trackKey) || {
      name: entry.trackName,
      artistName: entry.artistName,
      plays: 0,
    };
    existingTrack.plays += 1;
    trackCounts.set(trackKey, existingTrack);
  }

  let newArtistsCount = 0;
  for (const artist of yearArtists) {
    if (firstYearByArtist.get(artist) === chosenYear) {
      newArtistsCount += 1;
    }
  }

  const topArtistsByMinutes = Array.from(artistMs.entries())
    .map(([name, ms]) => ({ name, minutes: Math.round(ms / 60000) }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 10);

  const topTracksByPlays = Array.from(trackCounts.values())
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 10);

  return {
    year: chosenYear,
    totalMinutes: Math.round(totalMs / 60000),
    topArtistsByMinutes,
    topTracksByPlays,
    playsByHour,
    skipRate: totalPlays > 0 ? Math.round((skippedPlays / totalPlays) * 1000) / 10 : 0,
    uniqueArtistsCount: yearArtists.size,
    newArtistsCount,
    longestStreakDays: computeLongestStreak(activeDays),
  };
}
