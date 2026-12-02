import crypto from 'node:crypto';
import express from 'express';
import { env } from '../config/env.js';
import {
  buildSpotifyAuthUrl,
  exchangeCodeForToken,
  fetchSpotifyDisplayName,
} from '../services/spotify.js';

const router = express.Router();

// Short-lived in-memory OAuth state store (CSRF protection, 10-minute TTL)
const pendingStates = new Map();
const STATE_TTL_MS = 10 * 60 * 1000;

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [key, createdAt] of pendingStates.entries()) {
    if (now - createdAt > STATE_TTL_MS) {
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
router.get('/login', (_req, res) => {
  try {
    cleanupExpiredStates();
    const state = crypto.randomBytes(16).toString('hex');
    pendingStates.set(state, Date.now());

    const authUrl = buildSpotifyAuthUrl(state);
    return res.redirect(authUrl);
  } catch (err) {
    console.error('Auth login error:', err.message);
    return redirectWithError(res, 'Spotify login is not configured properly.');
  }
});

/**
 * GET /auth/callback
 * Handles Spotify redirect, exchanges code once, fetches display name, discards token.
 */
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return redirectWithError(res, 'Spotify authorization was cancelled or denied.');
  }

  if (typeof code !== 'string' || !code.trim() || typeof state !== 'string' || !state.trim()) {
    return redirectWithError(res, 'Missing Spotify authorization code or state.');
  }

  const stateCreatedAt = pendingStates.get(state);
  pendingStates.delete(state);

  if (!stateCreatedAt || Date.now() - stateCreatedAt > STATE_TTL_MS) {
    return redirectWithError(res, 'Login session expired or invalid. Please try again.');
  }

  try {
    // Use access token once and never store it
    const accessToken = await exchangeCodeForToken(code);
    const displayName = await fetchSpotifyDisplayName(accessToken);

    const params = new URLSearchParams({
      status: 'success',
      name: displayName,
    });
    return res.redirect(`${env.clientUrl}/auth/callback?${params.toString()}`);
  } catch (err) {
    console.error('Auth callback error:', err.message);
    return redirectWithError(res, 'Failed to verify your Spotify account. Please try again.');
  }
});

export default router;
