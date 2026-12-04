import express from 'express';
import rateLimit from 'express-rate-limit';
import { Reveal } from '../models/Reveal.js';
import { Room } from '../models/Room.js';
import { Snapshot } from '../models/Snapshot.js';
import { computePairMetrics } from '../services/compare.js';
import { generateRevealStory } from '../services/llm.js';
import { randomId } from '../utils/ids.js';

const router = express.Router();
const ID_REGEX = /^[A-Za-z0-9]{8}$/;

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI story requests. Please wait a minute and try again.' },
});

async function createUniqueRevealId() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = randomId(8);
    const exists = await Reveal.exists({ revealId: candidate });
    if (!exists) return candidate;
  }
  throw new Error('Could not generate a unique reveal ID.');
}

async function authorizeRevealParticipant(reveal, memberToken) {
  if (!memberToken) return null;
  const room = await Room.findOne({ code: reveal.roomCode })
    .select('+members.memberToken')
    .lean();
  if (!room) return null;

  const caller = room.members.find((m) => m.memberToken === memberToken);
  if (!caller) return null;

  if (caller.memberId === reveal.memberA.memberId) return 'A';
  if (caller.memberId === reveal.memberB.memberId) return 'B';
  return null;
}

/**
 * POST /api/reveals
 * Create (or refresh) a Reveal for the requester + targetMemberId inside a room.
 */
router.post('/', async (req, res) => {
  const roomCode = String(req.body?.roomCode || '').trim().toUpperCase();
  const targetMemberId = String(req.body?.targetMemberId || '').trim();
  const memberToken = req.get('x-member-token') || '';

  if (!/^[A-Z0-9]{6}$/.test(roomCode) || !ID_REGEX.test(targetMemberId)) {
    return res.status(400).json({ error: 'Invalid roomCode or targetMemberId.' });
  }
  if (!memberToken) {
    return res.status(401).json({ error: 'Join the room first to request a reveal.' });
  }

  try {
    const room = await Room.findOne({ code: roomCode }).select('+members.memberToken').lean();
    if (!room) {
      return res.status(404).json({ error: 'Room not found.' });
    }

    const requester = room.members.find((m) => m.memberToken === memberToken);
    if (!requester) {
      return res.status(403).json({ error: 'Only room members can request a reveal.' });
    }

    const target = room.members.find((m) => m.memberId === targetMemberId);
    if (!target) {
      return res.status(404).json({ error: 'Target member not found in this room.' });
    }
    if (target.memberId === requester.memberId) {
      return res.status(400).json({ error: 'Pick another room member to compare with.' });
    }

    const [snapshotA, snapshotB] = await Promise.all([
      Snapshot.findOne({ shareId: requester.snapshotShareId }).lean(),
      Snapshot.findOne({ shareId: target.snapshotShareId }).lean(),
    ]);

    if (!snapshotA || !snapshotB) {
      return res.status(404).json({ error: 'Snapshot data missing for one of the members.' });
    }

    const pairKey = [requester.memberId, target.memberId].sort().join(':');
    const existing = await Reveal.findOne({ roomCode, pairKey });

    if (existing) {
      // Refresh metrics in case either member recently uploaded Tier 2 history
      const orderedA =
        existing.memberA.memberId === requester.memberId ? requester : target;
      const orderedB =
        existing.memberB.memberId === requester.memberId ? requester : target;
      const orderedSnapA =
        existing.memberA.memberId === requester.memberId ? snapshotA : snapshotB;
      const orderedSnapB =
        existing.memberB.memberId === requester.memberId ? snapshotA : snapshotB;

      existing.metrics = computePairMetrics(orderedSnapA, orderedSnapB, orderedA, orderedB);
      await existing.save();

      return res.json({ revealId: existing.revealId });
    }

    const metrics = computePairMetrics(snapshotA, snapshotB, requester, target);
    const revealId = await createUniqueRevealId();

    await Reveal.create({
      revealId,
      roomCode,
      pairKey,
      memberA: {
        memberId: requester.memberId,
        displayName: requester.displayName,
        snapshotShareId: requester.snapshotShareId,
      },
      memberB: {
        memberId: target.memberId,
        displayName: target.displayName,
        snapshotShareId: target.snapshotShareId,
      },
      metrics,
      aiStory: null,
    });

    return res.status(201).json({ revealId });
  } catch (err) {
    console.error('Create reveal error:', err.message);
    return res.status(500).json({ error: 'Failed to create reveal.' });
  }
});

/**
 * GET /api/reveals/:revealId
 * Fetch a Reveal — restricted strictly to the two people in the pair.
 */
