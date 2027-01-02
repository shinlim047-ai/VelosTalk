//velostalk/app/(app)/(tabs)/chats.tsx
import { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { eq, or, desc, sql, inArray } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { messages, users } from '../../../db/schema';
import { useSession } from '../../../lib/session';
import { usePresence } from '../../../lib/presence';

type ChatRow = {
  otherId: string;
  otherUsername: string;
  otherLang: string;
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

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let active = true;
      (async () => {
        setLoading(true);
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
            .where(
              or(eq(messages.senderId, myId), eq(messages.receiverId, myId))
            )
            .groupBy(
              sql`CASE WHEN ${messages.senderId} = ${myId} THEN ${messages.receiverId} ELSE ${messages.senderId} END`
            )
            .orderBy(desc(sql`MAX(${messages.createdAt})`));

          if (!active) return;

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
            })
            .from(users)
            .where(inArray(users.id, ids));

          const byId = new Map(people.map((p) => [p.id, p]));
          const enriched: ChatRow[] = raw.map((r) => {
            const p = byId.get(r.otherId);
            return {
              otherId: r.otherId,
              otherUsername: p?.username ?? 'unknown',
              otherLang: p?.preferredLang ?? 'en',
              lastText: r.lastText ?? '',
              lastAt: r.lastAt,
              lastSenderId: r.lastSenderId,
            };
          });
          setRows(enriched);
        } catch (e) {
          console.error('chats load failed', e);
          setRows([]);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [session])
  );

  const renderItem = ({ item }: { item: ChatRow }) => {
    const mine = item.lastSenderId === session?.userId;
    const isOnline = onlineUsers.has(item.otherId);
    return (
      <Pressable
        onPress={() => router.push(`/chat/${item.otherId}`)}
        className="flex-row items-center px-4 py-3 border-b border-border active:bg-surface-alt"
      >
        <View className="w-11 h-11 rounded-full bg-primary-tint items-center justify-center mr-3 relative">
          <Text className="text-primary font-bold text-base">
            {item.otherUsername[0]?.toUpperCase() ?? '?'}
          </Text>
          {isOnline && (
            <View className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success border-2 border-white" />
          )}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text className="text-ink text-base font-semibold">
              {item.otherUsername}
            </Text>
            <Text className="text-muted text-xs">
              {formatTime(item.lastAt)}
            </Text>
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
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-muted text-center">
            No chats yet — find someone in Contacts
          </Text>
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