import express from 'express';
import { Reveal } from '../models/Reveal.js';
import { Room } from '../models/Room.js';
import { Snapshot } from '../models/Snapshot.js';
import { buildSnapshotFromJsonSummary } from '../services/spotify.js';
import { randomId, randomRoomCode, randomToken } from '../utils/ids.js';

const router = express.Router();
const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;

async function createUniqueRoomCode() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = randomRoomCode();
    const exists = await Room.exists({ code: candidate });
    if (!exists) return candidate;
  }
  throw new Error('Could not generate a unique room code.');
}

async function createUniqueShareId() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = randomId(8);
    const exists = await Snapshot.exists({ shareId: candidate });
    if (!exists) return candidate;
  }
  throw new Error('Could not generate a unique share ID.');
}

function formatPublicRoom(room, currentMemberId, isHost, myReveals = []) {
  return {
    name: room.name,
    code: room.code,
    memberCount: room.members.length,
    maxMembers: 10,
    isHost,
    currentMemberId,
    myReveals,
    members: room.members.map((m) => ({
      memberId: m.memberId,
      displayName: m.displayName,
      snapshotShareId: m.snapshotShareId,
      hasTier2: Boolean(m.tier2Stats),
      tier2Year: m.tier2Stats?.year || null,
      joinedAt: m.joinedAt,
    })),
    createdAt: room.createdAt,
  };
}

/**
 * POST /api/rooms
 * Create a new TasteParty room (returns code and secret hostToken).
 */
router.post('/', async (req, res) => {
  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!rawName || rawName.length > 60) {
    return res.status(400).json({ error: 'Room name must be between 1 and 60 characters.' });
  }

  try {
    const code = await createUniqueRoomCode();
    const hostToken = randomToken();

    const room = await Room.create({
      name: rawName,
      code,
      hostToken,
      members: [],
    });

    return res.status(201).json({
      name: room.name,
      code: room.code,
      hostToken,
    });
  } catch (err) {
    console.error('Create room error:', err.message);
    return res.status(500).json({ error: 'Failed to create room.' });
  }
});

/**
 * GET /api/rooms/:code
 * Fetch room details + member list (plus caller role if tokens provided).
 */
router.get('/:code', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  if (!ROOM_CODE_REGEX.test(code)) {
    return res.status(400).json({ error: 'Invalid room code format.' });
  }

  const hostToken = req.get('x-host-token') || '';
  const memberToken = req.get('x-member-token') || '';

  try {
    const room = await Room.findOne({ code }).select('+hostToken +members.memberToken').lean();
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }

    const isHost = Boolean(hostToken && room.hostToken === hostToken);
    const matchingMember = memberToken
      ? room.members.find((m) => m.memberToken === memberToken)
      : null;

    let myReveals = [];
    if (matchingMember) {
      const reveals = await Reveal.find({
        roomCode: code,
        $or: [
          { 'memberA.memberId': matchingMember.memberId },
          { 'memberB.memberId': matchingMember.memberId },
        ],
      })
        .select('revealId memberA memberB metrics.tier1.matchScore createdAt')
        .lean();

      myReveals = reveals.map((r) => {
        const partner =
          r.memberA.memberId === matchingMember.memberId ? r.memberB : r.memberA;
        return {
          revealId: r.revealId,
          partnerMemberId: partner.memberId,
          partnerName: partner.displayName,
          matchScore: r.metrics?.tier1?.matchScore ?? 0,
          createdAt: r.createdAt,
        };
      });
    }

    return res.json(formatPublicRoom(room, matchingMember?.memberId || null, isHost, myReveals));
  } catch (err) {
    console.error('Fetch room error:', err.message);
    return res.status(500).json({ error: 'Failed to load room.' });
  }
});

