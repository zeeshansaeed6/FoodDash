// ============================================================
// Auth Router — Phone OTP, Google Login, Email Auth
// ============================================================
import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from '../db.js';
import { generateToken, requireAuth } from '../middleware/authMiddleware.js';
import { config } from '../config.js';
import { verifyGoogleIdToken } from '../googleAuth.js';
import { coinBalance } from '../pricing.js';

const router = express.Router();

const isString = (value) => typeof value === 'string';
const EMAIL_PATTERN = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

// Express 4 does not catch errors from async handlers, and an uncaught one stops the server
const asyncHandler = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// 0. Which sign-in methods the client should offer
router.get('/config', (req, res) => {
  res.json({
    success: true,
    demoMode: config.demoMode,
    phoneOtp: config.demoMode,
    googleClientId: config.googleClientId
  });
});

// 1. Send Phone OTP
router.post('/send-otp', (req, res) => {
  // No SMS provider is connected, so a real user could never receive the code
  if (!config.demoMode) {
    return res.status(503).json({ success: false, message: 'Phone sign-in is not available yet. Please use email.' });
  }

  const { phone } = req.body;
  if (!isString(phone) || phone.replace(/\D/g, '').length < 10) {
    return res.status(400).json({ success: false, message: 'Please provide a valid 10-digit mobile number' });
  }

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const otp = crypto.randomInt(1000, 10000).toString(); // 4-digit OTP
  db.saveOTP(cleanPhone, otp);

  console.log(`📱 [SMS Gateway Simulator] OTP for +91-${cleanPhone} is: ${otp}`);

  return res.json({
    success: true,
    message: `OTP sent successfully to +91-${cleanPhone}`,
    phone: cleanPhone,
    // Demo mode only (see the check above): stands in for the SMS
    devOtp: otp
  });
});

// 2. Verify Phone OTP & Sign In / Register
router.post('/verify-otp', (req, res) => {
  const { phone, otp, name } = req.body;
  if (!isString(phone) || !isString(otp) || (name && !isString(name))) {
    return res.status(400).json({ success: false, message: 'Phone number and OTP are required' });
  }

  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const isValid = db.verifyOTP(cleanPhone, otp.trim());

  if (!isValid) {
    return res.status(400).json({ success: false, message: 'Invalid or expired OTP. Please try again.' });
  }

  let user = db.findUserByPhone(cleanPhone);
  if (!user) {
    user = db.createUser({
      phone: cleanPhone,
      name: name || `Foodie +91${cleanPhone.slice(-4)}`,
      avatar: '🥑'
    });
  }

  const token = generateToken(user);
  return res.json({
    success: true,
    message: 'Signed in successfully!',
    token,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      avatar: user.avatar
    }
  });
});

// 3. Google Sign-In
router.post('/google', asyncHandler(async (req, res) => {
  if (!config.googleClientId) {
    return res.status(503).json({ success: false, message: 'Google sign-in is not set up. Please use email.' });
  }

  const { credential } = req.body;
  const profile = isString(credential) && await verifyGoogleIdToken(credential);
  if (!profile) {
    return res.status(401).json({ success: false, message: 'Google sign-in could not be verified' });
  }

  let user = db.findUserByGoogleId(profile.sub);
  if (!user) {
    const existing = db.findUserByEmail(profile.email);
    // Nobody has proved they own the email on a password or phone account, so do not merge into one
    if (existing) {
      return res.status(409).json({ success: false, message: 'This email already has an account. Sign in the way you did before.' });
    }
    user = db.createUser({
      email: profile.email,
      name: profile.name || profile.email.split('@')[0],
      googleId: profile.sub,
      avatar: '🧑‍🍳'
    });
  }

  const token = generateToken(user);
  return res.json({
    success: true,
    message: `Welcome, ${user.name}! Signed in via Google.`,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar
    }
  });
}));

// 4. Email & Password Registration
router.post('/register', asyncHandler(async (req, res) => {
  const { name, password } = req.body;
  const email = isString(req.body.email) ? req.body.email.trim() : '';
  if (!EMAIL_PATTERN.test(email) || !isString(password) || password.length < 6 || (name && !isString(name))) {
    return res.status(400).json({ success: false, message: 'A valid email and a password (min 6 chars) are required' });
  }

  const existing = db.findUserByEmail(email);
  if (existing) {
    return res.status(400).json({ success: false, message: 'An account with this email already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = db.createUser({
    name: name || email.split('@')[0],
    email,
    password: hashedPassword,
    avatar: '👨‍🍳'
  });

  const token = generateToken(user);
  return res.json({
    success: true,
    message: 'Account created successfully!',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar
    }
  });
}));

