import crypto from 'node:crypto';
import express from 'express';
import { env } from '../config/env.js';
import { Snapshot } from '../models/Snapshot.js';
import {
  buildSpotifyAuthUrl,
  exchangeCodeForToken,
  fetchUserTasteSnapshot,
} from '../services/spotify.js';

const router = express.Router();

// Short-lived in-memory OAuth state store (CSRF protection, 10-minute TTL)
const pendingStates = new Map();
const STATE_TTL_MS = 10 * 60 * 1000;
const SHARE_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function generateShareId() {
  const bytes = crypto.randomBytes(8);
  let id = '';
  for (let i = 0; i < 8; i += 1) {
    id += SHARE_ID_CHARS[bytes[i] % SHARE_ID_CHARS.length];
  }
  return id;
}

async function createUniqueShareId() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateShareId();
    const exists = await Snapshot.exists({ shareId: candidate });
    if (!exists) return candidate;
  }
  throw new Error('Could not generate a unique share ID.');
}

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (now - entry.createdAt > STATE_TTL_MS) {
      pendingStates.delete(key);
    }
  }
}

function redirectWithError(res, message) {
  const params = new URLSearchParams({
    status: 'error',
    message,
  });
  return res.redirect(`${env.clientUrl}/auth/callback?${params.toString()}`);
}

/**
 * GET /auth/login
 * Starts Spotify Authorization Code flow.
 */
router.get('/login', (req, res) => {
  try {
    cleanupExpiredStates();
    const state = crypto.randomBytes(16).toString('hex');
    const compareWith =
      typeof req.query.compareWith === 'string' && /^[A-Za-z0-9]{8}$/.test(req.query.compareWith)
        ? req.query.compareWith
        : '';

    pendingStates.set(state, { createdAt: Date.now(), compareWith });

    const authUrl = buildSpotifyAuthUrl(state);
    return res.redirect(authUrl);
  } catch (err) {
    console.error('Auth login error:', err.message);
    return redirectWithError(res, 'Spotify login is not configured properly.');
  }
});

/**
 * GET /auth/callback
 * Exchanges code once, fetches Spotify taste data, saves Snapshot, discards token.
 */
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return redirectWithError(res, 'Spotify authorization was cancelled or denied.');
  }

  if (typeof code !== 'string' || !code.trim() || typeof state !== 'string' || !state.trim()) {
    return redirectWithError(res, 'Missing Spotify authorization code or state.');
  }

  const stateEntry = pendingStates.get(state);
  pendingStates.delete(state);

  if (!stateEntry || Date.now() - stateEntry.createdAt > STATE_TTL_MS) {
    return redirectWithError(res, 'Login session expired or invalid. Please try again.');
  }

  try {
    // Use access token once to fetch taste data, then let it go out of scope
    const accessToken = await exchangeCodeForToken(code);
    const tasteData = await fetchUserTasteSnapshot(accessToken);

    const shareId = await createUniqueShareId();
    const deleteToken = crypto.randomBytes(24).toString('hex');

    await Snapshot.create({
      shareId,
      displayName: tasteData.displayName,
      topArtists: tasteData.topArtists,
      topTracks: tasteData.topTracks,
      genres: tasteData.genres,
      aiSummary: null,
      deleteToken,
    });

    const params = new URLSearchParams({
      status: 'success',
      shareId,
      deleteToken,
    });

    if (stateEntry.compareWith) {
      params.set('compareWith', stateEntry.compareWith);
    }

    return res.redirect(`${env.clientUrl}/auth/callback?${params.toString()}`);
  } catch (err) {
    console.error('Auth callback error:', err.message);
    return redirectWithError(res, 'Failed to create your Spotify snapshot. Please try again.');
  }
});

export default router;
