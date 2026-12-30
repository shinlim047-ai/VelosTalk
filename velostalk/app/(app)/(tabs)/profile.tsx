//velostalk/app/(app)/(tabs)/profile.tsx
import { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  FlatList,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { eq } from 'drizzle-orm';
import { useSession } from '../../../lib/session';
import { LANGUAGES } from '../../../lib/languages';
import { db } from '../../../lib/db';
import { users } from '../../../db/schema';
import { saveSession } from '../../../lib/auth';

export default function Profile() {
  const router = useRouter();
  const { session, signOut, refresh } = useSession();
  const [showLang, setShowLang] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentLang = LANGUAGES.find(
    (l) => l.code === session?.preferredLang
  );

  const onChangeLang = async (code: string) => {
    if (!session || code === session.preferredLang) {
      setShowLang(false);
      return;
    }
    setSaving(true);
    try {
      await db
        .update(users)
        .set({ preferredLang: code })
        .where(eq(users.id, session.userId));

      // re-save SecureStore so refresh() picks up the new value
      await saveSession({
        userId: session.userId,
        username: session.username,
        preferredLang: code,
      });
      await refresh();
    } catch (e) {
      console.error('language update failed', e);
    } finally {
      setSaving(false);
      setShowLang(false);
    }
  };

  const onSignOut = async () => {
    await signOut();
    router.replace('/(auth)/sign-in');
  };

  return (
    <ScrollView className="flex-1 bg-white" showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View className="px-6 pt-14 pb-6">
        <Text className="text-ink text-2xl font-bold">Profile</Text>
      </View>

      {/* Identity */}
      <View className="px-6 items-center pb-8 border-b border-border">
        <View className="w-20 h-20 rounded-full bg-primary-tint items-center justify-center mb-4">
          <Text className="text-primary text-3xl font-bold">
            {session?.username?.[0]?.toUpperCase() ?? '?'}
          </Text>
        </View>
        <Text className="text-ink text-xl font-bold">
          @{session?.username ?? 'unknown'}
        </Text>
        <Text className="text-muted text-sm mt-1">
          {currentLang?.native ?? '—'}
        </Text>
      </View>

      {/* Settings */}
      <View className="px-6 py-6">
        <Text className="text-muted text-xs font-semibold tracking-widest mb-3">
          SETTINGS
        </Text>

        {/* Language row */}
        <Pressable
          onPress={() => setShowLang(true)}
          disabled={saving}
          className="flex-row items-center justify-between py-4 border-b border-border active:bg-surface-alt"
        >
          <View className="flex-1 pr-4">
            <Text className="text-ink text-base font-medium">
              Your language
            </Text>
            <Text className="text-muted text-xs mt-0.5">
              Messages and calls are translated into this language
            </Text>
          </View>
          <View className="flex-row items-center">
            {saving ? (
              <ActivityIndicator color="#6D28D9" size="small" />
            ) : (
              <Text className="text-primary text-sm font-semibold">
                {currentLang?.native ?? 'Select'}
              </Text>
            )}
            <Text className="text-muted text-lg ml-2">›</Text>
          </View>
        </Pressable>

        {/* Placeholder rows */}
        <View className="flex-row items-center justify-between py-4 border-b border-border opacity-40">
          <Text className="text-ink text-base font-medium">Notifications</Text>
          <Text className="text-muted text-sm">Coming soon</Text>
        </View>
        <View className="flex-row items-center justify-between py-4 border-b border-border opacity-40">
          <Text className="text-ink text-base font-medium">Account</Text>
          <Text className="text-muted text-sm">Coming soon</Text>
        </View>
      </View>

      {/* Sign out */}
      <View className="px-6 mt-2 mb-12">
        <Pressable
          onPress={onSignOut}
          className="rounded-lg py-3 items-center border border-error active:bg-error/5"
        >
          <Text className="text-error font-semibold text-base">Sign out</Text>
        </Pressable>
      </View>

      {/* Language picker */}
      <Modal
        visible={showLang}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLang(false)}
      >
        <Pressable
          className="flex-1 bg-black/40"
          onPress={() => setShowLang(false)}
        >
          <Pressable
            className="bg-white rounded-t-2xl mt-auto max-h-[70%]"
            onPress={(e) => e.stopPropagation()}
          >
            <View className="px-6 py-4 border-b border-border">
              <Text className="text-ink text-lg font-bold">Your language</Text>
            </View>
            <FlatList
              data={LANGUAGES}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <Pressable
                  className="px-6 py-4 flex-row items-center justify-between active:bg-surface-alt"
                  onPress={() => onChangeLang(item.code)}
                >
                  <Text className="text-ink text-base">{item.native}</Text>
                  {session?.preferredLang === item.code && (
                    <Text className="text-primary font-bold text-lg">✓</Text>
                  )}
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}