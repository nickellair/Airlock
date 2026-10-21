import { Stack } from "expo-router";

/**
 * The pre-auth stack. Cross-fades rather than sliding: both screens are the
 * same dark gradient, so a horizontal push would slide one gradient over an
 * identical one and read as a glitch.
 */
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "fade" }} />
  );
}
