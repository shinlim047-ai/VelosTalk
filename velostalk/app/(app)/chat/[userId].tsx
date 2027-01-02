//velostalk/app/(app)/chat/[userId].tsx
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TextInput, Pressable, ActivityIndicator, FlatList,
  KeyboardAvoidingView, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { eq, or, and } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { users, messages } from '../../../db/schema';
import { useSession } from '../../../lib/session';
import { translateText } from '../../../lib/translate';
import { getSocket } from '../../../lib/socket';
import { usePresence } from '../../../lib/presence';

type Other = { username: string; preferredLang: string; avatarUrl: string | null };

type Msg = {
  id: string;
  senderId: string;
  receiverId: string;
  originalText: string;
  translatedText?: string | null;
  createdAt: number;
  showOriginal?: boolean;
  pending?: boolean;
  translationFailed?: boolean;
};

export default function Chat() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { onlineUsers } = usePresence();
  const [other, setOther] = useState<Other | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);
  const isOtherOnline = userId ? onlineUsers.has(userId) : false;

  // Load other user
  useEffect(() => {
    (async () => {
      try {
        const rows = await db
          .select({
            username: users.username,
            preferredLang: users.preferredLang,
            avatarUrl: users.avatarUrl,
          })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);
        if (rows[0]) setOther(rows[0]);
      } catch (e) {
        console.error(e);
      }
    })();
  }, [userId]);

  // Load messages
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

      setMsgs((prev) => {
        const saved: Msg[] = rows.map((r) => ({
          id: r.id,
          senderId: r.senderId,
          receiverId: r.receiverId,
          originalText: r.originalText,
          translatedText: r.translatedText,
          createdAt: r.createdAt,
          showOriginal: prev.find((m) => m.id === r.id)?.showOriginal,
        }));
        const pending = prev.filter(
          (m) => m.pending && !saved.some((x) => x.id === m.id)
        );
        return [...saved, ...pending];
      });
    } catch (e) {
      console.error('load messages failed', e);
    } finally {
      setLoading(false);
    }
  }, [session, userId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  // Socket listener
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !session) return;

    const onNewMessage = (msg: Msg) => {
      if (
        (msg.senderId === session.userId && msg.receiverId === userId) ||
        (msg.senderId === userId && msg.receiverId === session.userId)
      ) {
        setMsgs((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, { ...msg, showOriginal: false }];
        });
      }
    };

    socket.on('message:new', onNewMessage);
    return () => {
      socket.off('message:new', onNewMessage);
    };
  }, [session, userId]);

  // Scroll to bottom
  useEffect(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, [msgs.length]);

  const onSend = async () => {
    const t = text.trim();
    if (!t || !session || !other || sending) return;
    setSending(true);
    setText('');

    const now = Date.now();
    const id = `${session.userId}-${now}`;

    const optimistic: Msg = {
      id,
      senderId: session.userId,
      receiverId: userId,
      originalText: t,
      createdAt: now,
      pending: true,
    };
    setMsgs((prev) => [...prev, optimistic]);

    try {
      const [receiver] = await db
        .select({ preferredLang: users.preferredLang })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      const targetLang = receiver?.preferredLang ?? other.preferredLang;

      let translated: string | null = null;
      let failed = false;
      if (session.preferredLang !== targetLang) {
        try {
          translated = await translateText(t, targetLang);
        } catch (e) {
          console.error('translate failed', e);
          failed = true;
        }
      }

      const row = {
        id,
        senderId: session.userId,
        receiverId: userId,
        originalText: t,
        originalLang: session.preferredLang,
        translatedText: translated,
        targetLang: translated ? targetLang : null,
        createdAt: now,
      };
      await db.insert(messages).values(row);

      setMsgs((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, translatedText: translated, pending: false, translationFailed: failed }
            : m
        )
      );

      const socket = getSocket();
      if (socket) socket.emit('message:new', row);
    } catch (e) {
      console.error('send failed', e);
      setMsgs((prev) => prev.filter((m) => m.id !== id));
      setText(t);
    } finally {
      setSending(false);
    }
  };

  const toggleOriginal = (id: string) => {
    setMsgs((prev) =>
      prev.map((m) => (m.id === id ? { ...m, showOriginal: !m.showOriginal } : m))
    );
  };

  const renderItem = ({ item, index }: { item: Msg; index: number }) => {
    const mine = item.senderId === session?.userId;
    const display = mine
      ? item.originalText
      : item.showOriginal
      ? item.originalText
      : item.translatedText ?? item.originalText;
    const canToggle = !mine && !!item.translatedText;

    const prev = msgs[index - 1];
    const showTime = !prev || item.createdAt - prev.createdAt > 5 * 60 * 1000;

    return (
      <View>
        {showTime && (
          <Text className="text-muted text-[10px] text-center my-2">
            {formatTime(item.createdAt)}
          </Text>
        )}
        <View className={`px-4 my-1 flex-row ${mine ? 'justify-end' : 'justify-start'}`}>
          <View className={`max-w-[78%]`}>
            <Pressable
              onPress={() => canToggle && toggleOriginal(item.id)}
              disabled={!canToggle}
              className={`rounded-2xl px-4 py-2 ${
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
            <View className={`flex-row items-center mt-1 ${mine ? 'justify-end' : 'justify-start'}`}>
              {mine && item.pending && (
                <Text className="text-muted text-[10px] mr-1">Sending…</Text>
              )}
              {mine && !item.pending && !item.translationFailed && item.translatedText && (
                <Text className="text-muted text-[10px] mr-1">Translated</Text>
              )}
              {mine && item.translationFailed && (
                <Text className="text-error text-[10px] mr-1">Translation failed</Text>
              )}
              <Text className="text-muted text-[10px]">{shortTime(item.createdAt)}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#fff' }} behavior="padding">
      <View className="px-4 pt-14 pb-3 border-b border-border flex-row items-center">
        <Pressable onPress={() => router.back()} hitSlop={8} className="mr-4">
          <Text className="text-primary text-base">‹ Back</Text>
        </Pressable>
        <View className="w-8 h-8 rounded-full bg-primary-tint items-center justify-center mr-2 relative overflow-hidden">
          {other?.avatarUrl ? (
            <Image
              source={{ uri: other.avatarUrl }}
              style={{ width: 32, height: 32 }}
            />
          ) : (
            <Text className="text-primary font-bold text-sm">
              {other?.username?.[0]?.toUpperCase() ?? '?'}
            </Text>
          )}
          {isOtherOnline && (
            <View className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-success border-2 border-white" />
          )}
        </View>
        <View className="flex-1">
          <Text className="text-ink text-base font-semibold">
            {other?.username ?? '…'}
          </Text>
          <Text className="text-muted text-xs">
            {isOtherOnline
              ? 'Online'
              : other?.preferredLang === 'zh-Hans'
              ? '中文'
              : 'English'}
          </Text>
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#6D28D9" />
          </View>
        ) : msgs.length === 0 ? (
          <View className="flex-1 items-center justify-center px-8">
            <View className="w-16 h-16 rounded-full bg-primary-tint items-center justify-center mb-4 overflow-hidden">
              {other?.avatarUrl ? (
                <Image
                  source={{ uri: other.avatarUrl }}
                  style={{ width: 64, height: 64 }}
                />
              ) : (
                <Text className="text-primary text-2xl font-bold">
                  {other?.username?.[0]?.toUpperCase() ?? '?'}
                </Text>
              )}
            </View>
            <Text className="text-ink text-base font-semibold mb-1">
              Say hi to @{other?.username ?? 'them'}
            </Text>
            <Text className="text-muted text-sm text-center">
              Your messages will be translated automatically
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

function shortTime(ms: number) {
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTime(ms: number) {
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}