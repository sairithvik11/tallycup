import jwt from 'jsonwebtoken';
import Cafe from '../models/Cafe.js';
import Staff from '../models/Staff.js';

export const COOKIE_NAME = 'tc_token';
export const STAFF_COOKIE_NAME = 'tc_staff_token';
const TOKEN_TTL = '7d';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.includes('replace-with')) {
    throw new Error('JWT_SECRET is not configured in environment variables.');
  }
  return secret;
}

export function signOwnerToken(cafeId) {
  return jwt.sign({ cafeId: String(cafeId), role: 'owner' }, getJwtSecret(), { expiresIn: TOKEN_TTL });
}

export function signStaffToken(staffId, cafeId) {
  return jwt.sign(
    { staffId: String(staffId), cafeId: String(cafeId), role: 'staff' },
    getJwtSecret(),
    { expiresIn: TOKEN_TTL }
  );
}

export function setAuthCookie(req, res, token) {
  const isHttps = req.secure || req.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function setStaffAuthCookie(req, res, token) {
  const isHttps = req.secure || req.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';
  res.cookie(STAFF_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export function clearStaffAuthCookie(res) {
  res.clearCookie(STAFF_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

export async function getAuthenticatedStaff(req) {
  const token = req.cookies?.[STAFF_COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getJwtSecret());
    if (payload?.role !== 'staff' || !payload?.staffId || !payload?.cafeId) return null;
    const staff = await Staff.findOne({
      _id: payload.staffId,
      cafeId: payload.cafeId,
      active: true,
    });
    return staff || null;
  } catch {
    return null;
  }
}

export async function requireStaff(req, res, next) {
  try {
    const staff = await getAuthenticatedStaff(req);
    if (!staff) {
      clearStaffAuthCookie(res);
      return res.status(401).json({ error: 'Please log in as staff to continue.' });
    }
    const cafe = await Cafe.findById(staff.cafeId).select('name slug rewardText stampsNeeded');
    if (!cafe) {
      clearStaffAuthCookie(res);
      return res.status(401).json({ error: 'Cafe not found for this staff account.' });
    }
    req.staff = staff;
    req.cafe = cafe;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function requireOwner(req, res, next) {
  try {
    let token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      const authHeader = req.get('authorization') || '';
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }

    if (!token) {
      return res.status(401).json({ error: 'Please log in to continue.' });
    }

    const payload = jwt.verify(token, getJwtSecret());
    if (!payload?.cafeId || payload.role === 'staff') {
      return res.status(401).json({ error: 'Invalid session. Please log in again.' });
    }

    const cafe = await Cafe.findById(payload.cafeId);
    if (!cafe) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Account not found. Please log in again.' });
    }

    req.cafe = cafe;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Session expired. Please log in again.' });
    }
    return next(err);
  }
}
