import { env, assertSpotifyEnv } from '../config/env.js';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';
const TIME_RANGES = ['short_term', 'medium_term', 'long_term'];

/**
 * Build the Spotify Authorization Code flow URL with scope `user-top-read` only.
 */
export function buildSpotifyAuthUrl(state) {
  assertSpotifyEnv();

  const params = new URLSearchParams({
    client_id: env.spotifyClientId,
    response_type: 'code',
    redirect_uri: env.spotifyRedirectUri,
    scope: 'user-top-read',
    state,
    show_dialog: 'true',
  });

  return `${SPOTIFY_AUTH_URL}?${params.toString()}`;
}

/**
 * Exchange an authorization `code` for a short-lived access token.
 * We keep the client secret strictly on the backend and never store the token.
 */
export async function exchangeCodeForToken(code) {
  assertSpotifyEnv();

  const basicAuth = Buffer.from(
    `${env.spotifyClientId}:${env.spotifyClientSecret}`
  ).toString('base64');

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: env.spotifyRedirectUri,
  });

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify token exchange failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.access_token;
}

/**
 * Fetch only the user's display name from Spotify `/v1/me` (never email or tokens).
 */
export async function fetchSpotifyDisplayName(accessToken) {
  const response = await fetch(`${SPOTIFY_API_BASE}/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify profile fetch failed (${response.status}): ${errorText}`);
  }

  const profile = await response.json();
  return profile.display_name || profile.id || 'Spotify Listener';
}

async function fetchTopItems(accessToken, type, timeRange) {
  const url = `${SPOTIFY_API_BASE}/me/top/${type}?limit=10&time_range=${timeRange}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify top ${type} (${timeRange}) failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.items || [];
}

/**
 * Count genres across unique artists so one artist appearing in multiple
 * time ranges does not get double-counted.
 */
export function buildGenreCounts(topArtists) {
  const seenArtists = new Set();
  const counts = new Map();

  for (const artist of topArtists) {
    const artistId = artist.id || artist.spotifyId;
    if (seenArtists.has(artistId)) continue;
    seenArtists.add(artistId);

    for (const genre of artist.genres || []) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Fetch display name, top 10 artists, and top 10 tracks across all 3 time ranges
 * in one shot, then derive genre counts.
 */
export async function fetchUserTasteSnapshot(accessToken) {
  const [displayName, ...topResults] = await Promise.all([
    fetchSpotifyDisplayName(accessToken),
    ...TIME_RANGES.map((range) => fetchTopItems(accessToken, 'artists', range)),
    ...TIME_RANGES.map((range) => fetchTopItems(accessToken, 'tracks', range)),
  ]);

  const artistLists = topResults.slice(0, TIME_RANGES.length);
  const trackLists = topResults.slice(TIME_RANGES.length);

  const topArtists = [];
  artistLists.forEach((items, rangeIdx) => {
    const timeRange = TIME_RANGES[rangeIdx];
    items.forEach((artist, idx) => {
      topArtists.push({
        id: artist.id,
        name: artist.name,
        image: artist.images?.[0]?.url || '',
        genres: artist.genres || [],
        popularity: typeof artist.popularity === 'number' ? artist.popularity : 0,
        timeRange,
        rank: idx + 1,
      });
    });
  });

  const topTracks = [];
  trackLists.forEach((items, rangeIdx) => {
    const timeRange = TIME_RANGES[rangeIdx];
    items.forEach((track, idx) => {
      topTracks.push({
        id: track.id,
        name: track.name,
        artistNames: (track.artists || []).map((a) => a.name),
        albumImage: track.album?.images?.[0]?.url || '',
        releaseDate: track.album?.release_date || '',
        timeRange,
        rank: idx + 1,
      });
    });
  });

  const genres = buildGenreCounts(topArtists);

  return { displayName, topArtists, topTracks, genres };
}
