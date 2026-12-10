const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { OAuth2Client } = require('google-auth-library');
const axios = require('axios');
const { query } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '12h';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '961412708536-r7d1390rqd66hrnkgq9dctb58ur5rnh0.apps.googleusercontent.com';
const INITIAL_SUPER_ADMIN_EMAIL = (process.env.INITIAL_SUPER_ADMIN_EMAIL || 'cremojo.ind@gmail.com').trim().toLowerCase();

// Rate limiter for authentication endpoints: max 20 attempts per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan autentikasi dari alamat IP ini. Harap coba lagi dalam 15 menit.' },
});

router.use('/google', authLimiter);

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

// POST /api/auth/google
router.post('/google', async (req, res) => {
  const { credential, access_token } = req.body;

  if ((!credential || typeof credential !== 'string') && (!access_token || typeof access_token !== 'string')) {
    return res.status(400).json({ error: 'Token kredensial Google OAuth wajib disertakan' });
  }

  try {
    let email, name, picture, emailVerified;

    if (credential) {
      // Flow 1: Google Identity Services ID Token
      if (googleClient && GOOGLE_CLIENT_ID) {
        const ticket = await googleClient.verifyIdToken({
          idToken: credential,
          audience: GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        email = payload.email?.toLowerCase();
        name = payload.name || payload.email;
        picture = payload.picture;
        emailVerified = payload.email_verified;
      } else {
        const infoRes = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
        const payload = infoRes.data;

        if (GOOGLE_CLIENT_ID && payload.aud !== GOOGLE_CLIENT_ID) {
          return res.status(401).json({ error: 'Keamanan ditolak: Audience OAuth Token tidak cocok dengan Client ID server.' });
        }

        email = payload.email?.toLowerCase();
        name = payload.name || payload.email;
        picture = payload.picture;
        emailVerified = payload.email_verified === 'true' || payload.email_verified === true;
      }
    } else if (access_token) {
      // Flow 2: OAuth2 Access Token (verified strictly against GOOGLE_CLIENT_ID)
      const tokenInfoRes = await axios.get(
        `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(access_token)}`
      );
      const tokenInfo = tokenInfoRes.data;
      const tokenAudience = tokenInfo.aud || tokenInfo.azp;

      if (GOOGLE_CLIENT_ID && tokenAudience !== GOOGLE_CLIENT_ID) {
        return res.status(401).json({ error: 'Keamanan ditolak: Token Google tidak cocok dengan Client ID server.' });
      }

      const userInfoRes = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${access_token}` },
      });
      const profile = userInfoRes.data;

      email = profile.email?.toLowerCase();
      name = profile.name || profile.email;
      picture = profile.picture;
      emailVerified = profile.email_verified === true || profile.email_verified === 'true';
    }

    if (!email) {
      return res.status(400).json({ error: 'Gagal mengambil alamat email dari akun Google' });
    }

    if (!emailVerified) {
      return res.status(403).json({ error: 'Email Google belum diverifikasi oleh Google' });
    }

    // Check admin_users table
    const totalAdminsRes = await query('SELECT count(*) as count FROM admin_users');
    const totalAdmins = parseInt(totalAdminsRes.rows[0].count);

    let userRow = await query('SELECT * FROM admin_users WHERE LOWER(email) = LOWER($1)', [email]);

    // If this is the very first admin login, OR matches INITIAL_SUPER_ADMIN_EMAIL, make super_admin
    if (userRow.rows.length === 0) {
      if (totalAdmins === 0 || (INITIAL_SUPER_ADMIN_EMAIL && email === INITIAL_SUPER_ADMIN_EMAIL)) {
        const insertRes = await query(
          `INSERT INTO admin_users (email, name, role, avatar_url, status)
           VALUES ($1, $2, 'super_admin', $3, 'ACTIVE')
           RETURNING *`,
          [email, name, picture || null]
        );
        userRow = insertRes;
        console.log(`[AUTH] Registered first super_admin: ${email}`);
      } else {
        return res.status(403).json({
          error: 'Akses Ditolak: Akun Google Anda belum didaftarkan sebagai Administrator oleh Super Admin.',
          email,
        });
      }
    }

    const admin = userRow.rows[0];

    if (admin.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'Akun administrator Anda sedang dinonaktifkan. Hubungi Super Admin.' });
    }

    // Update avatar only; preserve admin-configured name (only fill if empty in DB)
    const displayName = (admin.name && admin.name.trim()) ? admin.name.trim() : name;
    await query(
      `UPDATE admin_users
       SET avatar_url = COALESCE($1, avatar_url),
           name = COALESCE(NULLIF(TRIM(name), ''), $2),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [picture || null, name, admin.id]
    );

    const tokenPayload = {
      id: admin.id,
      email: admin.email,
      name: displayName,
      role: admin.role,
      avatar_url: picture || admin.avatar_url,
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    res.json({
      token,
      expiresIn: JWT_EXPIRES_IN,
      user: tokenPayload,
    });
  } catch (err) {
    console.error('[AUTH] Google OAuth error:', err.response?.data || err.message);
    res.status(401).json({ error: 'Validasi Google OAuth gagal: ' + (err.response?.data?.error_description || err.message) });
  }
});

// Local username/password login is permanently disabled (Google SSO only)
router.post('/login', (req, res) => {
  return res.status(403).json({
    error: 'Login lokal dinonaktifkan. Silakan masuk menggunakan akun Google yang terdaftar.',
  });
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const adminRes = await query(
      'SELECT id, email, name, role, avatar_url, status FROM admin_users WHERE id = $1',
      [req.user.id]
    );
    if (adminRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pengguna admin tidak ditemukan' });
    }
    if (adminRes.rows[0].status !== 'ACTIVE') {
      return res.status(403).json({ error: 'Akun administrator dinonaktifkan' });
    }
    res.json({ user: adminRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/verify
router.post('/verify', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ valid: false, error: 'Token tidak disertakan' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const adminRes = await query(
      'SELECT id, email, name, role, avatar_url, status FROM admin_users WHERE id = $1',
      [decoded.id]
    );
    if (adminRes.rows.length === 0 || adminRes.rows[0].status !== 'ACTIVE') {
      return res.status(401).json({ valid: false, error: 'Akun admin tidak aktif atau sudah dihapus' });
    }
    res.json({ valid: true, user: adminRes.rows[0] });
  } catch (err) {
    res.status(401).json({ valid: false, error: 'Token kedaluwarsa atau tidak valid' });
  }
});

module.exports = router;
