//velostalk/app/(app)/(tabs)/chats.tsx
import { useState, useCallback, useEffect } from 'react';
import {
  View, Text, FlatList, Pressable, ActivityIndicator, Image,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { eq, or, desc, sql, inArray } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { messages, users } from '../../../db/schema';
import { useSession } from '../../../lib/session';
import { usePresence } from '../../../lib/presence';
import { getSocket } from '../../../lib/socket';

type ChatRow = {
  otherId: string;
  otherUsername: string;
  otherLang: string;
  otherAvatarUrl: string | null;
  lastText: string;
  lastAt: number;
  lastSenderId: string;
};

export default function Chats() {
  const router = useRouter();
  const { session } = useSession();
  const { onlineUsers } = usePresence();
  const [rows, setRows] = useState<ChatRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadChats = useCallback(async () => {
    if (!session) return;
    try {
      const myId = session.userId;
      const raw = await db
        .select({
          otherId: sql<string>`CASE WHEN ${messages.senderId} = ${myId} THEN ${messages.receiverId} ELSE ${messages.senderId} END`,
          lastText: sql<string>`CASE WHEN ${messages.senderId} = ${myId} THEN ${messages.originalText} ELSE COALESCE(${messages.translatedText}, ${messages.originalText}) END`,
          lastAt: sql<number>`MAX(${messages.createdAt})`,
          lastSenderId: messages.senderId,
        })
        .from(messages)
        .where(or(eq(messages.senderId, myId), eq(messages.receiverId, myId)))
        .groupBy(
          sql`CASE WHEN ${messages.senderId} = ${myId} THEN ${messages.receiverId} ELSE ${messages.senderId} END`
        )
        .orderBy(desc(sql`MAX(${messages.createdAt})`));

      const ids = raw.map((r) => r.otherId);
      if (ids.length === 0) {
        setRows([]);
        return;
      }

      const people = await db
        .select({
          id: users.id,
          username: users.username,
          preferredLang: users.preferredLang,
          avatarUrl: users.avatarUrl,
        })
        .from(users)
        .where(inArray(users.id, ids));

      const byId = new Map(people.map((p) => [p.id, p]));
      setRows(
        raw.map((r) => {
          const p = byId.get(r.otherId);
          return {
            otherId: r.otherId,
            otherUsername: p?.username ?? 'unknown',
            otherLang: p?.preferredLang ?? 'en',
            otherAvatarUrl: p?.avatarUrl ?? null,
            lastText: r.lastText ?? '',
            lastAt: r.lastAt,
            lastSenderId: r.lastSenderId,
          };
        })
      );
    } catch (e) {
      console.error('chats load failed', e);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadChats();
    }, [loadChats])
  );

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !session) return;

    const onNewMessage = (msg: { senderId: string; receiverId: string }) => {
      if (msg.senderId === session.userId || msg.receiverId === session.userId) {
        loadChats();
      }
    };

    socket.on('message:new', onNewMessage);
    return () => {
      socket.off('message:new', onNewMessage);
    };
  }, [session, loadChats]);

  const renderItem = ({ item }: { item: ChatRow }) => {
    const mine = item.lastSenderId === session?.userId;
    const isOnline = onlineUsers.has(item.otherId);
    return (
      <Pressable
        onPress={() => router.push(`/chat/${item.otherId}`)}
        className="flex-row items-center px-4 py-3 border-b border-border active:bg-surface-alt"
      >
        <View className="w-11 h-11 rounded-full bg-primary-tint items-center justify-center mr-3 relative overflow-hidden">
          {item.otherAvatarUrl ? (
            <Image
              source={{ uri: item.otherAvatarUrl }}
              style={{ width: 44, height: 44 }}
            />
          ) : (
            <Text className="text-primary font-bold text-base">
              {item.otherUsername[0]?.toUpperCase() ?? '?'}
            </Text>
          )}
          {isOnline && (
            <View className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success border-2 border-white" />
          )}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text className="text-ink text-base font-semibold">
              {item.otherUsername}
            </Text>
            <Text className="text-muted text-xs">{formatTime(item.lastAt)}</Text>
          </View>
          <Text className="text-muted text-sm mt-0.5" numberOfLines={1}>
            {mine ? 'You: ' : ''}
            {item.lastText}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-white">
      <View className="px-6 pt-14 pb-4">
        <Text className="text-ink text-2xl font-bold">Chats</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#6D28D9" />
        </View>
      ) : rows.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <View className="w-16 h-16 rounded-full bg-primary-tint items-center justify-center mb-4">
            <Text className="text-primary text-2xl">💬</Text>
          </View>
          <Text className="text-ink text-base font-semibold mb-1">
            No chats yet
          </Text>
          <Text className="text-muted text-sm text-center mb-6">
            Find someone by username to start a conversation
          </Text>
          <Pressable
            onPress={() => router.push('/(app)/(tabs)/contacts')}
            className="bg-primary rounded-lg px-6 py-3 active:bg-primary-bright"
          >
            <Text className="text-white font-semibold text-base">
              Find someone
            </Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.otherId}
          renderItem={renderItem}
        />
      )}
    </View>
  );
}

function formatTime(ms: number) {
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}