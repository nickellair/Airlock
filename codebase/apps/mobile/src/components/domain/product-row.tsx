import { StyleSheet, View } from "react-native";
import { AddButton, Card, Entrance, Stepper, Text, Thumb } from "@/components/ui";
import { Money } from "./money";
import { colors, radii, space } from "@/theme";
import { productImage } from "@/lib/media";
import type { ShopProduct } from "@/lib/data";

interface Props {
  product: ShopProduct;
  /** Stagger index. Capped by the component so a long list never crawls. */
  index?: number;
  /** Non-zero renders the stepper in place of + ADD. */
  quantity?: number;
  onAdd?: () => void;
  onIncrease?: () => void;
  /** At the product's minimum this removes the line, so the row returns to + ADD. */
  onDecrease?: () => void;
}

/**
 * A product in the approved range.
 *
 * Ported from the approved prototype's ProductCard.tsx: a compact row with a
 * 54pt square thumb, not a large-image grid card. The wiki's prose asks for a
 * "square photo (large, crisp)", but the prototype is the approved design
 * reference and this is what Acme signed off — the large-image treatment belongs
 * to Design B, which was not approved. Raised for Acme at review.
 *
 * The + ADD to stepper swap happens in place, on the row, which is the
 * closest feedback can sit to the action that caused it.
 */
export function ProductRow({
  product,
  index = 0,
  quantity = 0,
  onAdd,
  onIncrease,
  onDecrease,
}: Props) {
  const active = quantity > 0;
  const source = productImage(product.imageUrl, product.category);

  return (
    <Entrance delay={Math.min(index * 30, 150)}>
      <Card style={[styles.row, active && styles.rowActive]}>
        <Thumb source={source} size={54} />

        <View style={styles.body}>
          {product.tag ? (
            <View style={styles.tag}>
              <Text variant="microStrong" color={colors.goldDk}>
                {product.tag}
              </Text>
            </View>
          ) : null}

          <Text variant="productName" numberOfLines={2}>
            {product.name}
          </Text>

          <Text variant="micro" color={colors.muted} numberOfLines={1}>
            {product.code} · {product.packing}
          </Text>

          <Money fils={product.clientPriceFils} unit={product.unit} />

          {product.moq ? (
            <Text variant="micro" color={colors.warn}>
              Min {product.moq}
            </Text>
          ) : null}
        </View>

        {active ? (
          <Stepper
            quantity={quantity}
            onIncrease={onIncrease}
            onDecrease={onDecrease}
          />
        ) : (
          <AddButton onPress={onAdd} />
        )}
      </Card>
    </Entrance>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm + 2,
    padding: space.sm,
    borderRadius: radii.control + 2,
  },
  rowActive: { borderColor: colors.green2 },
  body: { flex: 1, minWidth: 0, gap: 1 },
  tag: {
    alignSelf: "flex-start",
    backgroundColor: colors.alpha.goldWash,
    borderRadius: radii.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 2,
  },
});
