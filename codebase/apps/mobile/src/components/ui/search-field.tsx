import { StyleSheet, TextInput, View } from "react-native";
import { colors, radii, type, space } from "@/theme";
import { SearchIcon } from "@/components/icons";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

interface Props {
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  onClear?: () => void;
}

/**
 * The Shop search field. It lives inside the green header, so it is a
 * translucent white fill with a hairline border rather than a white box.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder = "Search your approved products",
  onClear,
}: Props) {
  return (
    <View style={styles.base}>
      <SearchIcon size={16} color={colors.onGreenFaint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onGreenFaint}
        style={styles.input}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={placeholder}
      />
      {value.length > 0 ? (
        <PressableScale onPress={onClear} accessibilityRole="button">
          <Text variant="metaStrong" color={colors.goldSoft}>
            Clear
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.alpha.hairlineOnGreen,
    backgroundColor: colors.alpha.fieldOnGreen,
    paddingHorizontal: space.md,
    paddingVertical: 9,
  },
  input: { ...type.body, flex: 1, color: colors.card, padding: 0 },
});
