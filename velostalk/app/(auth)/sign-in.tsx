//velostalk/app/(auth)/sign-in.tsx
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
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { signIn, saveSession } from '../../lib/auth';
import { useSession } from '../../lib/session';

export default function SignIn() {
  const router = useRouter();
  const { refresh } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    if (!email || !password) {
      setError('Enter your email and password');
      return;
    }
    setLoading(true);
    try {
      const user = await signIn(email.trim().toLowerCase(), password);
      await saveSession({
        userId: user.id,
        username: user.username,
        preferredLang: user.preferredLang,
      });
      await refresh(); // load the new session into the app
      router.replace('/(app)/(tabs)/chats');
    } catch (e: any) {
      setError(e?.message ?? 'Invalid email or password');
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
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="px-6">
          {/* Brand */}
          <Text className="text-primary text-4xl font-bold text-center">
            VelosTalk
          </Text>
          <Text className="text-muted text-center mt-2 mb-10">
            Talk to anyone, in any language
          </Text>

          {/* Email */}
          <TextInput
            className="bg-surface-alt rounded-lg px-4 py-3 text-ink text-base mb-3"
            placeholder="Email"
            placeholderTextColor="#8E8E93"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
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

          {error && (
            <Text className="text-error text-sm mb-3">{error}</Text>
          )}

          {/* Sign in */}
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
                Log in
              </Text>
            )}
          </Pressable>

          <Pressable className="items-center mt-4" hitSlop={8}>
            <Text className="text-primary text-sm">Forgot password?</Text>
          </Pressable>

          {/* Divider */}
          <View className="flex-row items-center my-8">
            <View className="flex-1 h-px bg-border" />
            <Text className="text-muted text-sm mx-3">or</Text>
            <View className="flex-1 h-px bg-border" />
          </View>

          {/* Sign up */}
          <Link href="/(auth)/sign-up" asChild>
            <Pressable className="rounded-lg py-3 items-center border border-primary">
              <Text className="text-primary font-semibold text-base">
                Create new account
              </Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}