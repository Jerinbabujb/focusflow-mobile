import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* This points to the FOLDER 'tabs', which Expo Router treats as a single route */}
      <Stack.Screen name="tabs" />
    </Stack>
  );
}