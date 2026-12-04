import express from 'express';
import { env } from '../config/env.js';
import { Reveal } from '../models/Reveal.js';

const router = express.Router();
const ID_REGEX = /^[A-Za-z0-9]{8}$/;

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * GET /r/:revealId
 * Serves Open Graph meta tags for link previews and redirects browsers to the client public page.
 */
router.get('/:revealId', async (req, res) => {
  const { revealId } = req.params;
  const targetUrl = `${env.clientUrl}/r/${encodeURIComponent(revealId)}`;

  let title = 'TasteParty — Music Match Reveal';
  let description = 'Compare your Spotify taste with friends in a TasteParty room.';

  if (ID_REGEX.test(revealId)) {
    try {
      const reveal = await Reveal.findOne({ revealId }).lean();
      if (reveal && reveal.allowSharingByA && reveal.allowSharingByB) {
        const nameA = reveal.memberA?.displayName || 'Listener A';
        const nameB = reveal.memberB?.displayName || 'Listener B';
        const score = reveal.metrics?.tier1?.matchScore ?? 0;
        const storyTitle = reveal.aiStory?.title ? ` — ${reveal.aiStory.title}` : '';

        title = `${nameA} × ${nameB}: ${score}% Match${storyTitle}`;
        description =
          reveal.aiStory?.oneLineSummary ||
          `${nameA} and ${nameB} got a ${score}% Spotify taste match on TasteParty.`;
      }
    } catch (err) {
      console.error('OG reveal lookup error:', err.message);
    }
  }

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeUrl = escapeHtml(targetUrl);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${safeTitle}</title>
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="TasteParty" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta http-equiv="refresh" content="0;url=${safeUrl}" />
  </head>
  <body>
    <p>Opening TasteParty Reveal... <a href="${safeUrl}">Continue</a></p>
    <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
  </body>
</html>`);
});

export default router;
