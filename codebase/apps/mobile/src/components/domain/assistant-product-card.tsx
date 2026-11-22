import { StyleSheet, View } from "react-native";
import type { ClientProductRow } from "@app/contracts";
import { AddButton, Card, Text, Thumb } from "@/components/ui";
import { Money } from "./money";
import { colors, space } from "@/theme";
import { productImage } from "@/lib/media";
import { tapAdd } from "@/lib/haptics";
import { useCart } from "@/lib/cart/cart-context";
import { minimumFor } from "@/lib/cart/cart-state";
import { PRODUCT_CARD } from "@/lib/assistant/copy";

/**
 * A product the Acme Assistant showed.
 *
 * The Shop row's content with one action: Add, which puts in the minimum just
 * as Add on Shop does. No stepper. Raising or lowering a line is the Cart
 * screen's job, and a second tap on Add would add more without the client
 * seeing why, so once the product is in the cart the button gives way to how
 * many are there.
 *
 * The price is the client's own, read from the server for this reply.
 */
export function AssistantProductCard({ product }: { product: ClientProductRow }) {
  const cart = useCart();
  const held = cart.quantityOf(product.productId);
  const minimum = minimumFor(product);

  return (
    <Card style={styles.card}>
      <Thumb source={productImage(product.imageUrl, product.category)} size={44} />

      <View style={styles.body}>
        <Text variant="productName" color={colors.ink} numberOfLines={2}>
          {product.name}
        </Text>
        <Text variant="micro" color={colors.muted} numberOfLines={1}>
          {product.code} · {product.packing}
        </Text>
        <View style={styles.priceRow}>
          <Money fils={product.clientPriceFils} unit={product.unit} />
          {minimum > 1 ? (
            <Text variant="micro" color={colors.muted}>
              {PRODUCT_CARD.minimum(minimum)}
            </Text>
          ) : null}
        </View>
      </View>

      {held > 0 ? (
        <Text variant="metaStrong" color={colors.green}>
          {PRODUCT_CARD.inCart(held)}
        </Text>
      ) : (
        <AddButton
          onPress={() => {
            tapAdd();
            cart.add(product);
          }}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
});
