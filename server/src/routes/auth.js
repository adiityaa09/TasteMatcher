import express from 'express';
import { env } from '../config/env.js';
import { Room } from '../models/Room.js';
import { Snapshot } from '../models/Snapshot.js';
import {
  buildSpotifyAuthUrl,
  exchangeCodeForToken,
  fetchUserTasteSnapshot,
} from '../services/spotify.js';
import { randomId, randomToken } from '../utils/ids.js';

const router = express.Router();

// Short-lived in-memory OAuth state store (CSRF protection, 10-minute TTL)
const pendingStates = new Map();
const STATE_TTL_MS = 10 * 60 * 1000;
const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;

async function createUniqueShareId() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = randomId(8);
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

function redirectWithError(res, message, roomCode = '') {
  const params = new URLSearchParams({
    status: 'error',
    message,
  });
  if (roomCode) {
    params.set('roomCode', roomCode);
  }
  return res.redirect(`${env.clientUrl}/auth/callback?${params.toString()}`);
}

/**
 * GET /auth/login
 * Starts Spotify Authorization Code flow (standalone or joining a room with consent).
 */
router.get('/login', async (req, res) => {
  try {
    cleanupExpiredStates();

    const compareWith =
      typeof req.query.compareWith === 'string' && /^[A-Za-z0-9]{8}$/.test(req.query.compareWith)
        ? req.query.compareWith
        : '';

    const rawRoomCode =
      typeof req.query.roomCode === 'string' ? req.query.roomCode.trim().toUpperCase() : '';
    const consentAccepted = req.query.consent === 'true';

    if (rawRoomCode) {
      if (!ROOM_CODE_REGEX.test(rawRoomCode)) {
        return redirectWithError(res, 'Invalid room code.');
      }
      if (!consentAccepted) {
        return redirectWithError(
          res,
          'You must accept the room comparison consent before joining.',
          rawRoomCode
        );
      }

      const room = await Room.findOne({ code: rawRoomCode }).lean();
      if (!room) {
        return redirectWithError(res, 'Room not found.');
      }
      if (room.members.length >= 10) {
        return redirectWithError(res, 'This room is already full (10/10 members).', rawRoomCode);
      }
    }

    const state = randomToken(16);
    pendingStates.set(state, {
      createdAt: Date.now(),
      compareWith,
      roomCode: rawRoomCode,
      consent: consentAccepted,
    });

    const authUrl = buildSpotifyAuthUrl(state);
    return res.redirect(authUrl);
  } catch (err) {
    console.error('Auth login error:', err.message);
    return redirectWithError(res, 'Spotify login is not configured properly.');
  }
});

/**
 * GET /auth/callback
 * Exchanges code once, fetches Spotify taste data, saves Snapshot (and joins Room if requested).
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
    const deleteToken = randomToken(24);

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

    if (stateEntry.roomCode && stateEntry.consent) {
      const room = await Room.findOne({ code: stateEntry.roomCode });
      if (!room) {
        await Snapshot.deleteOne({ shareId });
        return redirectWithError(res, 'That room no longer exists.');
      }
      if (room.members.length >= 10) {
        await Snapshot.deleteOne({ shareId });
        return redirectWithError(res, 'This room just reached its 10-member limit.', room.code);
      }

      const memberId = randomId(8);
      const memberToken = randomToken(24);

      room.members.push({
        memberId,
        displayName: tasteData.displayName,
        snapshotShareId: shareId,
        consentAccepted: true,
        memberToken,
      });
      await room.save();

      params.set('roomCode', room.code);
      params.set('memberId', memberId);
      params.set('memberToken', memberToken);
    } else if (stateEntry.compareWith) {
      params.set('compareWith', stateEntry.compareWith);
    }

    return res.redirect(`${env.clientUrl}/auth/callback?${params.toString()}`);
  } catch (err) {
    console.error('Auth callback error:', err.status || '', err.message);

    let friendlyMessage = 'Failed to fetch your Spotify data. Please try again.';
    if (err.status === 403) {
      friendlyMessage =
        'Spotify denied access (403). Make sure the exact Spotify account email (matching capitalization at spotify.com/account) is added in Spotify Dashboard User Management, then retry in an Incognito window — or use "Join with Spotify History JSON".';
    } else if (err.status === 429) {
      friendlyMessage = 'Spotify is temporarily rate-limiting requests (429). Wait 30 seconds and try again.';
    } else if (err.status === 400 || err.status === 401) {
      friendlyMessage = `Spotify login session failed (${err.status}). Please try connecting again.`;
    } else if (err.status) {
      friendlyMessage = `Spotify returned error ${err.status}. Please try again or join with JSON.`;
    }

    return redirectWithError(res, friendlyMessage, stateEntry.roomCode);
  }
});

export default router;
