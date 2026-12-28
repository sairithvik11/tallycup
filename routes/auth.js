import express from 'express';
import bcrypt from 'bcryptjs';
import Cafe from '../models/Cafe.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  clearAuthCookie,
  requireOwner,
  setAuthCookie,
  signOwnerToken,
} from '../middleware/auth.js';
import {
  cleanText,
  generateSlug,
  isValidEmail,
  isValidPassword,
  isValidPin,
  parseStampsNeeded,
} from '../utils/validation.js';

const router = express.Router();

// POST /api/auth/signup
router.post('/signup', authLimiter, async (req, res, next) => {
  try {
    const email = cleanText(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = cleanText(req.body?.name);
    const rewardText = cleanText(req.body?.rewardText);
    const stampsNeeded = parseStampsNeeded(req.body?.stampsNeeded);
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Cafe name must be between 2 and 80 characters.' });
    }
    if (rewardText.length < 2 || rewardText.length > 120) {
      return res.status(400).json({ error: 'Reward must be between 2 and 120 characters.' });
    }
    if (stampsNeeded === null) {
      return res.status(400).json({ error: 'Stamps needed must be a whole number from 3 to 20.' });
    }
    if (!isValidPin(pin)) {
      return res.status(400).json({ error: 'Staff PIN must be exactly 6 digits.' });
    }

    const existing = await Cafe.findOne({ email }).select('_id');
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const [passwordHash, pinHash] = await Promise.all([
      bcrypt.hash(password, 10),
      bcrypt.hash(pin, 10),
    ]);

    let slug = generateSlug(name);
    while (await Cafe.exists({ slug })) {
      slug = generateSlug(name);
    }

    const cafe = await Cafe.create({
      email,
      passwordHash,
      name,
      slug,
      rewardText,
      stampsNeeded,
      pinHash,
    });

    const token = signOwnerToken(cafe._id);
    setAuthCookie(req, res, token);

    return res.status(201).json({ cafe: cafe.toPublicJSON() });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    return next(err);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const email = cleanText(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter your email and password.' });
    }

    const cafe = await Cafe.findOne({ email }).select('+passwordHash');
    if (!cafe) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, cafe.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signOwnerToken(cafe._id);
    setAuthCookie(req, res, token);

    return res.json({ cafe: cafe.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireOwner, (req, res) => {
  return res.json({ cafe: req.cafe.toPublicJSON() });
});

export default router;
