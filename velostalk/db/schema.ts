//velostalk/db/schema.ts
import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

// ─── Users ───────────────────────────────────────────────
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),                         // uuid
    username: text('username').notNull(),                // how people find you
    email: text('email').notNull(),                      // login identifier
    passwordHash: text('password_hash').notNull(),       // never store raw password
    preferredLang: text('preferred_lang').notNull().default('en'), // 'en' | 'zh-Hans'
    createdAt: integer('created_at').notNull(),    
    avatarUrl: text('avatar_url'),      // unix ms
  },
  (t) => ({
    usernameIdx: uniqueIndex('users_username_idx').on(t.username),
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
  })
);

// ─── Messages (chat) ─────────────────────────────────────
export const messages = sqliteTable(
  'messages',
  {
    id: text('id').primaryKey(),                         // uuid
    senderId: text('sender_id').notNull(),               // users.id
    receiverId: text('receiver_id').notNull(),           // users.id
    originalText: text('original_text').notNull(),       // what sender typed
    originalLang: text('original_lang').notNull(),       // 'en' | 'zh-Hans'
    translatedText: text('translated_text'),             // null until translated
    targetLang: text('target_lang'),                     // receiver's preferred lang
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    pairIdx: index('messages_pair_idx').on(t.senderId, t.receiverId, t.createdAt),
  })
);

// ─── Conversations (for the Chats tab list) ──────────────
export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    userAId: text('user_a_id').notNull(),                // ordered pair
    userBId: text('user_b_id').notNull(),
    lastMessageAt: integer('last_message_at'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => ({
    pairIdx: uniqueIndex('conversations_pair_idx').on(t.userAId, t.userBId),
  })
);