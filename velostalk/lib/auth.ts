//velostalk/lib/auth.ts
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { users } from '../db/schema';

export type Session = {
  userId: string;
  username: string;
  preferredLang: string;
   avatarUrl?: string | null;
};

export async function hashPassword(password: string, salt: string) {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    salt + password
  );
}

export async function signUp(params: {
  username: string;
  email: string;
  password: string;
  preferredLang: string;
}) {
  const salt = Crypto.randomUUID();
  const passwordHash = await hashPassword(params.password, salt);

  // store salt inside the same column as "salt:hash" — no schema change
  const stored = `${salt}:${passwordHash}`;

  try {
    await db.insert(users).values({
      id: Crypto.randomUUID(),
      username: params.username,
      email: params.email,
      passwordHash: stored,
      preferredLang: params.preferredLang,
      createdAt: Date.now(),
    });
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (msg.includes('UNIQUE') && msg.includes('username')) {
      throw new Error('That username is taken');
    }
    if (msg.includes('UNIQUE') && msg.includes('email')) {
      throw new Error('That email is already registered');
    }
    throw new Error('Could not create account');
  }

  const row = await db
    .select()
    .from(users)
    .where(eq(users.email, params.email))
    .limit(1);

  return row[0];
}

export async function signIn(email: string, password: string) {
  const row = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const user = row[0];
  if (!user) throw new Error('Invalid email or password');

  const [salt, storedHash] = user.passwordHash.split(':');
  if (!salt || !storedHash) throw new Error('Invalid email or password');

  const check = await hashPassword(password, salt);
  if (check !== storedHash) throw new Error('Invalid email or password');

  return user;
}

export async function saveSession(session: Session) {
  await SecureStore.setItemAsync('session', JSON.stringify(session));
}

export async function loadSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync('session');
  return raw ? JSON.parse(raw) : null;
}

export async function clearSession() {
  await SecureStore.deleteItemAsync('session');
}