function validateTier2Aggregates(body) {
  if (!body || typeof body !== 'object') return 'Invalid payload.';

  const year = Number(body.year);
  if (!Number.isInteger(year) || year < 2006 || year > 2035) {
    return 'Invalid year.';
  }

  const totalMinutes = Number(body.totalMinutes);
  const skipRate = Number(body.skipRate);
  const uniqueArtistsCount = Number(body.uniqueArtistsCount);
  const newArtistsCount = Number(body.newArtistsCount);
  const longestStreakDays = Number(body.longestStreakDays);

  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return 'Invalid totalMinutes.';
  if (!Number.isFinite(skipRate) || skipRate < 0 || skipRate > 100) return 'Invalid skipRate.';
  if (!Number.isInteger(uniqueArtistsCount) || uniqueArtistsCount < 0) return 'Invalid uniqueArtistsCount.';
  if (!Number.isInteger(newArtistsCount) || newArtistsCount < 0) return 'Invalid newArtistsCount.';
  if (!Number.isInteger(longestStreakDays) || longestStreakDays < 0 || longestStreakDays > 366) {
    return 'Invalid longestStreakDays.';
  }

  if (
    !Array.isArray(body.playsByHour) ||
    body.playsByHour.length !== 24 ||
    !body.playsByHour.every((n) => Number.isInteger(n) && n >= 0)
  ) {
    return 'playsByHour must be 24 non-negative integers.';
  }

  if (!Array.isArray(body.topArtistsByMinutes) || body.topArtistsByMinutes.length > 10) {
    return 'topArtistsByMinutes must have at most 10 entries.';
  }
  const topArtistsByMinutes = body.topArtistsByMinutes.map((a) => ({
    name: String(a?.name || '').trim().slice(0, 120),
    minutes: Math.max(0, Math.round(Number(a?.minutes) || 0)),
  }));
  if (topArtistsByMinutes.some((a) => !a.name)) {
    return 'Each top artist must have a name.';
  }

  if (!Array.isArray(body.topTracksByPlays) || body.topTracksByPlays.length > 10) {
    return 'topTracksByPlays must have at most 10 entries.';
  }
  const topTracksByPlays = body.topTracksByPlays.map((t) => ({
    name: String(t?.name || '').trim().slice(0, 160),
    artistName: String(t?.artistName || '').trim().slice(0, 120),
    plays: Math.max(0, Math.round(Number(t?.plays) || 0)),
  }));
  if (topTracksByPlays.some((t) => !t.name || !t.artistName)) {
    return 'Each top track must have a name and artistName.';
  }

  return {
    value: {
      year,
      totalMinutes: Math.round(totalMinutes),
      topArtistsByMinutes,
      topTracksByPlays,
      playsByHour: body.playsByHour,
      skipRate: Math.round(skipRate * 10) / 10,
      uniqueArtistsCount,
      newArtistsCount,
      longestStreakDays,
    },
  };
}

/**
 * POST /api/rooms/:code/join-json
 * Join a room using browser-parsed Spotify history aggregates (no Spotify OAuth required).
 */
router.post('/:code/join-json', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  if (!ROOM_CODE_REGEX.test(code)) {
    return res.status(400).json({ error: 'Invalid room code format.' });
  }

  if (req.body?.consentAccepted !== true) {
    return res.status(400).json({ error: 'You must accept the room comparison consent before joining.' });
  }

  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
  if (!displayName || displayName.length > 50) {
    return res.status(400).json({ error: 'Display name must be between 1 and 50 characters.' });
  }

  const rawArtists = Array.isArray(req.body?.topArtists) ? req.body.topArtists.slice(0, 10) : [];
  const rawTracks = Array.isArray(req.body?.topTracks) ? req.body.topTracks.slice(0, 10) : [];
  const artists = rawArtists
    .map((a) => ({ name: String(a?.name || '').trim().slice(0, 120) }))
    .filter((a) => a.name);
  const tracks = rawTracks
    .map((t) => ({
      name: String(t?.name || '').trim().slice(0, 160),
      artistName: String(t?.artistName || '').trim().slice(0, 120),
    }))
    .filter((t) => t.name && t.artistName);

  if (artists.length === 0 && tracks.length === 0) {
    return res.status(400).json({ error: 'Uploaded JSON had no playable music tracks.' });
  }

  const tier2Validation = validateTier2Aggregates(req.body?.tier2Stats);
  if (typeof tier2Validation === 'string') {
    return res.status(400).json({ error: tier2Validation });
  }

  let createdShareId = '';
  try {
    const room = await Room.findOne({ code }).select('+members.memberToken');
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }
    if (room.members.length >= 10) {
      return res.status(409).json({ error: 'This room is already full (10/10 members).' });
    }

    const tasteData = await buildSnapshotFromJsonSummary({ displayName, artists, tracks });
    const shareId = await createUniqueShareId();
    const deleteToken = randomToken(24);
    createdShareId = shareId;

    await Snapshot.create({
      shareId,
      displayName: tasteData.displayName,
      topArtists: tasteData.topArtists,
      topTracks: tasteData.topTracks,
      genres: tasteData.genres,
      aiSummary: null,
      deleteToken,
    });

    const memberId = randomId(8);
    const memberToken = randomToken(24);

    room.members.push({
      memberId,
      displayName: tasteData.displayName,
      snapshotShareId: shareId,
      consentAccepted: true,
      memberToken,
      tier2Stats: tier2Validation.value,
    });
    await room.save();

    return res.status(201).json({
      roomCode: room.code,
      memberId,
      memberToken,
      shareId,
      deleteToken,
    });
  } catch (err) {
    if (createdShareId) {
      await Snapshot.deleteOne({ shareId: createdShareId }).catch(() => {});
    }
    console.error('Join with JSON error:', err.message);
    return res.status(500).json({ error: 'Failed to join room with JSON history.' });
  }
});

