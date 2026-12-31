// ============================================================
// Google Sign-In — ID token verification
// ============================================================
import jwt from 'jsonwebtoken';
import { config } from './config.js';

const CERTS_URL = 'https://www.googleapis.com/oauth2/v1/certs';
let certs = {};

async function getCert(kid) {
  if (!certs[kid]) {
    const res = await fetch(CERTS_URL);
    if (!res.ok) throw new Error(`Could not load Google certificates (HTTP ${res.status})`);
    certs = await res.json();
  }
  return certs[kid];
}

// Returns the verified token payload, or null if the token is not a valid one for this app.
export async function verifyGoogleIdToken(idToken) {
  const kid = jwt.decode(idToken, { complete: true })?.header?.kid;
  const cert = kid && await getCert(kid);
  if (!cert) return null;

  try {
    const payload = jwt.verify(idToken, cert, {
      algorithms: ['RS256'],
      audience: config.googleClientId,
      issuer: ['accounts.google.com', 'https://accounts.google.com']
    });
    return payload.email && payload.email_verified ? payload : null;
  } catch {
    return null;
  }
}
