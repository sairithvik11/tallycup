import express from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import QRCode from 'qrcode';
import Card from '../models/Card.js';
import Staff from '../models/Staff.js';
import Visit from '../models/Visit.js';
import { requireOwner } from '../middleware/auth.js';
import {
  cleanText,
  getBaseUrl,
  isValidPin,
  parseStampsNeeded,
} from '../utils/validation.js';

const router = express.Router();

// All cafe dashboard routes require owner login
router.use(requireOwner);

// GET /api/cafe/dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const cafeId = req.cafe._id;
    const [customers, visits, rewards] = await Promise.all([
      Card.countDocuments({ cafeId }),
      Visit.countDocuments({ cafeId, type: 'stamp' }),
      Visit.countDocuments({ cafeId, type: 'redeem' }),
    ]);

    return res.json({
      cafe: req.cafe.toPublicJSON(),
      stats: { customers, visits, rewards },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/cafe/customers — Customer names and details for the owner dashboard
router.get('/customers', async (req, res, next) => {
  try {
    const cards = await Card.find({ cafeId: req.cafe._id })
      .select('name phone stamps totalVisits totalRewards lastStampedAt createdAt')
      .sort({ lastStampedAt: -1, createdAt: -1 })
      .lean();

    const customers = cards.map((c) => ({
      id: String(c._id),
      name: c.name,
      phone: c.phone,
      stamps: c.stamps,
      totalVisits: c.totalVisits,
      totalRewards: c.totalRewards,
      lastStampedAt: c.lastStampedAt,
      createdAt: c.createdAt,
    }));

    return res.json({ customers });
  } catch (err) {
    return next(err);
  }
});

// GET /api/cafe/staff-activity — Count of stamps & rewards marked by each staff member
router.get('/staff-activity', async (req, res, next) => {
  try {
    const rows = await Visit.aggregate([
      { $match: { cafeId: req.cafe._id } },
      {
        $project: {
          type: 1,
          createdAt: 1,
          staffName: {
            $cond: [
              {
                $or: [
                  { $eq: ['$staffName', null] },
                  { $eq: ['$staffName', ''] },
                ],
              },
              'Staff',
              '$staffName',
            ],
          },
        },
      },
      {
        $group: {
          _id: '$staffName',
          stampsMarked: {
            $sum: { $cond: [{ $eq: ['$type', 'stamp'] }, 1, 0] },
          },
          rewardsRedeemed: {
            $sum: { $cond: [{ $eq: ['$type', 'redeem'] }, 1, 0] },
          },
          lastActionAt: { $max: '$createdAt' },
        },
      },
      {
        $project: {
          _id: 0,
          name: '$_id',
          stampsMarked: 1,
          rewardsRedeemed: 1,
          totalMarked: { $add: ['$stampsMarked', '$rewardsRedeemed'] },
          lastActionAt: 1,
        },
      },
      { $sort: { totalMarked: -1, lastActionAt: -1 } },
    ]);

    return res.json({ staff: rows });
  } catch (err) {
    return next(err);
  }
});

// GET /api/cafe/staff — List staff login accounts for this cafe
router.get('/staff', async (req, res, next) => {
  try {
    const members = await Staff.find({ cafeId: req.cafe._id })
      .sort({ createdAt: -1 })
      .lean();
    const baseUrl = getBaseUrl(req);
    return res.json({
      staffLoginUrl: `${baseUrl}/staff-login/${req.cafe.slug}`,
      staff: members.map((m) => ({
        id: String(m._id),
        name: m.name,
        username: m.username,
        active: m.active,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/cafe/staff — Owner creates a staff login account
router.post('/staff', async (req, res, next) => {
  try {
    const name = cleanText(req.body?.name);
    const username = cleanText(req.body?.username).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: 'Staff name must be between 2 and 60 characters.' });
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3–30 characters (letters, numbers, dot, underscore, or dash).',
      });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ error: 'Staff password must be at least 6 characters.' });
    }

    const existing = await Staff.findOne({ cafeId: req.cafe._id, username }).select('_id');
    if (existing) {
      return res.status(409).json({ error: 'That username is already used by another staff member.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const member = await Staff.create({
      cafeId: req.cafe._id,
      name,
      username,
      passwordHash,
      active: true,
    });

    return res.status(201).json({ staff: member.toPublicJSON() });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'That username is already used by another staff member.' });
    }
    return next(err);
  }
});

// DELETE /api/cafe/staff/:id — Owner removes a staff login account
router.delete('/staff/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: 'Staff account not found.' });
    }
    const deleted = await Staff.findOneAndDelete({ _id: id, cafeId: req.cafe._id });
    if (!deleted) {
      return res.status(404).json({ error: 'Staff account not found.' });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/cafe/settings
router.put('/settings', async (req, res, next) => {
  try {
    const cafe = req.cafe;
    const name = cleanText(req.body?.name);
    const rewardText = cleanText(req.body?.rewardText);
    const stampsNeeded = parseStampsNeeded(req.body?.stampsNeeded);
    const pinRaw = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Cafe name must be between 2 and 80 characters.' });
    }
    if (rewardText.length < 2 || rewardText.length > 120) {
      return res.status(400).json({ error: 'Reward must be between 2 and 120 characters.' });
    }
    if (stampsNeeded === null) {
      return res.status(400).json({ error: 'Stamps needed must be a whole number from 3 to 20.' });
    }

    cafe.name = name;
    cafe.rewardText = rewardText;
    cafe.stampsNeeded = stampsNeeded;

    if (pinRaw !== '') {
      if (!isValidPin(pinRaw)) {
        return res.status(400).json({ error: 'New staff PIN must be exactly 6 digits.' });
      }
      cafe.pinHash = await bcrypt.hash(pinRaw, 10);
    }

    await cafe.save();
    return res.json({ cafe: cafe.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

// GET /api/cafe/join-qr
router.get('/join-qr', async (req, res, next) => {
  try {
    const baseUrl = getBaseUrl(req);
    const joinUrl = `${baseUrl}/join/${req.cafe.slug}`;
    const qrDataUrl = await QRCode.toDataURL(joinUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#241914',
        light: '#ffffff',
      },
    });

    return res.json({
      joinUrl,
      qrDataUrl,
      cafeName: req.cafe.name,
      rewardText: req.cafe.rewardText,
      stampsNeeded: req.cafe.stampsNeeded,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
