import { env } from '../config/env.js';
import {
  buildRevealUserPrompt,
  REVEAL_SYSTEM_INSTRUCTION,
  sanitizeUntrusted,
} from '../prompts/revealPrompts.js';
import { verifySpotifyTrack } from './spotify.js';

const GEMINI_MODELS = [
  'gemini-flash-latest',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
];

async function callGeminiWithFallback(payload) {
  let lastError = null;
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      env.llmApiKey
    )}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });

    if (response.ok) {
      return response.json();
    }

    const errText = await response.text();
    lastError = new Error(`Gemini (${model}) failed (${response.status}): ${errText}`);
  }
  throw lastError || new Error('All Gemini models failed.');
}

function validateAiStorySchema(raw) {
  if (!raw || typeof raw !== 'object') return false;

  const textFields = ['title', 'whyYouMatch', 'friendlyClash', 'oneLineSummary'];
  for (const field of textFields) {
    if (typeof raw[field] !== 'string' || !raw[field].trim()) {
      return false;
    }
  }

  if (
    !raw.vibeSong ||
    typeof raw.vibeSong.name !== 'string' ||
    !raw.vibeSong.name.trim() ||
    typeof raw.vibeSong.artist !== 'string' ||
    !raw.vibeSong.artist.trim()
  ) {
    return false;
  }

  if (
    !raw.duetPlaylist ||
    typeof raw.duetPlaylist.name !== 'string' ||
    !raw.duetPlaylist.name.trim() ||
    !Array.isArray(raw.duetPlaylist.tracks)
  ) {
    return false;
  }

  return true;
}

function buildFallbackStory(reveal) {
  const nameA = sanitizeUntrusted(reveal.memberA?.displayName, 40) || 'Listener A';
  const nameB = sanitizeUntrusted(reveal.memberB?.displayName, 40) || 'Listener B';
  const tier1 = reveal.metrics?.tier1 || {};
  const score = Number(tier1.matchScore) || 0;
  const sharedArtists = (tier1.sharedArtists || []).map((a) => a.name);
  const sharedTracks = tier1.sharedTracks || [];
  const onlyA = tier1.biggestDisagreements?.onlyArtistsA?.[0];
  const onlyB = tier1.biggestDisagreements?.onlyArtistsB?.[0];

  const artistLine =
    sharedArtists.length > 0
      ? `You both share a love for ${sharedArtists.slice(0, 3).join(', ')}.`
      : 'You bring completely distinct artist rosters to the table.';

  const whyYouMatch = `${nameA} and ${nameB} landed at a ${score}% match score. ${artistLine} Even where your playlists branch apart, your listening eras and favorites create an interesting crossover.`;

  const friendlyClash =
    onlyA && onlyB
      ? `${nameA} leans into ${onlyA} while ${nameB} keeps ${onlyB} on repeat.`
      : 'You each bring your own signature artists to the queue.';

  const anthem = tier1.commonAnthem
    ? {
        id: tier1.commonAnthem.id,
        name: tier1.commonAnthem.name,
        artistNames: tier1.commonAnthem.artistNames || [],
        albumImage: tier1.commonAnthem.albumImage || '',
        spotifyUrl: `https://open.spotify.com/track/${tier1.commonAnthem.id}`,
        verified: true,
      }
    : null;

  const fallbackTracks = sharedTracks.slice(0, 5).map((t) => ({
    id: t.id,
    name: t.name,
    artistNames: t.artistNames || [],
    albumImage: t.albumImage || '',
    spotifyUrl: `https://open.spotify.com/track/${t.id}`,
    verified: true,
  }));

  return {
    title: score >= 65 ? 'Cosmic Queue Twins' : score >= 35 ? 'Curious Crossover' : 'Opposites on Shuffle',
    whyYouMatch,
    vibeSong: anthem,
    friendlyClash,
    oneLineSummary: `${nameA} & ${nameB} scored a ${score}% match on TasteParty.`,
    duetPlaylist: {
      name: `${nameA} × ${nameB} Mix`,
      tracks: fallbackTracks,
    },
    isFallback: true,
  };
}

/**
 * Generate the AI Reveal story using Gemini, verify every suggested song on Spotify,
 * and fall back safely if the LLM call or JSON validation fails.
 */
export async function generateRevealStory(reveal) {
  if (!env.llmApiKey) {
    return buildFallbackStory(reveal);
  }

  try {
    const data = await callGeminiWithFallback({
      systemInstruction: {
        parts: [{ text: REVEAL_SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: buildRevealUserPrompt(reveal) }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.8,
      },
    });

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);

    if (!validateAiStorySchema(parsed)) {
      throw new Error('Gemini output failed schema validation.');
    }

    // Verify vibeSong + all 5 duetPlaylist tracks via Spotify Search (drop if not found)
    const candidateTracks = parsed.duetPlaylist.tracks
      .filter((t) => t && typeof t.name === 'string' && typeof t.artist === 'string')
      .slice(0, 5);

    const [verifiedVibeSong, ...verifiedPlaylistRaw] = await Promise.all([
      verifySpotifyTrack(parsed.vibeSong.name, parsed.vibeSong.artist),
      ...candidateTracks.map((t) => verifySpotifyTrack(t.name, t.artist)),
    ]);

    const seenTrackIds = new Set();
    const verifiedTracks = [];
    for (const track of verifiedPlaylistRaw) {
      if (track && !seenTrackIds.has(track.id)) {
        seenTrackIds.add(track.id);
        verifiedTracks.push(track);
      }
    }

    return {
      title: parsed.title.trim().slice(0, 80),
      whyYouMatch: parsed.whyYouMatch.trim().slice(0, 1200),
      vibeSong: verifiedVibeSong, // null if not found on Spotify
      friendlyClash: parsed.friendlyClash.trim().slice(0, 600),
      oneLineSummary: parsed.oneLineSummary.trim().slice(0, 200),
      duetPlaylist: {
        name: parsed.duetPlaylist.name.trim().slice(0, 80),
        tracks: verifiedTracks,
      },
      isFallback: false,
    };
  } catch (err) {
    console.error('AI story generation error (using fallback):', err.message);
    return buildFallbackStory(reveal);
  }
}
