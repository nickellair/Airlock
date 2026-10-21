import { StyleSheet, View } from "react-native";
import { Image, type ImageSource } from "expo-image";
import { colors, radii, radials } from "@/theme";

interface Props {
  source?: ImageSource | number;
  /** Square by construction: one dimension, used for both. */
  size?: number;
  radius?: number;
  /** The flatter dome used by category tiles. */
  variant?: "product" | "tile";
}

/**
 * A square product or category image on a soft radial dome.
 *
 * Square is enforced by construction — one `size` feeds both width and height
 * — because "product photos are square" is a design rule, not a coincidence of
 * the source images.
 *
 * The dome is why cut-out PNGs on transparent backgrounds don't look like they
 * are floating. It uses `experimental_backgroundImage`: expo-linear-gradient
 * has no radial mode, and on React Native 0.86 the style prop is still
 * prefixed (it loses the prefix in 0.88 — grep `experimental_` on an upgrade).
 *
 * expo-image rather than RN's Image so that when `imageUrl` becomes a remote
 * URL in phase 2, cachePolicy and placeholder are already here.
 */
export function Thumb({
  source,
  size = 54,
  radius = radii.iconSm,
  variant = "product",
}: Props) {
  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: radius,
          experimental_backgroundImage:
            variant === "product" ? radials.thumb : radials.tile,
        },
      ]}
    >
      {source ? (
        <Image
          source={source}
          style={styles.image}
          contentFit="contain"
          transition={160}
          cachePolicy="memory-disk"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  image: { flex: 1, margin: 6 },
});
