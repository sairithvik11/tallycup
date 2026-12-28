import express from 'express';
import bcrypt from 'bcryptjs';
import Cafe from '../models/Cafe.js';
import Staff from '../models/Staff.js';
import Visit from '../models/Visit.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  clearStaffAuthCookie,
  requireStaff,
  setStaffAuthCookie,
  signStaffToken,
} from '../middleware/auth.js';
import { cleanText } from '../utils/validation.js';

const router = express.Router();

// GET /api/staff-auth/cafe/:slug — Public cafe name for the staff login page
router.get('/cafe/:slug', async (req, res, next) => {
  try {
    const slug = cleanText(req.params.slug).toLowerCase();
    const cafe = await Cafe.findOne({ slug }).select('name slug');
    if (!cafe) {
      return res.status(404).json({ error: 'Cafe not found. Ask your manager for the staff login link.' });
    }
    return res.json({ cafe: { name: cafe.name, slug: cafe.slug } });
  } catch (err) {
    return next(err);
  }
});

// POST /api/staff-auth/login — Staff login with cafe slug, username, and password
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const cafeSlug = cleanText(req.body?.cafeSlug).toLowerCase();
    const username = cleanText(req.body?.username).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!cafeSlug || !username || !password) {
      return res.status(400).json({ error: 'Please enter your username and password.' });
    }

    const cafe = await Cafe.findOne({ slug: cafeSlug }).select('_id name slug');
    if (!cafe) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const staff = await Staff.findOne({ cafeId: cafe._id, username, active: true }).select(
      '+passwordHash'
    );
    if (!staff) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const valid = await bcrypt.compare(password, staff.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = signStaffToken(staff._id, cafe._id);
    setStaffAuthCookie(req, res, token);

    return res.json({
      staff: {
        ...staff.toPublicJSON(),
        cafeName: cafe.name,
        cafeSlug: cafe.slug,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/staff-auth/logout
router.post('/logout', (_req, res) => {
  clearStaffAuthCookie(res);
  return res.json({ ok: true });
});

// GET /api/staff-auth/me
router.get('/me', requireStaff, (req, res) => {
  return res.json({
    staff: {
      ...req.staff.toPublicJSON(),
      cafeName: req.cafe.name,
      cafeSlug: req.cafe.slug,
    },
  });
});

// GET /api/staff-auth/my-stats — Personal counts for the logged-in staff member
router.get('/my-stats', requireStaff, async (req, res, next) => {
  try {
    const [stampsMarked, rewardsRedeemed] = await Promise.all([
      Visit.countDocuments({ cafeId: req.cafe._id, staffId: req.staff._id, type: 'stamp' }),
      Visit.countDocuments({ cafeId: req.cafe._id, staffId: req.staff._id, type: 'redeem' }),
    ]);

    return res.json({
      staff: {
        ...req.staff.toPublicJSON(),
        cafeName: req.cafe.name,
        cafeSlug: req.cafe.slug,
      },
      stats: {
        stampsMarked,
        rewardsRedeemed,
        totalMarked: stampsMarked + rewardsRedeemed,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
