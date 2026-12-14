const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const AUTH_COOKIE_NAME = 'socialconnect_token';
const CSRF_COOKIE_NAME = 'socialconnect_csrf';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable must be set in production.');
    }
    return 'dev-only-socialconnect-secret-change-in-production';
  }
  return secret;
}

function signAuthToken(userId) {
  return jwt.sign({ id: userId.toString() }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

function getCookieOptions(httpOnly = true) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

function setAuthCookies(res, userId) {
  const token = signAuthToken(userId);
  const csrfToken = crypto.randomBytes(24).toString('hex');
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(true));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(false));
  return csrfToken;
}

function ensureCsrfCookie(req, res) {
  if (!req.cookies || !req.cookies[CSRF_COOKIE_NAME]) {
    const csrfToken = crypto.randomBytes(24).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(false));
    return csrfToken;
  }
  return req.cookies[CSRF_COOKIE_NAME];
}

function clearAuthCookies(res) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/'
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/'
  });
}

function verifyCsrf(req, _res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.get('origin');
  const host = req.get('host');
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      const allowedOrigins = (process.env.CLIENT_URL || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const sameHost = originUrl.host === host;
      const inAllowed = allowedOrigins.includes(origin);
      if (!sameHost && !inAllowed) {
        return next(new AppError('Invalid request origin', 403));
      }
    } catch {
      return next(new AppError('Malformed Origin header', 403));
    }
  }

  // Enforce double-submit CSRF token whenever a CSRF cookie is established on an authenticated session
  const hasAuthCookie = Boolean(req.cookies && req.cookies[AUTH_COOKIE_NAME]);
  const csrfCookie = req.cookies && req.cookies[CSRF_COOKIE_NAME];
  if (hasAuthCookie && csrfCookie) {
    const csrfHeader = req.get('x-csrf-token');
    if (!csrfHeader || csrfHeader !== csrfCookie) {
      return next(new AppError('Invalid or missing CSRF token', 403));
    }
  }

  return next();
}

const protect = asyncHandler(async (req, _res, next) => {
  const token = req.cookies ? req.cookies[AUTH_COOKIE_NAME] : null;
  if (!token) {
    return next(new AppError('Authentication required. Please log in.', 401));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return next(new AppError('Invalid or expired session. Please log in again.', 401));
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    return next(new AppError('User account no longer exists.', 401));
  }

  req.user = user;
  return next();
});

const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies ? req.cookies[AUTH_COOKIE_NAME] : null;
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id);
    req.user = user || null;
  } catch {
    req.user = null;
  }
  return next();
});

module.exports = {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  setAuthCookies,
  ensureCsrfCookie,
  clearAuthCookies,
  verifyCsrf,
  protect,
  optionalAuth
};
