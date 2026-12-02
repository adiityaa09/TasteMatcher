import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import snapshotRoutes from './routes/snapshots.js';

const app = express();

app.use(
  cors({
    origin: env.clientUrl,
    methods: ['GET', 'POST', 'DELETE'],
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'tastematch-server' });
});

app.use('/auth', authRoutes);
app.use('/api/snapshots', snapshotRoutes);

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
