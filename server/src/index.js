import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';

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

app.listen(env.port, () => {
  console.log(`TasteMatch server running on port ${env.port}`);
});