router.get('/:revealId', async (req, res) => {
  const { revealId } = req.params;
  if (!ID_REGEX.test(revealId)) {
    return res.status(400).json({ error: 'Invalid reveal ID.' });
  }

  const memberToken = req.get('x-member-token') || '';

  try {
    const reveal = await Reveal.findOne({ revealId }).lean();
    if (!reveal) {
      return res.status(404).json({ error: 'Reveal not found.' });
    }

    const role = await authorizeRevealParticipant(reveal, memberToken);
    if (!role) {
      return res.status(403).json({
        error: 'This reveal is private to the two members in the pair.',
      });
    }

    return res.json({
      revealId: reveal.revealId,
      roomCode: reveal.roomCode,
      viewerRole: role,
      memberA: reveal.memberA,
      memberB: reveal.memberB,
      metrics: reveal.metrics,
      aiStory: reveal.aiStory,
      allowSharingByA: reveal.allowSharingByA,
      allowSharingByB: reveal.allowSharingByB,
      createdAt: reveal.createdAt,
    });
  } catch (err) {
    console.error('Get reveal error:', err.message);
    return res.status(500).json({ error: 'Failed to load reveal.' });
  }
});

/**
 * POST /api/reveals/:revealId/story
 * Generate (or regenerate, rate-limited) the AI storyteller summary and cache it.
 */
router.post('/:revealId/story', aiRateLimiter, async (req, res) => {
  const { revealId } = req.params;
  if (!ID_REGEX.test(revealId)) {
    return res.status(400).json({ error: 'Invalid reveal ID.' });
  }

  const memberToken = req.get('x-member-token') || '';
  const regenerate = req.body?.regenerate === true;

  try {
    const reveal = await Reveal.findOne({ revealId });
    if (!reveal) {
      return res.status(404).json({ error: 'Reveal not found.' });
    }

    const role = await authorizeRevealParticipant(reveal, memberToken);
    if (!role) {
      return res.status(403).json({
        error: 'Only the two people in this reveal can generate its story.',
      });
    }

    if (reveal.aiStory && !regenerate) {
      return res.json({ aiStory: reveal.aiStory, cached: true });
    }

    const aiStory = await generateRevealStory(reveal);

    // Cache non-fallback AI results in MongoDB
    if (!aiStory.isFallback) {
      reveal.aiStory = aiStory;
      await reveal.save();
    }

    return res.json({ aiStory, cached: false });
  } catch (err) {
    console.error('Generate reveal story error:', err.message);
    return res.status(500).json({ error: 'Failed to generate AI story.' });
  }
});

/**
 * POST /api/reveals/:revealId/share
 * Toggle one participant's opt-in for public sharing.
 */
router.post('/:revealId/share', async (req, res) => {
  const { revealId } = req.params;
  if (!ID_REGEX.test(revealId)) {
    return res.status(400).json({ error: 'Invalid reveal ID.' });
  }

  if (typeof req.body?.allow !== 'boolean') {
    return res.status(400).json({ error: 'allow must be a boolean.' });
  }

  const memberToken = req.get('x-member-token') || '';

  try {
    const reveal = await Reveal.findOne({ revealId });
    if (!reveal) {
      return res.status(404).json({ error: 'Reveal not found.' });
    }

    const role = await authorizeRevealParticipant(reveal, memberToken);
    if (!role) {
      return res.status(403).json({
        error: 'Only the two people in this reveal can change sharing settings.',
      });
    }

    if (role === 'A') {
      reveal.allowSharingByA = req.body.allow;
    } else {
      reveal.allowSharingByB = req.body.allow;
    }

    await reveal.save();

    return res.json({
      allowSharingByA: reveal.allowSharingByA,
      allowSharingByB: reveal.allowSharingByB,
      isPublic: Boolean(reveal.allowSharingByA && reveal.allowSharingByB),
    });
  } catch (err) {
    console.error('Update reveal sharing error:', err.message);
    return res.status(500).json({ error: 'Failed to update sharing preference.' });
  }
});

/**
 * GET /api/reveals/:revealId/public
 * Fetch a Reveal publicly ONLY if both members opted in.
 */
router.get('/:revealId/public', async (req, res) => {
  const { revealId } = req.params;
  if (!ID_REGEX.test(revealId)) {
    return res.status(400).json({ error: 'Invalid reveal ID.' });
  }

  try {
    const reveal = await Reveal.findOne({ revealId }).lean();
    if (!reveal) {
      return res.status(404).json({ error: 'Reveal not found.' });
    }

    if (!reveal.allowSharingByA || !reveal.allowSharingByB) {
      return res.status(403).json({
        error: 'Both people must opt in before this reveal link is public.',
      });
    }

    return res.json({
      revealId: reveal.revealId,
      memberA: { displayName: reveal.memberA.displayName },
      memberB: { displayName: reveal.memberB.displayName },
      metrics: reveal.metrics,
      aiStory: reveal.aiStory,
      isPublic: true,
      createdAt: reveal.createdAt,
    });
  } catch (err) {
    console.error('Get public reveal error:', err.message);
    return res.status(500).json({ error: 'Failed to load public reveal.' });
  }
});

export default router;
export { authorizeRevealParticipant };
