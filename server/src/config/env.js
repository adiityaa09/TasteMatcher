import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env if present, otherwise fall back to project root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  spotifyClientId: process.env.SPOTIFY_CLIENT_ID || '',
  spotifyClientSecret: process.env.SPOTIFY_CLIENT_SECRET || '',
  spotifyRedirectUri: (
    process.env.SPOTIFY_REDIRECT_URI || 'http://127.0.0.1:5000/auth/callback'
  ).trim(),
  mongodbUri: process.env.MONGODB_URI || '',
  llmApiKey: process.env.LLM_API_KEY || '',
  clientUrl: (process.env.CLIENT_URL || 'http://127.0.0.1:5173').trim().replace(/\/+$/, ''),
};

export function assertSpotifyEnv() {
  if (!env.spotifyClientId || !env.spotifyClientSecret || !env.spotifyRedirectUri) {
    throw new Error('Missing Spotify environment variables (SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI).');
  }
}
