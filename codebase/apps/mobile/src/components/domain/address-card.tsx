import { StyleSheet, View } from "react-native";
import {
  Card,
  Divider,
  IconTile,
  PressableScale,
  Radio,
  Text,
} from "@/components/ui";
import { MapPinIcon } from "@/components/icons";
import { colors, radii, shadows, space } from "@/theme";
import type { Address } from "@app/contracts";

interface Props {
  address: Address;
  /** Omit to render a read-only card, as the Account tab needs. */
  selected?: boolean;
  onPress?: () => void;
}

/**
 * A delivery address.
 *
 * Two uses, one component: the picker's radio list and the read-only list on
 * Account. Passing no `selected` drops the radio and the press behaviour,
 * which is what keeps the Account list honestly non-interactive — "addresses
 * are managed by Acme" and a tappable card there would promise otherwise.
 *
 * The whole card is the target in picker mode, so the radio never has to be
 * hit on its own.
 */
export function AddressCard({ address, selected, onPress }: Props) {
  const selectable = selected !== undefined;

  const content = (
    <Card style={[styles.card, selected && styles.cardOn]}>
      <View style={styles.head}>
        <IconTile
          size={40}
          background={selected ? colors.green : colors.cream}
          radius={radii.icon}
        >
          <MapPinIcon
            size={17}
            color={selected ? colors.card : colors.green}
          />
        </IconTile>

        <View style={styles.headText}>
          <Text variant="cardTitle" numberOfLines={1}>
            {address.label}
          </Text>
          <Text variant="micro" color={colors.muted} numberOfLines={2}>
            {address.line}
          </Text>
          <Text variant="micro" color={colors.muted} numberOfLines={1}>
            {address.area}
          </Text>
        </View>

        {selectable ? <Radio selected={Boolean(selected)} /> : null}
      </View>

      <Divider variant="dashed" style={styles.rule} />

      <View style={styles.foot}>
        <Text variant="micro" color={colors.muted} numberOfLines={1}>
          {address.siteContact}
        </Text>
        <Text variant="metaStrong" color={colors.green}>
          {address.phone}
        </Text>
      </View>
    </Card>
  );

  if (!selectable) return content;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: Boolean(selected) }}
      accessibilityLabel={`${address.label}, ${address.area}`}
      style={selected ? styles.shadowHost : undefined}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md, gap: space.sm },
  cardOn: { borderColor: colors.green },
  shadowHost: {
    borderRadius: radii.card,
    boxShadow: shadows.addressSelected.boxShadow,
  },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  headText: { flex: 1, minWidth: 0, gap: 1 },
  rule: { marginTop: 2 },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
});
