# TasteMatch

A simple full-stack Spotify Wrapped-style app built with React (Vite + Tailwind CSS), Node.js (Express), and MongoDB.

## Folder Structure

```
TasteMatch/
├── client/                 # React + Vite + Tailwind CSS + React Router
├── server/                 # Node.js + Express + Mongoose
├── .env                    # Root environment variables (gitignored)
└── README.md
```

## Local Setup

1. **Configure Environment Variables**
   - Copy `server/.env.example` into root `.env` (or `server/.env`) and fill in your credentials.
   - Copy `client/.env.example` to `client/.env`.
   - Important: Spotify requires `127.0.0.1` instead of `localhost` for local loopback OAuth redirect URIs (`http://127.0.0.1:5000/auth/callback`). Open the frontend at `http://127.0.0.1:5173`.

2. **Install Dependencies**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

3. **Run Locally**
   - Terminal 1 (Backend): `cd server && npm run dev`
   - Terminal 2 (Frontend): `cd client && npm run dev`
