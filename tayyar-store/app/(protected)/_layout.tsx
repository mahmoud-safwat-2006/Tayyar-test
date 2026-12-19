// Providers
import RestaurantProvider from "@/lib/context/global/restaurant";
import { AuthContext } from "@/lib/context/global/auth.context";
import { SoundProvider } from "@/lib/context/global/sound.context";
import { useApptheme } from "@/lib/context/theme.context";

// Expo
import { Redirect, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useContext } from "react";

export default function ProtectedLayout() {
  const { appTheme, currentTheme } = useApptheme();
  const { isInitialized, token } = useContext(AuthContext);

  if (!isInitialized) {
    return null;
  }

  if (!token) {
    return <Redirect href="/(un-protected)/login" />;
  }

  return (
    <RestaurantProvider.Provider>
      <SoundProvider>
        <>
          <Stack
            screenOptions={{
              headerShown: false,
              headerStyle: {
                backgroundColor: appTheme.screenBackground,
              },
              headerTintColor: appTheme.fontMainColor,
              headerTitleAlign: "center",
              contentStyle: {
                backgroundColor: appTheme.screenBackground,
              },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          </Stack>
          <StatusBar
            style={currentTheme === "dark" ? "light" : "dark"}
            backgroundColor={appTheme.screenBackground}
          />
        </>
      </SoundProvider>
    </RestaurantProvider.Provider>
  );
}
