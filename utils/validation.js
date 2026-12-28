import crypto from 'crypto';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PIN_RE = /^\d{6}$/;
const PHONE_RE = /^\d{10}$/;

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim()) && email.trim().length <= 160;
}

export function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

export function isValidPin(pin) {
  return typeof pin === 'string' && PIN_RE.test(pin);
}

export function isValidPhone(phone) {
  return typeof phone === 'string' && PHONE_RE.test(phone);
}

export function parseStampsNeeded(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 3 || n > 20) return null;
  return n;
}

export function generateSlug(name) {
  const base = cleanText(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'cafe';
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
}

export function getBaseUrl(req) {
  const configured = cleanText(process.env.APP_URL).replace(/\/+$/, '');
  if (configured) return configured;
  const proto = req.get('x-forwarded-proto')?.split(',')[0].trim() || req.protocol || 'http';
  const host = req.get('x-forwarded-host')?.split(',')[0].trim() || req.get('host');
  return `${proto}://${host}`;
}
