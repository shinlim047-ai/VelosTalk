//velostalk/app/(app)/(tabs)/contacts.tsx
import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, FlatList, Pressable, ActivityIndicator, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { and, like, ne } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { users } from '../../../db/schema';
import { useSession } from '../../../lib/session';
import { usePresence } from '../../../lib/presence';

type UserRow = {
  id: string;
  username: string;
  preferredLang: string;
  avatarUrl: string | null;
};

export default function Contacts() {
  const router = useRouter();
  const { session } = useSession();
  const { onlineUsers } = usePresence();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<UserRow[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (!term || !session) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const rows = await db
          .select({
            id: users.id,
            username: users.username,
            preferredLang: users.preferredLang,
            avatarUrl: users.avatarUrl,
          })
          .from(users)
          .where(
            and(like(users.username, `%${term}%`), ne(users.id, session.userId))
          )
          .limit(20);
        setResults(rows);
      } catch (e) {
        console.error('search failed', e);
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q, session]);

  return (
    <View className="flex-1 bg-white px-4 pt-14">
      <Text className="text-ink text-2xl font-bold mb-4">Contacts</Text>

      <TextInput
        className="bg-surface-alt rounded-lg px-4 py-3 text-ink text-base mb-4"
        placeholder="Search username"
        placeholderTextColor="#8E8E93"
        autoCapitalize="none"
        autoCorrect={false}
        value={q}
        onChangeText={setQ}
      />

      {searching && (
        <ActivityIndicator color="#6D28D9" style={{ marginVertical: 16 }} />
      )}

      {!searching && q.trim().length === 0 && (
        <View className="items-center mt-8">
          <Text className="text-muted text-center">
            Type a username to find someone
          </Text>
        </View>
      )}

      {!searching && q.trim().length > 0 && results.length === 0 && (
        <Text className="text-muted text-center mt-8">
          No users found for &quot;{q.trim()}&quot;
        </Text>
      )}

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const isOnline = onlineUsers.has(item.id);
          return (
            <Pressable
              onPress={() => router.push(`/chat/${item.id}`)}
              className="flex-row items-center py-3 border-b border-border active:bg-surface-alt"
            >
              <View className="w-10 h-10 rounded-full bg-primary-tint items-center justify-center mr-3 relative overflow-hidden">
                {item.avatarUrl ? (
                  <Image
                    source={{ uri: item.avatarUrl }}
                    style={{ width: 40, height: 40 }}
                  />
                ) : (
                  <Text className="text-primary font-bold text-base">
                    {item.username[0]?.toUpperCase() ?? '?'}
                  </Text>
                )}
                {isOnline && (
                  <View className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success border-2 border-white" />
                )}
              </View>
              <View className="flex-1">
                <Text className="text-ink text-base font-semibold">
                  {item.username}
                </Text>
                <Text className="text-muted text-xs">
                  {isOnline
                    ? 'Online'
                    : item.preferredLang === 'zh-Hans'
                    ? '中文'
                    : 'English'}
                </Text>
              </View>
              <Text className="text-primary text-sm font-semibold">Chat ›</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}