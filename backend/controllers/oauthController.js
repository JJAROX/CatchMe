const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const logger = require('../utils/logger');

const STATE_TTL_MS = 5 * 60 * 1000; // 5 minut
const pendingStates = new Map();

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [state, expiresAt] of pendingStates.entries()) {
    if (expiresAt <= now) {
      pendingStates.delete(state);
    }
  }
}

function redirectWithError(res, code, message) {
  const appRedirect = process.env.OAUTH_APP_REDIRECT_URI || 'catchme://oauth/callback';
  const params = new URLSearchParams({ error: code, message });
  return res.redirect(`${appRedirect}?${params.toString()}`);
}

function generateJwt(user) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

exports.githubStart = (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const callbackUrl = process.env.GITHUB_CALLBACK_URL || 'http://localhost:3000/api/auth/oauth/github/callback';

  if (!clientId || !process.env.GITHUB_CLIENT_SECRET) {
    logger.error('Próba logowania OAuth bez skonfigurowanego GITHUB_CLIENT_ID/SECRET');
    return res.status(503).json({ error: 'Logowanie przez GitHub nie jest skonfigurowane na serwerze.' });
  }

  cleanupExpiredStates();
  const state = crypto.randomBytes(24).toString('hex');
  pendingStates.set(state, Date.now() + STATE_TTL_MS);

  const authUrl = new URL('https://github.com/login/oauth/authorize');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', callbackUrl);
  authUrl.searchParams.set('scope', 'read:user user:email');
  authUrl.searchParams.set('state', state);

  logger.info('Rozpoczęto przepływ OAuth 2.0 (GitHub)', { requestId: req.id });
  return res.redirect(authUrl.toString());
};

exports.githubCallback = async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    logger.warn('Użytkownik anulował autoryzację GitHub OAuth', { error, requestId: req.id });
    return redirectWithError(res, error, 'Autoryzacja przez GitHub została anulowana.');
  }

  cleanupExpiredStates();
  if (!code || !state || !pendingStates.has(state)) {
    logger.warn('OAuth callback odrzucony — brak kodu lub nieprawidłowy parametr state (CSRF)', {
      requestId: req.id,
    });
    return redirectWithError(res, 'invalid_state', 'Nieprawidłowy lub wygasły token bezpieczeństwa (state).');
  }

  // Jednorazowe zużycie state
  pendingStates.delete(state);

  try {
    // 1. Wymiana kodu autoryzacyjnego na access_token
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GITHUB_CALLBACK_URL || 'http://localhost:3000/api/auth/oauth/github/callback',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      logger.error('GitHub nie zwrócił access_token', { tokenData, requestId: req.id });
      return redirectWithError(res, 'token_exchange_failed', 'Nie udało się uzyskać tokenu od GitHuba.');
    }

    const ghHeaders = {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'CatchMe-iOS-App',
    };

    // 2. Pobranie profilu użytkownika
    const profileRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
    if (!profileRes.ok) {
      throw new Error(`Błąd pobierania profilu GitHub (HTTP ${profileRes.status})`);
    }
    const ghUser = await profileRes.json();

    // 3. Pobranie adresu e-mail (jeśli profil ma ukryty publiczny e-mail)
    let email = ghUser.email;
    if (!email) {
      const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
      if (emailsRes.ok) {
        const emails = await emailsRes.json();
        const primary = emails.find((item) => item.primary && item.verified) || emails.find((item) => item.verified);
        email = primary ? primary.email : null;
      }
    }

    if (!email) {
      email = `${ghUser.id}+${ghUser.login}@users.noreply.github.com`;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const fullName = (ghUser.name && ghUser.name.trim()) || ghUser.login || 'Użytkownik GitHub';

    // 4. Zapis lub pobranie konta w PostgreSQL
    const existing = await pool.query(
      'SELECT id, full_name, email, oauth_provider FROM users WHERE email = $1',
      [normalizedEmail]
    );

    let user;
    if (existing.rows.length > 0) {
      user = existing.rows[0];
      if (!user.oauth_provider) {
        await pool.query("UPDATE users SET oauth_provider = 'github' WHERE id = $1", [user.id]);
        user.oauth_provider = 'github';
      }
    } else {
      const inserted = await pool.query(
        `INSERT INTO users (full_name, email, password_hash, oauth_provider)
         VALUES ($1, $2, NULL, 'github')
         RETURNING id, full_name, email, oauth_provider`,
        [fullName, normalizedEmail]
      );
      user = inserted.rows[0];
    }

    // 5. Wydanie naszego JWT i przekierowanie z powrotem do aplikacji iOS
    const appToken = generateJwt(user);
    const appRedirect = process.env.OAUTH_APP_REDIRECT_URI || 'catchme://oauth/callback';

    logger.info('Pomyślne uwierzytelnienie OAuth 2.0 (GitHub)', {
      userId: user.id,
      provider: 'github',
      requestId: req.id,
    });

    const params = new URLSearchParams({ token: appToken, provider: 'github' });
    return res.redirect(`${appRedirect}?${params.toString()}`);
  } catch (err) {
    logger.error('Błąd w przepływie OAuth callback', { error: err.message, requestId: req.id });
    return redirectWithError(res, 'server_error', 'Wystąpił błąd serwera podczas logowania przez GitHub.');
  }
};