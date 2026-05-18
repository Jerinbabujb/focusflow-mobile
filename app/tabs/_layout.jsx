import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack>
      {/* Hides the master header so your tabs layout can do its job */}
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="history" options={{ headerShown: false }} />
    </Stack>
  );
}