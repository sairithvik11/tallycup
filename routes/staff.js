import express from 'express';
import bcrypt from 'bcryptjs';
import Cafe from '../models/Cafe.js';
import Card from '../models/Card.js';
import Visit from '../models/Visit.js';
import { getAuthenticatedStaff } from '../middleware/auth.js';
import { pinLimiter } from '../middleware/rateLimit.js';
import { cleanText, isValidPin } from '../utils/validation.js';

const router = express.Router();

const TOKEN_RE = /^[A-Za-z0-9_-]{20,80}$/;
export const ONE_HOUR_MS = 60 * 60 * 1000;

function maskPhone(phone) {
  if (!phone || phone.length < 4) return '••••';
  return `${'•'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}

function buildStaffPayload(card, cafe) {
  const now = Date.now();
  const isFull = card.stamps >= cafe.stampsNeeded;
  const remaining = Math.max(0, cafe.stampsNeeded - Math.min(card.stamps, cafe.stampsNeeded));
  let minutesUntilNextStamp = 0;
  if (card.lastStampedAt) {
    const elapsed = now - new Date(card.lastStampedAt).getTime();
    if (elapsed < ONE_HOUR_MS) {
      minutesUntilNextStamp = Math.max(1, Math.ceil((ONE_HOUR_MS - elapsed) / 60000));
    }
  }
  const canStamp = !isFull && minutesUntilNextStamp === 0;

  return {
    cardToken: card.cardToken,
    name: card.name,
    phoneMasked: maskPhone(card.phone),
    stamps: card.stamps,
    stampsNeeded: cafe.stampsNeeded,
    remaining,
    isFull,
    canStamp,
    minutesUntilNextStamp,
    totalVisits: card.totalVisits,
    totalRewards: card.totalRewards,
    cafeName: cafe.name,
    cafeSlug: cafe.slug,
    rewardText: cafe.rewardText,
  };
}

async function authorizeStaffAction(req, res) {
  const token = cleanText(req.params.token);
  if (!TOKEN_RE.test(token)) {
    res.status(404).json({ error: 'Stamp card not found.' });
    return null;
  }

  const card = await Card.findOne({ cardToken: token });
  if (!card) {
    res.status(404).json({ error: 'Stamp card not found.' });
    return null;
  }

  // Path 1: Logged-in staff account (no PIN needed!)
  const loggedInStaff = await getAuthenticatedStaff(req);
  if (loggedInStaff) {
    if (String(loggedInStaff.cafeId) !== String(card.cafeId)) {
      res.status(403).json({ error: 'This card belongs to a different cafe.' });
      return null;
    }
    const cafe = await Cafe.findById(card.cafeId).select('name slug rewardText stampsNeeded');
    if (!cafe) {
      res.status(404).json({ error: 'Cafe not found for this card.' });
      return null;
    }
    return {
      card,
      cafe,
      staffName: loggedInStaff.name,
      staffId: loggedInStaff._id,
    };
  }

  // Path 2: Shared 6-digit staff PIN (original flow stays 100% supported)
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (!isValidPin(pin)) {
    res.status(400).json({ error: 'Please enter the 6-digit staff PIN.' });
    return null;
  }

  const cafe = await Cafe.findById(card.cafeId).select('+pinHash');
  if (!cafe) {
    res.status(404).json({ error: 'Cafe not found for this card.' });
    return null;
  }

  const pinValid = await bcrypt.compare(pin, cafe.pinHash);
  if (!pinValid) {
    res.status(401).json({ error: 'Wrong staff PIN. Please try again.' });
    return null;
  }

  return {
    card,
    cafe,
    staffName: cleanText(req.body?.staffName).slice(0, 60) || 'Staff',
    staffId: null,
  };
}

// GET /api/staff/cards/:token — Card summary for the staff scan screen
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

    const loggedInStaff = await getAuthenticatedStaff(req);
    const staffSession =
      loggedInStaff && String(loggedInStaff.cafeId) === String(cafe._id)
        ? loggedInStaff.toPublicJSON()
        : null;

    return res.json({
      card: buildStaffPayload(card, cafe),
      staffSession,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/staff/cards/:token/stamp — Atomic +1 stamp (max 1 per hour)
router.post('/cards/:token/stamp', pinLimiter, async (req, res, next) => {
  try {
    const auth = await authorizeStaffAction(req, res);
    if (!auth) return;

    const { card, cafe, staffName, staffId } = auth;
    const now = new Date();
    const cutoff = new Date(now.getTime() - ONE_HOUR_MS);

    // Atomic conditional update prevents double taps from counting twice
    const updated = await Card.findOneAndUpdate(
      {
        _id: card._id,
        stamps: { $lt: cafe.stampsNeeded },
        $or: [{ lastStampedAt: null }, { lastStampedAt: { $lte: cutoff } }],
      },
      {
        $inc: { stamps: 1, totalVisits: 1 },
        $set: { lastStampedAt: now },
      },
      { new: true }
    );

    if (!updated) {
      const latest = await Card.findById(card._id);
      if (latest && latest.stamps >= cafe.stampsNeeded) {
        return res.status(409).json({
          error: 'This card is already full. Redeem the reward to restart at zero.',
          card: buildStaffPayload(latest, cafe),
        });
      }
      const payload = latest ? buildStaffPayload(latest, cafe) : null;
      const mins = payload?.minutesUntilNextStamp || 60;
      return res.status(429).json({
        error: `Already stamped recently. Please wait ${mins} ${mins === 1 ? 'minute' : 'minutes'} before adding another stamp.`,
        card: payload,
      });
    }

    await Visit.create({
      cafeId: cafe._id,
      cardId: updated._id,
      type: 'stamp',
      staffName,
      staffId,
    });

    const isNowFull = updated.stamps >= cafe.stampsNeeded;
    return res.json({
      message: isNowFull
        ? `Stamp added! Card is full (${updated.stamps}/${cafe.stampsNeeded}) — ready to redeem!`
        : `Stamp added! Now ${updated.stamps}/${cafe.stampsNeeded}.`,
      card: buildStaffPayload(updated, cafe),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/staff/cards/:token/redeem — Atomic redeem & reset to 0 when full
router.post('/cards/:token/redeem', pinLimiter, async (req, res, next) => {
  try {
    const auth = await authorizeStaffAction(req, res);
    if (!auth) return;

    const { card, cafe, staffName, staffId } = auth;

    // Atomic conditional update prevents double-tap reward redemption
    const updated = await Card.findOneAndUpdate(
      {
        _id: card._id,
        stamps: { $gte: cafe.stampsNeeded },
      },
      {
        $set: { stamps: 0 },
        $inc: { totalRewards: 1 },
      },
      { new: true }
    );

    if (!updated) {
      const latest = await Card.findById(card._id);
      const payload = latest ? buildStaffPayload(latest, cafe) : null;
      const needed = payload?.remaining ?? cafe.stampsNeeded;
      return res.status(409).json({
        error: `Card is not full yet. ${needed} more ${needed === 1 ? 'stamp' : 'stamps'} needed to redeem.`,
        card: payload,
      });
    }

    await Visit.create({
      cafeId: cafe._id,
      cardId: updated._id,
      type: 'redeem',
      staffName,
      staffId,
    });

    return res.json({
      message: `Reward redeemed (${cafe.rewardText})! Card reset to 0/${cafe.stampsNeeded}.`,
      card: buildStaffPayload(updated, cafe),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
