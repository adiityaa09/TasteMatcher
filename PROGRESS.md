# TasteParty Progress

## Step Status

1. **Snapshot** — **Done**
   - `server/src/services/spotify.js`, `server/src/models/Snapshot.js`, `server/src/routes/auth.js`, `server/src/routes/snapshots.js`
   - `client/src/api/snapshots.js`, `client/src/pages/AuthCallbackPage.jsx`, `client/src/pages/SharePage.jsx`, `client/src/utils/deleteTokens.js`

2. **Rooms** — **Done**
   - `server/src/models/Room.js`, `server/src/routes/rooms.js` (including `POST /api/rooms/:code/join-json`), `server/src/routes/auth.js`, `server/src/utils/ids.js`
   - `client/src/api/rooms.js`, `client/src/pages/HomePage.jsx`, `client/src/pages/RoomPage.jsx`, `client/src/components/JoinJsonCard.jsx`, `client/src/utils/roomTokens.js`

3. **Optional Listening-History Upload (Tier 2)** — **Done**
   - `client/src/utils/streamingHistoryParser.js`, `client/src/components/Tier2UploadCard.jsx`, `client/src/pages/RoomPage.jsx`
   - `server/src/routes/rooms.js` (`POST /api/rooms/:code/members/:memberId/tier2`)

4. **Reveal Engine** — **Done**
   - `server/src/services/compare.js`, `server/src/models/Reveal.js`, `server/src/routes/reveals.js` (`POST /api/reveals`, `GET /api/reveals/:revealId`)
   - `client/src/api/reveals.js`, `client/src/pages/RoomPage.jsx`

5. **AI Storyteller** — **Done**
   - `server/src/prompts/revealPrompts.js`, `server/src/services/llm.js`, `server/src/services/spotify.js` (`verifySpotifyTrack`), `server/src/routes/reveals.js` (`POST /api/reveals/:revealId/story`)
   - `client/src/api/reveals.js` (`generateRevealStoryApi`)

6. **Reveal UI** — **Done**
   - `client/src/pages/RevealPage.jsx`, `client/src/components/reveal/RevealStoryDeck.jsx`, `client/src/components/reveal/RevealProgressBar.jsx`, `client/src/components/reveal/RevealSlides.jsx`, `client/src/App.jsx` (`/room/:code/reveal/:revealId`)

7. **Share** — **Done**
   - `server/src/routes/reveals.js` (`POST /api/reveals/:revealId/share`, `GET /api/reveals/:revealId/public`), `server/src/routes/publicShare.js` (`GET /r/:revealId` Open Graph tags + redirect), `server/src/index.js`
   - `client/src/api/reveals.js`, `client/src/components/reveal/DuoShareCard.jsx` (`html-to-image` PNG export), `client/src/components/reveal/RevealSlides.jsx`, `client/src/components/reveal/RevealStoryDeck.jsx`, `client/src/pages/RevealPage.jsx`, `client/src/pages/PublicRevealPage.jsx`, `client/src/App.jsx`, `client/index.html`

## Known Bugs & Gaps

- **Stale AI story on Tier 2 refresh:** In `server/src/routes/reveals.js` (`POST /api/reveals`), updating `existing.metrics` for an existing pair does not clear `existing.aiStory` if a member uploads Tier 2 history afterward.
- **Unmatched legacy compare redirect:** `client/src/pages/AuthCallbackPage.jsx` falls back to `/compare/:compareWith/:shareId` when `compareWith` is present, which has no route in `client/src/App.jsx`.
- **Legacy naming:** `client/src/pages/SharePage.jsx` displays `TasteMatch` in the page heading instead of `TasteParty`.
- **Live end-to-end QA pending:** Flow across Steps 1–7 has not yet been tested live against MongoDB, Spotify OAuth, and Gemini API credentials.

## What's Next

1. **Optional Bug Fixes & Cleanup (if requested):** Clear stale `aiStory` on Tier 2 refresh, remove unused `/compare/:compareWith/:shareId` fallback, and update `SharePage.jsx` heading to `TasteParty`.
2. **Git:** Push commits to `origin/main` and continue with any additional polish/tests toward the 30+ commit target.