// 5. Email & Password Login
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!isString(email) || !isString(password)) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }

  const user = db.findUserByEmail(email);
  if (!user || !user.password) {
    return res.status(400).json({ success: false, message: 'Invalid email or password' });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(400).json({ success: false, message: 'Invalid email or password' });
  }

  const token = generateToken(user);
  return res.json({
    success: true,
    message: 'Logged in successfully!',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar
    }
  });
}));

// 6. Get Current Profile
router.get('/me', requireAuth, (req, res) => {
  res.json({
    success: true,
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      avatar: req.user.avatar,
      addresses: req.user.addresses || [],
      settings: req.user.settings || { vegOnly: false, notifications: true, smsUpdates: true, darkMode: true },
      favorites: req.user.favorites || [],
      dashCoins: coinBalance(req.user),
      prizes: req.user.prizes || {}
    }
  });
});

// 7. Update Profile (Name, Email, Phone, Avatar)
router.put('/profile', requireAuth, (req, res) => {
  const { name, email, phone, avatar } = req.body;
  if ([name, email, phone, avatar].some(value => value !== undefined && !isString(value))) {
    return res.status(400).json({ success: false, message: 'Profile fields must be text' });
  }
  const updates = {};
  if (name !== undefined) updates.name = name.trim();
  if (email !== undefined) updates.email = email.trim();
  if (phone !== undefined) updates.phone = phone.replace(/\D/g, '').slice(-10);
  if (avatar !== undefined) updates.avatar = avatar;

  // Email and phone identify an account at sign-in, so two accounts must not share one
  if (updates.email && !EMAIL_PATTERN.test(updates.email)) {
    return res.status(400).json({ success: false, message: 'Please provide a valid email' });
  }
  const owners = [
    updates.email && db.findUserByEmail(updates.email),
    updates.phone && db.findUserByPhone(updates.phone)
  ];
  if (owners.some(owner => owner && owner.id !== req.user.id)) {
    return res.status(409).json({ success: false, message: 'Another account already uses this email or phone number' });
  }

  const updated = db.updateUser(req.user.id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  return res.json({
    success: true,
    message: 'Profile updated successfully!',
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      avatar: updated.avatar,
      addresses: updated.addresses || [],
      settings: updated.settings || {},
      favorites: updated.favorites || []
    }
  });
});

// 8. Add Saved Address
router.post('/addresses', requireAuth, (req, res) => {
  const { label, houseNo, street, area, city, pincode, landmark, phone, isDefault } = req.body;
  if (!houseNo && !street && !area) {
    return res.status(400).json({ success: false, message: 'Please provide complete address details' });
  }

  const newAddress = db.addAddress(req.user.id, {
    label: label || 'Home',
    houseNo,
    street,
    area,
    city: city || 'Bangalore',
    pincode,
    landmark,
    phone: phone || req.user.phone,
    isDefault
  });

  if (!newAddress) {
    return res.status(500).json({ success: false, message: 'Failed to save address' });
  }

  const updatedUser = db.findUserById(req.user.id);
  return res.status(201).json({
    success: true,
    message: 'Address saved successfully!',
    address: newAddress,
    addresses: updatedUser.addresses
  });
});

// 9. Update Saved Address
router.put('/addresses/:id', requireAuth, (req, res) => {
  const updated = db.updateAddress(req.user.id, req.params.id, req.body);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Address not found' });
  }

  const updatedUser = db.findUserById(req.user.id);
  return res.json({
    success: true,
    message: 'Address updated successfully!',
    address: updated,
    addresses: updatedUser.addresses
  });
});

// 10. Delete Saved Address
router.delete('/addresses/:id', requireAuth, (req, res) => {
  const ok = db.deleteAddress(req.user.id, req.params.id);
  if (!ok) {
    return res.status(404).json({ success: false, message: 'Address not found' });
  }

  const updatedUser = db.findUserById(req.user.id);
  return res.json({
    success: true,
    message: 'Address removed successfully',
    addresses: updatedUser.addresses
  });
});

// 11. Update User Settings & Preferences
router.put('/settings', requireAuth, (req, res) => {
  const updatedSettings = db.updateSettings(req.user.id, req.body);
  return res.json({
    success: true,
    message: 'Preferences saved!',
    settings: updatedSettings
  });
});

// 12. Logout
router.post('/logout', (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

export default router;
