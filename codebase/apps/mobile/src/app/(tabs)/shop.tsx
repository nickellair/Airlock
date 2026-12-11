import { useCallback, useEffect, useMemo, useState } from "react";
import { Dimensions, FlatList, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Card,
  Chip,
  EmptyState,
  GreenButton,
  GreenHeader,
  SearchField,
  Skeleton,
  Text,
} from "@/components/ui";
import { MapPinIcon, SearchIcon } from "@/components/icons";
import { AnnouncementCard } from "@/components/domain/announcement-card";
import { AssistantButton, AssistantCard } from "@/components/domain/assistant";
import { CategoryTile } from "@/components/domain/category-tile";
import { DivisionCard } from "@/components/domain/division-card";
import { LoadFailure } from "@/components/domain/load-failure";
import { ProductRow } from "@/components/domain/product-row";
import { ANNOUNCEMENTS, type ShopProduct } from "@/lib/data";
import { useAddresses, useProducts, useSessionClient } from "@/lib/data/queries";
import { useCart } from "@/lib/cart/cart-context";
import { useFavourites } from "@/lib/use-favourites";
import {
  categories,
  categoryLead,
  divisions,
  filterProducts,
  sections,
} from "@/lib/data/selectors";
import { colors, scrollBottomInset, space } from "@/theme";
import { useScreenState } from "@/lib/use-screen-state";

const STATES = [
  "default",
  "loading",
  "searching",
  "empty-search",
  "category",
  "cart-active",
] as const;

/**
 * Shop — the client's personal catalogue: "only their approved products, at
 * their prices".
 *
 * A SectionList, not a ScrollView wrapping a map: this client's range is 259
 * products, and everything above the list rides in ListHeaderComponent so it
 * scrolls with the content while staying virtualised.
 */
