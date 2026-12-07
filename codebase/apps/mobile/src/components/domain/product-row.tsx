import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { AddButton, Card, Entrance, Stepper, Text, Thumb } from "@/components/ui";
import { FavouriteButton } from "./favourite-button";
import { Money } from "./money";
import { colors, radii, space } from "@/theme";
import { productImage } from "@/lib/media";
import type { ShopProduct } from "@/lib/data";

interface Props {
  product: ShopProduct;
  /** Stagger index. Capped by the component so a long list never crawls. */
  index?: number;
  /** False after the list has settled, so a scrolled-in row does not re-animate. */
  animate?: boolean;
  /** Non-zero renders the stepper in place of + ADD. */
  quantity?: number;
  onAdd?: (product: ShopProduct) => void;
  onIncrease?: (productId: string) => void;
  /** At the product's minimum this removes the line, so the row returns to + ADD. */
  onDecrease?: (productId: string) => void;
  /** Whether the heart on the photo is filled. */
  favourite?: boolean;
  /** Absent means no heart at all, for a row that only displays. */
  onToggleFavourite?: (productId: string) => void;
}

/**
 * A product in the approved range.
 *
 * Ported from the approved prototype's ProductCard.tsx: a compact row with a
 * 54pt square thumb, not a large-image grid card. The wiki's prose asks for a
 * "square photo (large, crisp)", but the prototype is the approved design
 * reference and this is what Acme signed off, the large-image treatment belongs
 * to Design B, which was not approved. Raised for Acme at review.
 *
 * The + ADD to stepper swap happens in place, on the row, which is the
 * closest feedback can sit to the action that caused it.
 *
 * MEMOISED, AND THE HANDLERS TAKE THEIR SUBJECT. The two go together. A cart
 * tap re-renders Shop, which hands every mounted row a fresh set of props; if
 * those props include per-row closures like `() => add(product)`, every row
 * fails the memo comparison and re-renders, which with this list meant a
 * couple of hundred rows for one tap. Taking the product or its id as an
 * argument lets Shop pass the cart's own action functions, whose identity
 * never changes, so only the row whose quantity actually moved re-renders.
 * The heart follows the same rule: `onToggleFavourite` takes the id.
 */
export const ProductRow = memo(function ProductRow({
  product,
  index = 0,
  animate = true,
  quantity = 0,
  onAdd,
  onIncrease,
  onDecrease,
  favourite = false,
  onToggleFavourite,
}: Props) {
  const active = quantity > 0;
  const source = productImage(product.imageUrl, product.category);

  return (
    <Entrance delay={Math.min(index * 30, 150)} animate={animate}>
      <Card style={[styles.row, active && styles.rowActive]}>
        <View>
          <Thumb source={source} size={54} />
          {onToggleFavourite ? (
            <FavouriteButton
              productId={product.productId}
              name={product.name}
              favourite={favourite}
              onToggle={onToggleFavourite}
            />
          ) : null}
        </View>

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
            onIncrease={onIncrease && (() => onIncrease(product.productId))}
            onDecrease={onDecrease && (() => onDecrease(product.productId))}
          />
        ) : (
          <AddButton onPress={onAdd && (() => onAdd(product))} />
        )}
      </Card>
    </Entrance>
  );
});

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
