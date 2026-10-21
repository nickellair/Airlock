import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radii } from "@/theme";

interface Props {
  children: React.ReactNode;
  size?: number;
  background?: string;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The small rounded tile an icon sits in — the menu rows on Account, the map
 * pin on a delivery address, the gold assistant orb.
 */
export function IconTile({
  children,
  size = 32,
  background = colors.cream,
  radius = radii.icon,
  style,
}: Props) {
  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: radius, backgroundColor: background },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
});
