import { StyleSheet, View } from "react-native";
import { Image, type ImageSource } from "expo-image";
import { radii, radials } from "@/theme";

interface Props {
  source?: ImageSource | number;
  /** Square by construction: one dimension, used for both. */
  size?: number;
  radius?: number;
  /** The flatter dome used by category tiles. */
  variant?: "product" | "tile";
}

/**
 * A square product or category image.
 *
 * Square is enforced by construction, one `size` feeding both width and
 * height, because "product photos are square" is a design rule rather than a
 * coincidence of the source images.
 *
 * The photo fills the tile and is clipped to the radius. No frame, no inset.
 * It used to carry both: a hairline border and a 6pt margin inside it. The
 * margin was there to float cut-out PNGs on their transparency, except the
 * bundled assets are not transparent. Every one of them is an opaque 250x250
 * square, checked at the pixel: the product cut-outs are solid white to the
 * corner and the category photos are full-bleed. So the inset only ever drew
 * a white ring, and the border drew a box around that ring. Removing both
 * gives the photo the space the row was already spending on it.
 *
 * The radial dome stays for the one case it still earns, which is no image at
 * all, where media.ts returns undefined rather than a path that cannot
 * resolve. It uses `experimental_backgroundImage`: expo-linear-gradient has
 * no radial mode. RN 0.88 declares the unprefixed `backgroundImage` too, but
 * keeps this alias working, see src/theme/gradients.ts.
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
          contentFit="cover"
          transition={160}
          cachePolicy="memory-disk"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: "hidden" },
  image: { flex: 1 },
});
