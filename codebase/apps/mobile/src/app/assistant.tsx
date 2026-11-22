import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Entrance,
  IconTile,
  PressableScale,
  Text,
  TextField,
  TypingDots,
} from "@/components/ui";
import { SparklesIcon, XIcon } from "@/components/icons";
import { AssistantSays, ClientSays } from "@/components/domain/assistant-bubble";
import { AssistantReply, type Leave } from "@/components/domain/assistant-blocks";
import { colors, gradients, hitSlopFor, MIN_TOUCH, radii, space } from "@/theme";
import { useAssistant } from "@/lib/assistant/assistant-context";
import {
  canRetry,
  latestChips,
  latestProposalReplyId,
  type Conversation,
  type Entry,
} from "@/lib/assistant/conversation";
import {
  CHIPS,
  COMPOSER,
  HEADER,
  failureText,
  greeting,
  noticeText,
} from "@/lib/assistant/copy";
import { useCart } from "@/lib/cart/cart-context";
import { useSessionClient } from "@/lib/data/queries";
import { ASSISTANT_STATES, devConversation } from "@/lib/dev/assistant-transcripts";
import { useReduceMotion } from "@/lib/use-reduce-motion";
import { useScreenState } from "@/lib/use-screen-state";
import { ASSISTANT_LIMITS } from "@app/contracts";

/** How long a reply may take before the screen says it is still coming. */
const SLOW_AFTER_MS = 8_000;

/**
 * The Acme Assistant.
 *
 * A full-screen takeover over the tabs, opened from the ✨ in every tab header
 * and the card on Shop. Dark green, after the prototype's AgentClassic: the
 * assistant's sentences on a pale panel at the left, the client's in gold at
 * the right, quick replies above the message box.
 *
 * What it adds to the prototype is the cards. The assistant says one short
 * sentence and airlock fills everything else from the client's own
 * records: products, orders, what Acme changed, addresses, the account, and the
 * cart. Items it proposes go straight into the cart; placing the order is
 * done on the Cart screen, which the cart card leads to.
 *
 * The conversation lives in AssistantProvider, not here, so closing this
 * screen loses nothing and a reply that arrives after it closed still lands.
 */
