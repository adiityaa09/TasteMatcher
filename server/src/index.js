import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import snapshotRoutes from './routes/snapshots.js';
import roomRoutes from './routes/rooms.js';
import revealRoutes from './routes/reveals.js';
import publicShareRoutes from './routes/publicShare.js';

const app = express();

// Trust the first reverse proxy (Render/Railway) so express-rate-limit reads client IPs safely
app.set('trust proxy', 1);

app.use(
  cors({
    origin: env.clientUrl,
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type', 'x-host-token', 'x-member-token', 'x-delete-token'],
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'tasteparty-server' });
});

app.use('/auth', authRoutes);
app.use('/api/snapshots', snapshotRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/reveals', revealRoutes);
app.use('/r', publicShareRoutes);

async function startServer() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(`TasteMatch server running on port ${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
