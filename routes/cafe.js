import express from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import Card from '../models/Card.js';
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
