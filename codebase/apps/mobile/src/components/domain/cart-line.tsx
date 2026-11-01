import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Divider, PressableScale, Stepper, Text, Thumb } from "@/components/ui";
import { LockIcon, TrashIcon } from "@/components/icons";
import { colors, hitSlopFor, radii, space } from "@/theme";
import { formatAed } from "@/lib/format";
import { productImage } from "@/lib/media";
import type { CartLine as Line } from "@/lib/data";

interface Props {
  line: Line;
  /** Hairline above every row but the first, so rows read as one list. */
  divided?: boolean;
  onIncrease?: (productId: string) => void;
  /** At the product's minimum this removes the line, same as the trash. */
  onDecrease?: (productId: string) => void;
  onRemove?: (productId: string) => void;
}

/**
 * One line in the cart.
 *
 * THE REMOVE CONTROL IS DELIBERATELY SEPARATED FROM THE STEPPER. Fitts's Law
 * cuts both ways here: the spec wants big targets because this is used "in
 * busy kitchens, sometimes with gloves", but a destructive action sitting
 * directly beside the buttons a client taps repeatedly to change quantity is
 * how a basket gets emptied by accident. So the trash sits on the opposite
 * side of the row from the − / + controls, and gets its hit area from hitSlop
 * rather than from being drawn large — reachable, 44pt, but not adjacent to
 * the thing it would undo.
 *
 * No confirmation dialog on it either: a removal is cheap to redo from the
 * product list, and the better pattern is undo rather than "are you sure?".
 *
 * Memoised, with handlers that take the product id, for the same reason
 * ProductRow is. The cart provider sits above the tab layout, so every tap on
 * a stepper anywhere re-renders this whole subtree; taking the id as an
 * argument lets the screen pass the provider's own stable functions, and only
 * the row that actually changed does any work.
 */
export const CartLineRow = memo(function CartLineRow({
  line,
  divided = false,
  onIncrease,
  onDecrease,
  onRemove,
}: Props) {
  const { product, quantity } = line;
  const lineTotal = product.clientPriceFils * quantity;

  return (
    <View>
      {divided ? <Divider /> : null}

      <View style={styles.row}>
        <Thumb source={productImage(product.imageUrl, product.category)} size={58} />

        <View style={styles.body}>
          <Text variant="productName" numberOfLines={2}>
            {product.name}
          </Text>
          <Text variant="micro" color={colors.muted} numberOfLines={1}>
            {product.code} · {product.packing}
          </Text>

          {/* The locked price: a real padlock, not an emoji, so it inherits
              the icon set's stroke and sits on the baseline properly. */}
          <View style={styles.locked}>
            <LockIcon size={9} color={colors.goldDk} />
            <Text variant="micro" color={colors.goldDk}>
              {formatAed(product.clientPriceFils)} / {product.unit} · fixed
            </Text>
          </View>

          <View style={styles.controls}>
            <Stepper
              quantity={quantity}
              onIncrease={onIncrease && (() => onIncrease(product.productId))}
              onDecrease={onDecrease && (() => onDecrease(product.productId))}
            />
            <Text variant="price" color={colors.ink}>
              {formatAed(lineTotal)}
            </Text>
          </View>
        </View>

        <PressableScale
          onPress={onRemove && (() => onRemove(product.productId))}
          hitSlop={hitSlopFor(20)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${product.name}`}
          style={styles.remove}
        >
          <TrashIcon size={16} color={colors.danger} />
        </PressableScale>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
    padding: space.md,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  locked: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: colors.alpha.goldWash,
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 2,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: space.sm,
  },
  // Top-right, diagonally opposite the stepper.
  remove: { paddingTop: 2 },
});
