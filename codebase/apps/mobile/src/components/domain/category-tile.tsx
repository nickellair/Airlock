import { StyleSheet, View } from "react-native";
import { PressableScale, Text, Thumb } from "@/components/ui";
import { colors, radii, space } from "@/theme";
import { productImage } from "@/lib/media";
import type { ShopProduct } from "@/lib/data";

interface Props {
  category: string;
  count: number;
  /** The first product in the category; its photo becomes the tile. */
  lead?: ShopProduct;
  onPress?: () => void;
}

/**
 * A category tile on the horizontal rail.
 *
 * The artwork is the category's FIRST PRODUCT's photo, which is what the
 * approved design does rather than keeping a separate category-image map.
 * It also means a category Acme adds tomorrow gets a tile without anyone
 * shipping an asset for it.
 */
export function CategoryTile({ category, count, lead, onPress }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${category}, ${count} items`}
      style={styles.tile}
    >
      <View style={styles.art}>
        <Thumb
          source={lead ? productImage(lead.imageUrl, category) : undefined}
          size={62}
          radius={radii.tile}
          variant="tile"
        />
        <View style={styles.count}>
          <Text variant="microStrong" color={colors.card} style={styles.countText}>
            {count}
          </Text>
        </View>
      </View>

      <Text variant="micro" numberOfLines={2} style={styles.label}>
        {category}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: { width: 66, alignItems: "center", gap: space.xs },
  art: { position: "relative" },
  count: {
    position: "absolute",
    right: 2,
    bottom: 2,
    minWidth: 16,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: radii.badge,
    backgroundColor: colors.alpha.greenBadge,
  },
  countText: { fontSize: 8.5, lineHeight: 11 },
  label: { textAlign: "center" },
});
