# TasteParty Progress

## Step Status

1. **Snapshot** — **Done**
   - `server/src/services/spotify.js`, `server/src/models/Snapshot.js`, `server/src/routes/auth.js`, `server/src/routes/snapshots.js`
   - `client/src/api/snapshots.js`, `client/src/pages/AuthCallbackPage.jsx`, `client/src/pages/SharePage.jsx`, `client/src/utils/deleteTokens.js`

2. **Rooms** — **Done**
   - `server/src/models/Room.js`, `server/src/routes/rooms.js`, `server/src/routes/auth.js`, `server/src/utils/ids.js`
   - `client/src/api/rooms.js`, `client/src/pages/HomePage.jsx`, `client/src/pages/RoomPage.jsx`, `client/src/utils/roomTokens.js`

3. **Optional Listening-History Upload (Tier 2)** — **Done**
   - `client/src/utils/streamingHistoryParser.js`, `client/src/components/Tier2UploadCard.jsx`, `client/src/pages/RoomPage.jsx`
   - `server/src/routes/rooms.js` (`POST /api/rooms/:code/members/:memberId/tier2`)

4. **Reveal Engine** — **Done**
   - `server/src/services/compare.js`, `server/src/models/Reveal.js`, `server/src/routes/reveals.js` (`POST /api/reveals`, `GET /api/reveals/:revealId`)
   - `client/src/api/reveals.js`, `client/src/pages/RoomPage.jsx`

5. **AI Storyteller** — **Done (backend complete; not yet wired to UI or live-tested)**
   - `server/src/prompts/revealPrompts.js`, `server/src/services/llm.js`, `server/src/services/spotify.js` (`verifySpotifyTrack`), `server/src/routes/reveals.js` (`POST /api/reveals/:revealId/story`)
   - `client/src/api/reveals.js` (`generateRevealStoryApi`)

6. **Reveal UI** — **Done**
   - `client/src/pages/RevealPage.jsx`, `client/src/components/reveal/RevealStoryDeck.jsx`, `client/src/components/reveal/RevealProgressBar.jsx`, `client/src/components/reveal/RevealSlides.jsx`, `client/src/App.jsx` (`/room/:code/reveal/:revealId`)

7. **Share** — **Half-done (schema & dependency only)**
   - `server/src/models/Reveal.js` has `allowSharingByA` / `allowSharingByB` fields and `client/package.json` includes `html-to-image`.
   - Missing: opt-in endpoint, public reveal endpoint, Open Graph tags, downloadable duo card component, and public reveal page.

## Known Bugs & Gaps

- **Stale AI story on Tier 2 refresh:** In `server/src/routes/reveals.js` (`POST /api/reveals`), updating `existing.metrics` for an existing pair does not clear `existing.aiStory` if a member uploads Tier 2 history afterward.
- **Unmatched legacy compare redirect:** `client/src/pages/AuthCallbackPage.jsx` falls back to `/compare/:compareWith/:shareId` when `compareWith` is present, which has no route in `client/src/App.jsx`.
- **Legacy naming:** `client/src/pages/SharePage.jsx` displays `TasteMatch` in the page heading instead of `TasteParty`.
- **AI story live test pending:** `server/src/services/llm.js` and `POST /api/reveals/:revealId/story` have not been tested end-to-end against live Spotify/Gemini credentials yet.

## What's Next

1. **Build Step 7 (Share):** Add dual opt-in endpoints, public reveal route with Open Graph tags, and downloadable duo card image via `html-to-image`.
2. **Final fixes & live QA:** Fix stale `aiStory` refresh on Tier 2 update, clean up legacy branding/route references, and test end-to-end.
3. **Git:** Push local commits and reach 30+ additional commits on `origin/main`.