export default function Shop() {
  const state = useScreenState(STATES, "default");
  const insets = useSafeAreaInsets();
  const {
    data: products = [],
    isPending,
    isError,
    error,
    refetch,
  } = useProducts();
  const { data: addresses = [] } = useAddresses();
  const { data: client } = useSessionClient();
  const cart = useCart();

  const [query, setQuery] = useState(
    state === "searching" ? "chicken" : state === "empty-search" ? "salmon" : "",
  );
  const [category, setCategory] = useState<string | undefined>(
    state === "category" ? "Poultry & Chicken" : undefined,
  );
  const [division, setDivision] = useState<string | undefined>(undefined);

  /**
   * The category the chip rail hoists to the front.
   *
   * The rail is ordered by item count, so a small category like Non-food sits
   * far off the right edge. Arriving there from the landing left the rail
   * reading as though nothing was selected at all, which breaks the one thing
   * navigation-patterns asks of it: the user should always be able to see
   * where they are. The arriving category is pulled to the front, right after
   * All, where it is visible without scrolling.
   *
   * Set when the rail appears and then held, rather than recomputed on every
   * tap. A rail that re-sorts on selection slides the chip out from under the
   * finger that just tapped it, and both jakobs-law and the consistency rule
   * in navigation-patterns argue against navigation that moves underneath
   * someone. Hoisting only on arrival buys the visibility and never moves a
   * chip anyone is touching.
   */
  const [hoisted, setHoisted] = useState<string | undefined>(
    state === "category" ? "Poultry & Chicken" : undefined,
  );

  const chooseCategory = (name: string) => {
    setCategory(name);
    setHoisted(name);
  };

  /**
   * Whether the list has finished arriving.
   *
   * The row entrance belongs to the list appearing, not to every row that
   * crosses the viewport. Rows mount and unmount as they scroll, so leaving
   * the animation on meant each one faded in again on the way back up, and
   * paid for an Animated.Value and a timing to do it. animation-principles:
   * do not animate for the sake of it, and test on low-powered devices.
   */
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 700);
    return () => clearTimeout(timer);
  }, []);

  // The designed loading state and a real pending fetch render the same
  // skeleton, so the screen has one answer rather than two.
  const loading = state === "loading" || isPending;
  const searching = query.trim() !== "";
  // The landing block (announcements, assistant, divisions, category rail) is
  // the browse entry point; a search or a chosen category replaces it with
  // results, exactly as the approved design does.
  const showLanding = !searching && !category;

  const visible = useMemo(
    () => filterProducts(products, { query, category, division }),
    [products, query, category, division],
  );

  const divisionRow = useMemo(() => divisions(products), [products]);
  const categoryRail = useMemo(
    () => categories(filterProducts(products, { division })),
    [products, division],
  );
  const grouped = useMemo(() => sections(visible, showLanding), [visible, showLanding]);

  const chipRail = useMemo(() => {
    const names = categoryRail.map((c) => c.name);
    // A hoisted category can fall out of the rail when the division changes,
    // so it only leads when it is still one of the options.
    const lead = hoisted && names.includes(hoisted) ? [hoisted] : [];
    return ["All", ...lead, ...names.filter((n) => n !== hoisted)];
  }, [categoryRail, hoisted]);

  /**
   * One row, with the cart's own action functions passed straight through.
   *
   * Not `onAdd={() => cart.add(item)}`. A closure built here is a new value on
   * every render, so every mounted row would fail ProductRow's memo check and
   * re-render for one tap. These come from the provider and never change
   * identity, which leaves `quantity` as the only prop that moves, and it
   * moves for exactly one row.
   */
  const { add, increase, decrease, quantityOf } = cart;
  const { favourites, toggle } = useFavourites();

  const renderProduct = useCallback(
    ({ item, index }: { item: ShopProduct; index: number }) => (
      <View style={styles.rowWrap}>
        <ProductRow
          product={item}
          index={index}
          animate={!settled}
          quantity={quantityOf(item.productId)}
          onAdd={add}
          onIncrease={increase}
          onDecrease={decrease}
          favourite={favourites.has(item.productId)}
          onToggleFavourite={toggle}
        />
      </View>
    ),
    [settled, quantityOf, add, increase, decrease, favourites, toggle],
  );

  const width = Dimensions.get("window").width - space.screen * 2;
  // The floating order bar is rendered by the tabs layout from the cart, so
  // the clearance under the list has to be decided by that SAME cart. Asking a
  // different question here (the old check was `state === "cart-active"`) left
  // the bar visible on a plain /shop with no space reserved for it, sitting on
  // top of the last product row. Now that the cart is live, emptying it also
  // reclaims the clearance on the next render.
  const orderBarVisible = cart.lines.length > 0;

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <View style={styles.location}>
              <MapPinIcon size={11} color={colors.goldSoft} />
              <Text variant="micro" color={colors.onGreenMuted} numberOfLines={1}>
                {addresses[0]?.area ?? "Dubai, UAE"}
              </Text>
            </View>
            <Text variant="headerTitle" color={colors.card} numberOfLines={1}>
              {client?.name ?? "Your account"}
            </Text>
          </View>
          <AssistantButton />
        </View>

        <View style={styles.search}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
          />
        </View>
      </GreenHeader>

      {/* The chip row only appears once browsing has narrowed to a category or
          a search, which is when switching quickly is useful. On the landing
          it would duplicate the tile rail below it. */}
      {!showLanding ? (
        <View style={styles.chipRow}>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={chipRail}
            keyExtractor={(c) => c}
            contentContainerStyle={styles.chipContent}
            renderItem={({ item }) => (
              <Chip
                label={item}
                selected={item === "All" ? !category : category === item}
                onPress={() => setCategory(item === "All" ? undefined : item)}
              />
            )}
          />
        </View>
      ) : null}

      {loading ? (
        <ShopSkeleton />
      ) : isError && products.length === 0 ? (
        <LoadFailure
          title="Your products didn't load."
          error={error}
          onRetry={() => void refetch()}
        />
      ) : (
        <SectionList
          sections={grouped}
          keyExtractor={(item) => item.productId}
          stickySectionHeadersEnabled={false}
          /* This range is 195 rows and the default window is 21 screens, which
             mounts very nearly all of them at once. Every cart tap then had to
             reconcile the lot, which is where the 15 second list updates in
             the Metro log came from. Three screens either side is ample runway
             for a flick and bounds the work to something a phone finishes
             inside a frame. */
          windowSize={7}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: scrollBottomInset(insets.bottom, orderBarVisible) },
          ]}
          ListHeaderComponent={
            showLanding ? (
              <View style={styles.landing}>
                <FlatList
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={width + space.sm}
                  decelerationRate="fast"
                  data={ANNOUNCEMENTS}
                  keyExtractor={(a) => a.id}
                  contentContainerStyle={styles.announcements}
                  ItemSeparatorComponent={() => <View style={styles.gap} />}
                  renderItem={({ item }) => (
                    <AnnouncementCard announcement={item} width={width} />
                  )}
                />

                <View style={styles.assistant}>
                  <AssistantCard />
                </View>

                <Section title="Shop by division">
                  <View style={styles.divisionRow}>
                    {divisionRow.map((d) => (
                      <DivisionCard
                        key={d.name}
                        name={d.name}
                        count={d.count}
                        selected={division === d.name}
                        onPress={() =>
                          setDivision(division === d.name ? undefined : d.name)
                        }
                      />
                    ))}
                  </View>
                </Section>

                <Section
                  title="Shop by category"
                  trailing={`${categoryRail.length} categories`}
                >
                  <FlatList
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    data={categoryRail}
                    keyExtractor={(c) => c.name}
                    contentContainerStyle={styles.rail}
                    renderItem={({ item }) => (
                      <CategoryTile
                        category={item.name}
                        count={item.count}
                        lead={categoryLead(products, item.name)}
                        onPress={() => chooseCategory(item.name)}
                      />
                    )}
                  />
                </Section>
              </View>
            ) : (
              <View style={styles.resultsHead}>
                <Text variant="sectionTitle">
                  {searching ? "Search results" : (category ?? "All approved products")}
                </Text>
                <Text variant="meta" color={colors.muted}>
                  {visible.length} items
                </Text>
              </View>
            )
          }
          renderSectionHeader={({ section }) =>
            section.category ? (
              <View style={styles.sectionHead}>
                <Text variant="sectionTitle">{section.category}</Text>
                <Text variant="meta" color={colors.muted}>
                  {section.data.length} items
                </Text>
              </View>
            ) : null
          }
          renderItem={renderProduct}
          ListEmptyComponent={
            searching ? (
              <ZeroResults query={query} onBrowse={() => setQuery("")} />
            ) : (
              <EmptyState
                title="No products yet."
                body="Acme hasn't added products to your account yet. Contact your account manager."
              />
            )
          }
        />
      )}
    </View>
  );
}

