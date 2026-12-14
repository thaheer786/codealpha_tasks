const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeText } = require('../utils/sanitize');
const { setAuthCookies, ensureCsrfCookie, clearAuthCookies } = require('../middleware/auth');
const { buildUserProfile } = require('../services/userService');

const register = asyncHandler(async (req, res, next) => {
  const fullName = sanitizeText(req.body.fullName);
  const username = sanitizeText(req.body.username).toLowerCase();
  const email = sanitizeText(req.body.email).toLowerCase();
  const { password } = req.body;

  const [existingEmail, existingUsername] = await Promise.all([
    User.findOne({ email }).lean(),
    User.findOne({ username }).lean()
  ]);

  if (existingEmail) {
    return next(new AppError('An account with this email address already exists.', 409));
  }
  if (existingUsername) {
    return next(new AppError('This username is already taken.', 409));
  }

  const user = await User.create({
    fullName,
    username,
    email,
    password
  });

  setAuthCookies(res, user._id);
  const profile = await buildUserProfile(user, user._id);

  return res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    user: profile
  });
});

const login = asyncHandler(async (req, res, next) => {
  const rawIdentifier = req.body.identifier || req.body.email || req.body.username || '';
  const identifier = sanitizeText(rawIdentifier).toLowerCase();
  const { password } = req.body;

  if (!identifier || !password) {
    return next(new AppError('Email or username and password are required.', 400));
  }

  const query = identifier.includes('@') ? { email: identifier } : { username: identifier };
  const user = await User.findOne(query).select('+password');

  if (!user) {
    return next(new AppError('Invalid credentials. Please check your details and try again.', 401));
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    return next(new AppError('Invalid credentials. Please check your details and try again.', 401));
  }

  setAuthCookies(res, user._id);
  const profile = await buildUserProfile(user, user._id);

  return res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    user: profile
  });
});

const logout = asyncHandler(async (_req, res) => {
  clearAuthCookies(res);
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.'
  });
});

const getMe = asyncHandler(async (req, res) => {
  ensureCsrfCookie(req, res);
  const profile = await buildUserProfile(req.user, req.user._id);
  return res.status(200).json({
    success: true,
    user: profile
  });
});

const getCsrfToken = asyncHandler(async (req, res) => {
  const csrfToken = ensureCsrfCookie(req, res);
  return res.status(200).json({
    success: true,
    csrfToken
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  getCsrfToken
};