/**
 * POST /api/rooms/:code/members/:memberId/tier2
 * Store browser-computed Tier 2 extended history aggregates on a member profile.
 */
router.post('/:code/members/:memberId/tier2', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const { memberId } = req.params;

  if (!ROOM_CODE_REGEX.test(code) || !memberId) {
    return res.status(400).json({ error: 'Invalid room code or member ID.' });
  }

  const memberToken = req.get('x-member-token') || '';
  if (!memberToken) {
    return res.status(401).json({ error: 'Missing member token.' });
  }

  const validation = validateTier2Aggregates(req.body);
  if (typeof validation === 'string') {
    return res.status(400).json({ error: validation });
  }

  try {
    const room = await Room.findOne({ code }).select('+members.memberToken');
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }

    const member = room.members.find((m) => m.memberId === memberId);
    if (!member) {
      return res.status(404).json({ error: 'Member not found in this room.' });
    }
    if (member.memberToken !== memberToken) {
      return res.status(403).json({ error: 'Not authorized to update this member.' });
    }

    member.tier2Stats = validation.value;
    await room.save();

    return res.json({ ok: true, tier2Stats: member.tier2Stats });
  } catch (err) {
    console.error('Save Tier 2 error:', err.message);
    return res.status(500).json({ error: 'Failed to save extended history stats.' });
  }
});

/**
 * DELETE /api/rooms/:code/members/:memberId
 * Member can leave & delete their data (via x-member-token) OR host can remove a member (via x-host-token).
 */
router.delete('/:code/members/:memberId', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  const { memberId } = req.params;

  if (!ROOM_CODE_REGEX.test(code) || !memberId) {
    return res.status(400).json({ error: 'Invalid room code or member ID.' });
  }

  const hostToken = req.get('x-host-token') || '';
  const memberToken = req.get('x-member-token') || '';

  try {
    const room = await Room.findOne({ code }).select('+hostToken +members.memberToken');
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }

    const targetIndex = room.members.findIndex((m) => m.memberId === memberId);
    if (targetIndex === -1) {
      return res.status(404).json({ error: 'Member not found in this room.' });
    }

    const target = room.members[targetIndex];
    const isHost = Boolean(hostToken && room.hostToken === hostToken);
    const isSelf = Boolean(memberToken && target.memberToken === memberToken);

    if (!isHost && !isSelf) {
      return res.status(403).json({ error: 'Not authorized to remove this member.' });
    }

    room.members.splice(targetIndex, 1);
    await room.save();

    // Delete the member's Snapshot and any private Reveals involving them
    await Promise.all([
      Snapshot.deleteOne({ shareId: target.snapshotShareId }),
      Reveal.deleteMany({
        roomCode: code,
        $or: [{ 'memberA.memberId': memberId }, { 'memberB.memberId': memberId }],
      }),
    ]);

    return res.json({ ok: true, removedMemberId: memberId });
  } catch (err) {
    console.error('Remove member error:', err.message);
    return res.status(500).json({ error: 'Failed to remove member.' });
  }
});

/**
 * DELETE /api/rooms/:code
 * Host deletes the entire room.
 */
router.delete('/:code', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase();
  if (!ROOM_CODE_REGEX.test(code)) {
    return res.status(400).json({ error: 'Invalid room code format.' });
  }

  const hostToken = req.get('x-host-token') || '';

  try {
    const room = await Room.findOne({ code }).select('+hostToken');
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }

    if (!hostToken || room.hostToken !== hostToken) {
      return res.status(403).json({ error: 'Only the room host can delete this room.' });
    }

    const shareIds = room.members.map((m) => m.snapshotShareId);
    await Promise.all([
      Room.deleteOne({ _id: room._id }),
      Reveal.deleteMany({ roomCode: code }),
      shareIds.length > 0 ? Snapshot.deleteMany({ shareId: { $in: shareIds } }) : Promise.resolve(),
    ]);

    return res.json({ ok: true });
  } catch (err) {
    console.error('Delete room error:', err.message);
    return res.status(500).json({ error: 'Failed to delete room.' });
  }
});

export default router;
