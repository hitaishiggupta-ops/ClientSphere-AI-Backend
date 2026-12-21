const bcrypt = require('bcryptjs');
const { User } = require('../models');
const {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../middleware/auth');
const apiResponse = require('../utils/apiResponse');
const crypto = require('crypto');
const env = require('../config/env');
const { sendEmail } = require('../services/email.service');

const RESET_TOKEN_MINUTES = 30;

async function register(req, res, next) {
  try {
    const { name, email, password, timezone, phone } = req.body;
    const normalized = email.trim().toLowerCase();
    const existing = await User.findOne({ where: { email: normalized } });
    if (existing) {
      return apiResponse.error(res, 'Email already registered', 409, 'CONFLICT');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: normalized,
      passwordHash,
      role: 'manager',
      timezone: timezone || 'Asia/Kolkata',
      phone: phone || null,
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    await user.update({ refreshTokenHash: hashToken(refreshToken) });

    return apiResponse.created(res, {
      user: user.toJSON(),
      tokens: { accessToken, refreshToken, expiresIn: '15m' },
    }, 'Registered successfully');
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.scope('withPassword').findOne({
      where: { email: email.trim().toLowerCase() },
    });

    if (!user || !user.isActive) {
      return apiResponse.error(res, 'Invalid email or password', 401, 'UNAUTHORIZED');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return apiResponse.error(res, 'Invalid email or password', 401, 'UNAUTHORIZED');
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    await user.update({
      lastLoginAt: new Date(),
      refreshTokenHash: hashToken(refreshToken),
    });

    return apiResponse.success(res, {
      user: user.toJSON(),
      tokens: { accessToken, refreshToken, expiresIn: '15m' },
    }, 'Signed in successfully');
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      return apiResponse.error(res, 'Invalid or expired refresh token', 401, 'UNAUTHORIZED');
    }

    const user = await User.scope('withPassword').findByPk(payload.sub);
    if (!user || !user.isActive) {
      return apiResponse.error(res, 'User not found or inactive', 401, 'UNAUTHORIZED');
    }

    if (Number(payload.tokenVersion ?? 0) !== Number(user.tokenVersion ?? 0)) {
      return apiResponse.error(res, 'Refresh token revoked', 401, 'TOKEN_REVOKED');
    }

    if (!user.refreshTokenHash || user.refreshTokenHash !== hashToken(refreshToken)) {
      return apiResponse.error(res, 'Refresh token mismatch', 401, 'TOKEN_REVOKED');
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    await user.update({ refreshTokenHash: hashToken(newRefreshToken) });

    return apiResponse.success(res, {
      user: user.toJSON(),
      tokens: { accessToken: newAccessToken, refreshToken: newRefreshToken, expiresIn: '15m' },
    }, 'Token refreshed');
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    // Bump tokenVersion to invalidate all existing access & refresh tokens
    await req.user.update({
      tokenVersion: Number(req.user.tokenVersion || 0) + 1,
      refreshTokenHash: null,
    });
    return apiResponse.success(res, null, 'Signed out and tokens revoked');
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return apiResponse.success(res, req.user.toJSON());
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.scope('withPassword').findByPk(req.user.id);
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return apiResponse.error(res, 'Current password is incorrect', 401, 'UNAUTHORIZED');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await user.update({
      passwordHash,
      tokenVersion: Number(user.tokenVersion || 0) + 1,
      refreshTokenHash: null,
    });

    return apiResponse.success(res, null, 'Password updated; please sign in again');
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const user = await User.findOne({ where: { email: req.body.email.trim().toLowerCase() } });
    const generic = 'If this email is registered, a reset link has been sent';

    // Same answer whether or not the email exists, so nobody can probe for accounts
    if (!user || !user.isActive) return apiResponse.success(res, null, generic);

    const rawToken = crypto.randomBytes(32).toString('hex');
    await user.update({
      resetTokenHash: hashToken(rawToken),
      resetTokenExpiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000),
    });

    const link = `${env.appUrl}/reset-password?token=${rawToken}`;
    await sendEmail({
      to: user.email,
      subject: 'Reset your ClientSphere AI password',
      text: `Use this link within ${RESET_TOKEN_MINUTES} minutes to set a new password: ${link}`,
    });

    // The raw token is returned only in automated tests, never in development or production
    return apiResponse.success(res, env.isTest ? { resetToken: rawToken } : null, generic);
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const user = await User.scope('withPassword').findOne({
      where: { resetTokenHash: hashToken(req.body.token) },
    });
    if (!user || !user.resetTokenExpiresAt || new Date(user.resetTokenExpiresAt) < new Date()) {
      return apiResponse.error(res, 'Reset link is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    await user.update({
      passwordHash: await bcrypt.hash(req.body.newPassword, 10),
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      tokenVersion: Number(user.tokenVersion || 0) + 1,
      refreshTokenHash: null,
    });

    return apiResponse.success(res, null, 'Password reset; please sign in with the new password');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  forgotPassword,
  resetPassword,
  register,
  login,
  refresh,
  logout,
  me,
  changePassword,
};
