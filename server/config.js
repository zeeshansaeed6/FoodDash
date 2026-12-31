// ============================================================
// Runtime configuration
// ============================================================
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

if (!process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET is not set. Using a random one, so everyone is signed out when the server restarts.');
}

export const config = {
  jwtSecret: process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  googleClientId: process.env.GOOGLE_CLIENT_ID || null,

  // Demo mode is for local development only. It returns phone OTPs in the API response and lets
  // any signed-in user run the sample restaurants and riders. `npm run dev` turns it on.
  demoMode: process.argv.includes('--demo')
};