export default function AssistantScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const assistant = useAssistant();
  const cart = useCart();
  const { data: client } = useSessionClient();
  const state = useScreenState(ASSISTANT_STATES, "live");

  // A dev state is a fixed conversation, shown inert so it never touches the
  // real cart or the real conversation.
  // Memoised: a transcript is replayed through the stand-in to build it, and
  // a fresh array on every keystroke would re-render the whole thread.
  const demo = useMemo(
    () => (state === "live" ? undefined : devConversation(state)),
    [state],
  );
  const inert = demo !== undefined;
  const conversation: Conversation = demo?.conversation ?? assistant.conversation;
  const pending = demo ? demo.pending : assistant.pending;

  const [draft, setDraft] = useState("");
  const [keyboardShown, setKeyboardShown] = useState(false);
  const slow = useSlow(inert ? undefined : assistant.pendingSince);
  const list = useRef<FlatList<Entry>>(null);
  /** Entries already there when the screen opened do not replay their entrance. */
  const settled = useRef(conversation.entries.length);

  const leave: Leave = useCallback((href) => {
    router.replace(href, { withAnchor: true });
  }, []);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/shop"));

  const send = (text: string) => {
    if (inert || pending || !text.trim()) return;
    assistant.send(text);
    setDraft("");
  };

  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardShown(true);
      list.current?.scrollToEnd({ animated: true });
    });
    const hidden = Keyboard.addListener("keyboardDidHide", () => setKeyboardShown(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  // A new reply opens at its top, so a tall one is read from its first line,
  // and is announced to a screen reader. Anything else scrolls to the end.
  //
  // Keyed on the last entry's state as well as the count: a failure changes
  // the last message in place, and its "Try again" line must scroll into
  // view even though nothing was added.
  const count = conversation.entries.length;
  const tail = conversation.entries.at(-1);
  const tailState = tail?.kind === "user" ? tail.state : undefined;
  useEffect(() => {
    const index = count - 1;
    const last = conversation.entries[index];

    const timer = setTimeout(() => {
      if (last?.kind === "reply") {
        list.current?.scrollToIndex({ index, viewPosition: 0, animated: !reduceMotion });
        const words =
          last.turn.blocks.find((block) => block.kind === "text")?.text ??
          last.turn.blocks
            .map((block) => (block.kind === "notice" ? noticeText(block.code, last.turn) : null))
            .find(Boolean)?.text;
        if (words && index >= settled.current) AccessibilityInfo.announceForAccessibility(words);
      } else {
        list.current?.scrollToEnd({ animated: !reduceMotion });
      }
    }, 60);

    return () => clearTimeout(timer);
    // Only when an entry is added or the last one changes state, not on
    // every render that hands over a new conversation object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, tailState]);

  const liveCart = latestProposalReplyId(conversation);
  const chips = latestChips(conversation, cart.lines.length > 0);
  const left = ASSISTANT_LIMITS.messageChars - draft.length;

  const renderItem = ({ item, index }: { item: Entry; index: number }) => {
    let content: React.ReactNode;

    switch (item.kind) {
      case "greeting":
        content = <AssistantSays text={greeting(client)} />;
        break;

      case "user":
        content = (
          <ClientSays
            text={item.text}
            waiting={item.state === "sending"}
            failure={item.failure ? failureText(item.failure) : undefined}
            onRetry={
              !inert && canRetry(conversation, item.id)
                ? () => assistant.retry(item.id)
                : undefined
            }
          />
        );
        break;

      case "reply": {
        const asked = conversation.entries.find(
          (entry) => entry.kind === "user" && entry.id === item.replyTo,
        );
        const isLast = index === conversation.entries.length - 1;
        content = (
          <AssistantReply
            turn={item.turn}
            liveCart={!inert && item.id === liveCart}
            onResend={
              !inert && isLast && item.turn.status === "unavailable" && asked?.kind === "user"
                ? () => send(asked.text)
                : undefined
            }
            leave={inert ? () => undefined : leave}
          />
        );
        break;
      }
    }

    return <Entrance animate={index >= settled.current}>{content}</Entrance>;
  };

  return (
    <LinearGradient {...gradients.assistant} style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
          <IconTile size={36} background={colors.alpha.goldWash} radius={radii.iconSm}>
            <SparklesIcon size={17} color={colors.gold} />
          </IconTile>
          <View style={styles.headerText}>
            <Text variant="eyebrow" color={colors.goldSoft}>
              {HEADER.eyebrow}
            </Text>
            <Text variant="headerTitle" color={colors.card}>
              {HEADER.title}
            </Text>
          </View>
          <PressableScale
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={HEADER.close}
            hitSlop={hitSlopFor(32)}
            style={styles.close}
          >
            <XIcon size={15} color={colors.onGreenBody} />
          </PressableScale>
        </View>

        <FlatList
          ref={list}
          data={conversation.entries}
          keyExtractor={(entry) => entry.id}
          renderItem={renderItem}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          onScrollToIndexFailed={() => list.current?.scrollToEnd({ animated: false })}
          ListFooterComponent={
            pending ? (
              <View style={styles.waiting}>
                <TypingDots label={HEADER.typing} />
                {slow ? (
                  <Text variant="micro" color={colors.onGreenFaint}>
                    {HEADER.slow}
                  </Text>
                ) : null}
              </View>
            ) : undefined
          }
        />

        <View
          style={[
            styles.footer,
            { paddingBottom: (keyboardShown ? 0 : insets.bottom) + space.sm },
          ]}
        >
          {chips.length > 0 && !pending ? (
            <View style={styles.chips}>
              {chips.map((chip) => {
                const { label, action } = CHIPS[chip];
                const primary = chip === "review_cart";
                return (
                  <PressableScale
                    key={chip}
                    onPress={() => {
                      if (inert) return;
                      if ("send" in action) send(action.send);
                      else leave(action.go);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    style={[styles.chip, primary && styles.chipPrimary]}
                  >
                    <Text
                      variant="metaStrong"
                      color={primary ? colors.goldSoft : colors.onGreenBody}
                    >
                      {label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          ) : null}

          <View style={styles.composer}>
            <View style={styles.field}>
              <TextField
                onDark
                value={draft}
                onChangeText={setDraft}
                placeholder={COMPOSER.placeholder}
                accessibilityLabel={COMPOSER.placeholder}
                multiline
                maxLength={ASSISTANT_LIMITS.messageChars}
                editable={!inert}
                returnKeyType="send"
                submitBehavior="submit"
                onSubmitEditing={() => send(draft)}
                style={styles.input}
              />
            </View>
            <SendButton disabled={inert || pending || !draft.trim()} onPress={() => send(draft)} />
          </View>

          {draft.length >= COMPOSER.warnFrom ? (
            <Text variant="micro" color={colors.onGreenFaint} style={styles.left}>
              {COMPOSER.left(left)}
            </Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

/**
 * Send, as the prototype drew it: a small gold button beside the box. Drawn
 * here rather than with GoldButton, which is full width and meant for a
 * screen's single main action. This is that action, at the size of a word.
 */
function SendButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={COMPOSER.send}
      accessibilityState={{ disabled }}
      style={disabled && styles.sendDisabled}
    >
      <LinearGradient {...gradients.goldCta} style={styles.send}>
        <Text variant="button" color={colors.onGold}>
          {COMPOSER.send}
        </Text>
      </LinearGradient>
    </PressableScale>
  );
}

/** True once a reply has been awaited for longer than SLOW_AFTER_MS. */
function useSlow(since: number | undefined): boolean {
  // Which wait went slow. Keyed by its start, so a new wait starts quick
  // without anything having to be reset.
  const [slowSince, setSlowSince] = useState<number>();

  useEffect(() => {
    if (since === undefined) return;

    const timer = setTimeout(
      () => setSlowSince(since),
      Math.max(0, since + SLOW_AFTER_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [since]);

  return since !== undefined && slowSince === since;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.screen,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.alpha.hairlineOnGreen,
  },
  headerText: { flex: 1, gap: 1 },
  close: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.alpha.chipOnGreen,
  },
  thread: {
    gap: space.md,
    paddingHorizontal: space.screen,
    paddingVertical: space.lg,
  },
  waiting: { gap: space.xs, marginTop: space.md },
  footer: {
    gap: space.sm,
    paddingHorizontal: space.screen,
    paddingTop: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.alpha.hairlineOnGreen,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.alpha.hairlineOnGreen,
    backgroundColor: colors.alpha.chipOnGreen,
  },
  chipPrimary: {
    borderColor: colors.alpha.goldBorder,
    backgroundColor: colors.alpha.goldWash,
  },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: space.sm },
  field: { flex: 1 },
  input: { maxHeight: 96, paddingTop: space.md, paddingBottom: space.md },
  send: {
    minHeight: MIN_TOUCH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radii.control,
  },
  sendDisabled: { opacity: 0.45 },
  left: { textAlign: "right" },
});
