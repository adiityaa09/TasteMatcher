import express from 'express';
import { Snapshot } from '../models/Snapshot.js';

const router = express.Router();
const SHARE_ID_REGEX = /^[A-Za-z0-9]{8}$/;

/**
 * GET /api/snapshots/:shareId
 * Public endpoint to fetch a saved snapshot by its 8-char shareId.
 */
router.get('/:shareId', async (req, res) => {
  const { shareId } = req.params;

  if (!SHARE_ID_REGEX.test(shareId)) {
    return res.status(400).json({ error: 'Invalid share ID format.' });
  }

  try {
    const snapshot = await Snapshot.findOne({ shareId }).lean();
    if (!snapshot) {
      return res.status(404).json({ error: 'Snapshot not found.' });
    }

    return res.json({
      shareId: snapshot.shareId,
      displayName: snapshot.displayName,
      topArtists: snapshot.topArtists,
      topTracks: snapshot.topTracks,
      genres: snapshot.genres,
      aiSummary: snapshot.aiSummary,
      createdAt: snapshot.createdAt,
    });
  } catch (err) {
    console.error('Fetch snapshot error:', err.message);
    return res.status(500).json({ error: 'Failed to load snapshot.' });
  }
});

export default router;
