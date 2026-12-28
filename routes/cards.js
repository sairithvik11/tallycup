import crypto from 'crypto';
import express from 'express';
import QRCode from 'qrcode';
import Cafe from '../models/Cafe.js';
import Card from '../models/Card.js';
import { cleanText, getBaseUrl, isValidPhone } from '../utils/validation.js';

const router = express.Router();

const TOKEN_RE = /^[A-Za-z0-9_-]{20,80}$/;

function maskPhone(phone) {
  if (!phone || phone.length < 4) return '••••';
  return `${'•'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}

// GET /api/join/:slug — Public cafe info for the join page
router.get('/join/:slug', async (req, res, next) => {
  try {
    const slug = cleanText(req.params.slug).toLowerCase();
    const cafe = await Cafe.findOne({ slug }).select('name slug rewardText stampsNeeded');
    if (!cafe) {
      return res.status(404).json({ error: 'Cafe not found. Please check the QR code.' });
    }

    return res.json({
      cafe: {
        name: cafe.name,
        slug: cafe.slug,
        rewardText: cafe.rewardText,
        stampsNeeded: cafe.stampsNeeded,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/join/:slug — Create a new customer stamp card
router.post('/join/:slug', async (req, res, next) => {
  try {
    const slug = cleanText(req.params.slug).toLowerCase();
    const name = cleanText(req.body?.name);
    const phone = cleanText(req.body?.phone);

    if (name.length < 1 || name.length > 80) {
      return res.status(400).json({ error: 'Please enter your name (1 to 80 characters).' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
    }

    const cafe = await Cafe.findOne({ slug }).select('_id name slug rewardText stampsNeeded');
    if (!cafe) {
      return res.status(404).json({ error: 'Cafe not found. Please check the QR code.' });
    }

    // Never return an existing card just because someone typed the phone number
    const existing = await Card.findOne({ cafeId: cafe._id, phone }).select('_id');
    if (existing) {
      return res.status(409).json({
        error:
          'A stamp card is already registered with this phone number at this cafe. Open your saved card on your phone or ask staff for help.',
      });
    }

    const cardToken = crypto.randomBytes(24).toString('base64url');
    const card = await Card.create({
      cafeId: cafe._id,
      name,
      phone,
      cardToken,
      stamps: 0,
      totalVisits: 0,
      totalRewards: 0,
      lastStampedAt: null,
    });

    return res.status(201).json({
      card: {
        cardToken: card.cardToken,
        name: card.name,
        phoneMasked: maskPhone(card.phone),
        stamps: card.stamps,
        stampsNeeded: cafe.stampsNeeded,
        remaining: cafe.stampsNeeded,
        isFull: false,
        totalVisits: card.totalVisits,
        totalRewards: card.totalRewards,
        cafeName: cafe.name,
        cafeSlug: cafe.slug,
        rewardText: cafe.rewardText,
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error:
          'A stamp card is already registered with this phone number at this cafe. Open your saved card on your phone or ask staff for help.',
      });
    }
    return next(err);
  }
});

// GET /api/cards/:token — Load a customer's card and personal QR code
router.get('/cards/:token', async (req, res, next) => {
  try {
    const token = cleanText(req.params.token);
    if (!TOKEN_RE.test(token)) {
      return res.status(404).json({ error: 'Stamp card not found.' });
    }

    const card = await Card.findOne({ cardToken: token });
    if (!card) {
      return res.status(404).json({ error: 'Stamp card not found.' });
    }

    const cafe = await Cafe.findById(card.cafeId).select('name slug rewardText stampsNeeded');
    if (!cafe) {
      return res.status(404).json({ error: 'Cafe not found for this card.' });
    }

    const clampedStamps = Math.min(card.stamps, cafe.stampsNeeded);
    const remaining = Math.max(0, cafe.stampsNeeded - clampedStamps);
    const isFull = card.stamps >= cafe.stampsNeeded;

    const baseUrl = getBaseUrl(req);
    const staffUrl = `${baseUrl}/staff/${card.cardToken}`;
    const qrDataUrl = await QRCode.toDataURL(staffUrl, {
      width: 440,
      margin: 2,
      color: {
        dark: '#241914',
        light: '#ffffff',
      },
    });

    return res.json({
      card: {
        cardToken: card.cardToken,
        name: card.name,
        phoneMasked: maskPhone(card.phone),
        stamps: card.stamps,
        stampsNeeded: cafe.stampsNeeded,
        remaining,
        isFull,
        totalVisits: card.totalVisits,
        totalRewards: card.totalRewards,
        lastStampedAt: card.lastStampedAt,
        cafeName: cafe.name,
        cafeSlug: cafe.slug,
        rewardText: cafe.rewardText,
        staffUrl,
        qrDataUrl,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