/**
 * The zero-results state.
 *
 * The spec's copy points at the Acme Assistant, which the ✨ in the header
 * opens, and a working escape route sits beside it. A zero-results
 * screen with no way forward is the one state most often left as a dead end,
 * and browsing is the alternative actually available here.
 */
function ZeroResults({ query, onBrowse }: { query: string; onBrowse: () => void }) {
  return (
    <EmptyState
      icon={<SearchIcon size={30} color={colors.muted} />}
      title={`No products match "${query.trim()}".`}
      body="Ask the Acme Assistant or contact your account manager."
      action={<GreenButton label="Browse all products" onPress={onBrowse} />}
    />
  );
}

function Section({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="sectionTitle">{title}</Text>
        {trailing ? (
          <Text variant="meta" color={colors.muted}>
            {trailing}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Grey shapes in the final layout's geometry, never a blank screen. */
function ShopSkeleton() {
  return (
    <View style={styles.skeleton}>
      <Skeleton height={104} radius={18} />
      <Skeleton height={76} radius={18} />
      <View style={styles.skeletonRail}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} width={62} height={62} radius={16} />
        ))}
      </View>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Card key={i} style={styles.skeletonRow}>
          <Skeleton width={54} height={54} radius={11} />
          <View style={styles.skeletonBody}>
            <Skeleton width="78%" />
            <Skeleton width="44%" height={9} />
            <Skeleton width="30%" height={13} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  headerText: { flex: 1, minWidth: 0 },
  location: { flexDirection: "row", alignItems: "center", gap: 3 },
  search: { marginTop: space.sm },
  chipRow: {
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  chipContent: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: 6 },
  list: { paddingTop: space.md },
  landing: { gap: space.lg, marginBottom: space.xs },
  announcements: { paddingHorizontal: space.screen },
  // The landing's one block that did not carry the page gutter, so it ran
  // edge to edge while the carousel above it and the division cards below it
  // were both inset. layout-grid: align to the grid, and keep the margin
  // consistent, since nothing here is a deliberate full-bleed treatment.
  assistant: { paddingHorizontal: space.screen },
  gap: { width: space.sm },
  section: { gap: space.sm },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    paddingBottom: space.xs,
  },
  divisionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    paddingHorizontal: space.screen,
  },
  rail: { paddingHorizontal: space.screen, gap: space.md },
  resultsHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.screen,
    paddingBottom: space.sm,
  },
  rowWrap: { paddingHorizontal: space.screen, paddingBottom: space.sm },
  skeleton: { padding: space.screen, gap: space.md },
  skeletonRail: { flexDirection: "row", gap: space.md },
  skeletonRow: { flexDirection: "row", gap: space.md, padding: space.sm },
  skeletonBody: { flex: 1, gap: 6, justifyContent: "center" },
});
