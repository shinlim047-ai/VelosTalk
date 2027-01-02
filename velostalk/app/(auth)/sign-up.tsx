//velostalk/app/(auth)/sign-up.tsx
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { LANGUAGES } from '../../lib/languages';
import { signUp, saveSession } from '../../lib/auth';
import { useSession } from '../../lib/session';

export default function SignUp() {
  const router = useRouter();
  const { refresh } = useSession();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [lang, setLang] = useState('en');
  const [showPw, setShowPw] = useState(false);
  const [showLang, setShowLang] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const currentLang = LANGUAGES.find((l) => l.code === lang);

  const onSubmit = async () => {
    setError(null);
    if (!username || !email || !password || !confirm) {
      setError('Fill in all fields');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const user = await signUp({
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password,
        preferredLang: lang,
      });
      await saveSession({
        userId: user.id,
        username: user.username,
        preferredLang: user.preferredLang,
      });
      await refresh(); // load the new session into the app
      router.replace('/(app)/(tabs)/chats');
    } catch (e: any) {
      setError(e?.message ?? 'Could not create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="px-6 pt-14 pb-10">
          {/* Brand */}
          <Text className="text-primary text-4xl font-bold text-center">
            VelosTalk
          </Text>
          <Text className="text-muted text-center mt-2 mb-8">
            Create your account
          </Text>

          {/* Username */}
          <TextInput
            className="bg-surface-alt rounded-lg px-4 py-3 text-ink text-base mb-1"
            placeholder="Username"
            placeholderTextColor="#8E8E93"
            autoCapitalize="none"
            autoCorrect={false}
            value={username}
            onChangeText={setUsername}
            editable={!loading}
          />
          <Text className="text-muted text-xs mb-3 ml-1">
            This is how people find you
          </Text>

          {/* Email */}
          <TextInput
            className="bg-surface-alt rounded-lg px-4 py-3 text-ink text-base mb-3"
            placeholder="Email"
            placeholderTextColor="#8E8E93"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
          />

          {/* Password */}
          <View className="flex-row items-center bg-surface-alt rounded-lg mb-3">
            <TextInput
              className="flex-1 px-4 py-3 text-ink text-base"
              placeholder="Password"
              placeholderTextColor="#8E8E93"
              secureTextEntry={!showPw}
              autoCapitalize="none"
              value={password}
              onChangeText={setPassword}
              editable={!loading}
            />
            <Pressable
              onPress={() => setShowPw((v) => !v)}
              className="px-4 py-3"
              hitSlop={8}
            >
              <Text className="text-primary text-sm font-medium">
                {showPw ? 'Hide' : 'Show'}
              </Text>
            </Pressable>
          </View>

          {/* Confirm */}
          <TextInput
            className="bg-surface-alt rounded-lg px-4 py-3 text-ink text-base mb-3"
            placeholder="Confirm password"
            placeholderTextColor="#8E8E93"
            secureTextEntry={!showPw}
            autoCapitalize="none"
            value={confirm}
            onChangeText={setConfirm}
            editable={!loading}
          />

          {/* Language */}
          <Pressable
            onPress={() => setShowLang(true)}
            className="bg-surface-alt rounded-lg px-4 py-3 flex-row items-center justify-between"
          >
            <Text className="text-ink text-base">
              {currentLang?.native ?? 'Select a language'}
            </Text>
            <Text className="text-muted">▾</Text>
          </Pressable>
          <Text className="text-muted text-xs mt-1 mb-3 ml-1">
            Messages and calls will be translated into this language
          </Text>

          {error && (
            <Text className="text-error text-sm mb-3">{error}</Text>
          )}

          {/* Sign up */}
          <Pressable
            onPress={onSubmit}
            disabled={loading}
            className={`rounded-lg py-3 items-center ${
              loading ? 'bg-primary-light' : 'bg-primary active:bg-primary-bright'
            }`}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-white font-semibold text-base">
                Sign up
              </Text>
            )}
          </Pressable>

          {/* Divider */}
          <View className="flex-row items-center my-8">
            <View className="flex-1 h-px bg-border" />
            <Text className="text-muted text-sm mx-3">or</Text>
            <View className="flex-1 h-px bg-border" />
          </View>

          <Link href="/(auth)/sign-in" asChild>
            <Pressable className="rounded-lg py-3 items-center border border-primary">
              <Text className="text-primary font-semibold text-base">
                Already have an account
              </Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>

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
                  onPress={() => {
                    setLang(item.code);
                    setShowLang(false);
                  }}
                >
                  <Text className="text-ink text-base">{item.native}</Text>
                  {lang === item.code && (
                    <Text className="text-primary font-bold text-lg">✓</Text>
                  )}
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}