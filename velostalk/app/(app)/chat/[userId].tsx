//velostalk/app/(app)/chat/[userId].tsx
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { eq, or, and, sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { users, messages } from '../../../db/schema';
import { useSession } from '../../../lib/session';
import { translateText } from '../../../lib/translate';

type Other = { username: string; preferredLang: string };

type Msg = {
  id: string;
  senderId: string;
  originalText: string;
  translatedText?: string | null;
  createdAt: number;
  showOriginal?: boolean;
};

export default function Chat() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const [other, setOther] = useState<Other | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);

  // ── Load other user ─────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const rows = await db
          .select({ username: users.username, preferredLang: users.preferredLang })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);
        if (rows[0]) setOther(rows[0]);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [userId]);

  // ── Load messages ───────────────────────────────
  const loadMessages = useCallback(async () => {
    if (!session) return;
    try {
      const rows = await db
        .select()
        .from(messages)
        .where(
          or(
            and(eq(messages.senderId, session.userId), eq(messages.receiverId, userId)),
            and(eq(messages.senderId, userId), eq(messages.receiverId, session.userId))
          )
        )
        .orderBy(messages.createdAt);

      setMsgs(
        rows.map((r) => ({
          id: r.id,
          senderId: r.senderId,
          originalText: r.originalText,
          translatedText: r.translatedText,
          createdAt: r.createdAt,
        }))
      );
    } catch (e) {
      console.error('load messages failed', e);
    } finally {
      setLoading(false);
    }
  }, [session, userId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // ── Poll every 4s for new messages ──────────────
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(async () => {
      try {
        const last = msgs[msgs.length - 1]?.createdAt ?? 0;
        const rows = await db
          .select()
          .from(messages)
          .where(
            and(
              or(
                and(eq(messages.senderId, session.userId), eq(messages.receiverId, userId)),
                and(eq(messages.senderId, userId), eq(messages.receiverId, session.userId))
              ),
              sql`${messages.createdAt} > ${last}`
            )
          )
          .orderBy(messages.createdAt);

        if (rows.length > 0) {
          setMsgs((prev) => [
            ...prev,
            ...rows.map((r) => ({
              id: r.id,
              senderId: r.senderId,
              originalText: r.originalText,
              translatedText: r.translatedText,
              createdAt: r.createdAt,
            })),
          ]);
        }
      } catch (e) {
        // silent — polling errors are non-fatal
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [session, userId, msgs]);

  // ── Scroll to bottom ────────────────────────────
  useEffect(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, [msgs.length]);

  // ── Send ────────────────────────────────────────
  const onSend = async () => {
    const t = text.trim();
    if (!t || !session || !other || sending) return;
    setSending(true);
    setText('');

    const now = Date.now();
    const id = `${session.userId}-${now}`;

    // optimistic append
    const optimistic: Msg = {
      id,
      senderId: session.userId,
      originalText: t,
      createdAt: now,
    };
    setMsgs((prev) => [...prev, optimistic]);

    try {
      // 1. insert original
      await db.insert(messages).values({
        id,
        senderId: session.userId,
        receiverId: userId,
        originalText: t,
        originalLang: session.preferredLang,
        createdAt: now,
      });

      // 2. translate if languages differ
      if (session.preferredLang !== other.preferredLang) {
        try {
          const translated = await translateText(t, other.preferredLang);
          await db
            .update(messages)
            .set({ translatedText: translated, targetLang: other.preferredLang })
            .where(eq(messages.id, id));
          setMsgs((prev) =>
            prev.map((m) =>
              m.id === id ? { ...m, translatedText: translated } : m
            )
          );
        } catch (e) {
          console.error('translate failed', e);
          // message still sent, just untranslated
        }
      }
    } catch (e) {
      console.error('send failed', e);
      // remove optimistic message on failure
      setMsgs((prev) => prev.filter((m) => m.id !== id));
    } finally {
      setSending(false);
    }
  };

  const toggleOriginal = (id: string) => {
    setMsgs((prev) =>
      prev.map((m) => (m.id === id ? { ...m, showOriginal: !m.showOriginal } : m))
    );
  };

  const renderItem = ({ item }: { item: Msg }) => {
    const mine = item.senderId === session?.userId;
    const display = mine
      ? item.originalText
      : item.showOriginal
      ? item.originalText
      : item.translatedText ?? item.originalText;
    const canToggle = !mine && !!item.translatedText;

    return (
      <View className={`px-4 my-1 flex-row ${mine ? 'justify-end' : 'justify-start'}`}>
        <Pressable
          onPress={() => canToggle && toggleOriginal(item.id)}
          disabled={!canToggle}
          className={`max-w-[78%] rounded-2xl px-4 py-2 ${
            mine ? 'bg-primary' : 'bg-surface-alt'
          }`}
        >
          <Text className={`text-base ${mine ? 'text-white' : 'text-ink'}`}>
            {display}
          </Text>
          {canToggle && (
            <Text className="text-[10px] mt-1 text-muted">
              {item.showOriginal ? 'Tap to see translation' : 'Tap to see original'}
            </Text>
          )}
        </Pressable>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#fff' }}
      behavior="padding"
    >
      {/* Header */}
      <View className="px-4 pt-14 pb-3 border-b border-border flex-row items-center">
        <Pressable onPress={() => router.back()} hitSlop={8} className="mr-4">
          <Text className="text-primary text-base">‹ Back</Text>
        </Pressable>
        <View className="w-8 h-8 rounded-full bg-primary-tint items-center justify-center mr-2">
          <Text className="text-primary font-bold text-sm">
            {other?.username?.[0]?.toUpperCase() ?? '?'}
          </Text>
        </View>
        <View className="flex-1">
          <Text className="text-ink text-base font-semibold">
            {other?.username ?? '…'}
          </Text>
          <Text className="text-muted text-xs">
            {other?.preferredLang === 'zh-Hans' ? '中文' : 'English'}
          </Text>
        </View>
      </View>

      {/* Messages area */}
      <View style={{ flex: 1 }}>
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#6D28D9" />
          </View>
        ) : msgs.length === 0 ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-muted text-center">
              Say hi to @{other?.username ?? 'them'}
            </Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={msgs}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            contentContainerStyle={{ paddingVertical: 12 }}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          />
        )}
      </View>

      {/* Input bar — sits above the phone's bottom buttons */}
      <View
        className="px-3 pt-2 border-t border-border flex-row items-end bg-white"
        style={{ paddingBottom: insets.bottom + 8 }}
      >
        <TextInput
          className="flex-1 bg-surface-alt rounded-2xl px-4 py-3 text-ink text-base max-h-24 mr-2"
          placeholder="Type a message"
          placeholderTextColor="#8E8E93"
          value={text}
          onChangeText={setText}
          multiline
          editable={!sending}
        />
        <Pressable
          onPress={onSend}
          disabled={!text.trim() || sending}
          className={`rounded-full w-11 h-11 items-center justify-center ${
            text.trim() && !sending ? 'bg-primary active:bg-primary-bright' : 'bg-primary-light'
          }`}
        >
          {sending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text className="text-white text-lg font-bold">↑</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}