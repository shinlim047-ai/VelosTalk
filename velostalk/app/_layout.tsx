//velostalk/app/_layout.tsx
import '../global.css';
import { Stack } from 'expo-router';
import { SessionProvider } from '../lib/session';
import { PresenceProvider } from '../lib/presence';

export default function RootLayout() {
  return (
    <SessionProvider>
      <PresenceProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(app)" />
        </Stack>
      </PresenceProvider>
    </SessionProvider>
  );
}