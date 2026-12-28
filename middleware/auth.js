import jwt from 'jsonwebtoken';
import Cafe from '../models/Cafe.js';

export const COOKIE_NAME = 'tc_token';
const TOKEN_TTL = '7d';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.includes('replace-with')) {
    throw new Error('JWT_SECRET is not configured in environment variables.');
  }
  return secret;
}

export function signOwnerToken(cafeId) {
  return jwt.sign({ cafeId: String(cafeId) }, getJwtSecret(), { expiresIn: TOKEN_TTL });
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

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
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
    if (!payload?.cafeId) {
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
