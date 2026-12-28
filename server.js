import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import cafeRoutes from './routes/cafe.js';
import cardsRoutes from './routes/cards.js';
import staffRoutes from './routes/staff.js';
import staffAuthRoutes from './routes/staffAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  // Configure Express "trust proxy" accurately for hosting platforms (e.g. Render = 1)
  const rawTrustProxy = process.env.TRUST_PROXY;
  if (rawTrustProxy !== undefined && rawTrustProxy !== '') {
    const asNumber = Number(rawTrustProxy);
    if (!Number.isNaN(asNumber)) {
      app.set('trust proxy', asNumber);
    } else if (rawTrustProxy === 'true') {
      app.set('trust proxy', true);
    } else if (rawTrustProxy === 'false') {
      app.set('trust proxy', false);
    } else {
      app.set('trust proxy', rawTrustProxy);
    }
  } else if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Health endpoint used to verify server & database connection
  app.get('/api/health', (_req, res) => {
    const stateMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    const dbState = stateMap[mongoose.connection.readyState] || 'unknown';
    res.status(dbState === 'connected' ? 200 : 503).json({
      ok: dbState === 'connected',
      app: 'TallyCup',
      db: dbState,
    });
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/cafe', cafeRoutes);
  app.use('/api/staff-auth', staffAuthRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api', cardsRoutes);

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve built React app (single project, single deployment)
  const distDir = path.join(__dirname, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Generic error handler (never leaks stack traces to clients)
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    console.error('Server error:', err);
    return res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}

async function start() {
  const port = Number(process.env.PORT) || 3000;
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri || mongoUri.includes('<username>') || mongoUri.includes('<password>')) {
    console.warn(
      'MONGODB_URI is not configured yet. Create a .env file from .env.example with your MongoDB Atlas connection string.'
    );
  } else {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
      console.log('Connected to MongoDB Atlas.');
    } catch (err) {
      console.error('MongoDB connection failed:', err.message);
      process.exit(1);
    }
  }

  const app = createApp();
  app.listen(port, () => {
    console.log(`TallyCup server running at http://localhost:${port}`);
  });
}

// Only auto-start when executed directly (allows automated tests to import createApp)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  start();
}
