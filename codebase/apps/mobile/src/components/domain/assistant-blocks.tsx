import { StyleSheet, View } from "react-native";
import type {
  AssistantBlock,
  AssistantNoticeCode,
  AssistantTurn,
  ContactPoint,
} from "@app/contracts";
import { Card, Divider, GreenButton, PressableScale, Text } from "@/components/ui";
import { MailIcon, PhoneCallIcon } from "@/components/icons";
import { AddressCard } from "./address-card";
import { AssistantSays } from "./assistant-bubble";
import { AssistantCartCard } from "./assistant-cart-card";
import { AssistantProductCard } from "./assistant-product-card";
import { OrderCard } from "./order-card";
import { OrderRevisionNotice } from "./order-revision-notice";
import { colors, hitSlopFor, radii, space } from "@/theme";
import { assistantOrderCard } from "@/lib/data";
import { useAcmeContact } from "@/lib/data/queries";
import { contactAction, openContact } from "@/lib/contact/open-contact";
import { formatAed } from "@/lib/format";
import {
  ACCOUNT_CARD,
  ADDRESSES_CARD,
  CONTACT_CARD,
  CONTACT_LINK,
  TRY_AGAIN,
  WHATSAPP_LINK,
  moqLines,
  noticeText,
} from "@/lib/assistant/copy";

/** Where a card's link goes. The screen leaves its modal to get there. */
export type Leave = (href: "/cart" | "/shop" | "/account/contact" | `/orders/${string}`) => void;

interface Props {
  turn: AssistantTurn;
  /** The newest reply with a cart proposal, whose card gets the button. */
  liveCart: boolean;
  /** Offered on an "unavailable" reply, to send the same message again. */
  onResend?: () => void;
  leave: Leave;
}

/** Drawn inside the cart card when there is a proposal, so not on their own. */
const ON_THE_CART: ReadonlySet<AssistantNoticeCode> = new Set([
  "moq_raised",
  "mov_shortfall",
  "no_longer_available",
]);

/**
 * One reply from the Acme Assistant: its sentence, then its cards.
 *
 * The order is the server's. A notice's words are the app's (see copy.ts);
 * the server only says which notice applies. Notices about the cart are drawn
 * on the cart card when there is one, beside the figures they are about.
 */
export function AssistantReply({ turn, liveCart, onResend, leave }: Props) {
  const proposal = turn.cartProposal;

  // One link to Contact Acme per reply, under the last notice that asks for it.
  // The daily limit comes with "see contact" as well, and two identical links
  // stacked one above the other read as a mistake.
  const contactAt = turn.blocks.findLastIndex(
    (block) => block.kind === "notice" && noticeText(block.code, turn)?.contact === true,
  );

  return (
    <View style={styles.reply}>
      {turn.blocks.map((block, index) =>
        proposal && block.kind === "notice" && ON_THE_CART.has(block.code) ? null : (
          <Block
            key={`${block.kind}-${index}`}
            block={block}
            turn={turn}
            contactLink={index === contactAt}
            onResend={onResend}
            leave={leave}
          />
        ),
      )}

      {proposal ? (
        <AssistantCartCard
          proposal={proposal}
          raised={moqLines(proposal)}
          onReview={liveCart ? () => leave("/cart") : undefined}
        />
      ) : null}
    </View>
  );
}

function Block({
  block,
  turn,
  contactLink,
  onResend,
  leave,
}: {
  block: AssistantBlock;
  turn: AssistantTurn;
  contactLink: boolean;
  onResend?: () => void;
  leave: Leave;
}) {
  switch (block.kind) {
    case "text":
      return <AssistantSays text={block.text} />;

    case "product":
      return <AssistantProductCard product={block.product} />;

    case "order":
      return (
        <OrderCard
          order={assistantOrderCard(block.order)}
          totalLines={block.order.lines.length}
          onPress={() => leave(`/orders/${block.order.reference}`)}
        />
      );

    case "revision":
      return (
        <Card style={styles.panel}>
          <OrderRevisionNotice
            revision={block.revision}
            reference={block.reference}
            onContact={() => leave("/account/contact")}
          />
        </Card>
      );

    case "addresses":
      return (
        <View style={styles.stack}>
          <Text variant="eyebrow" color={colors.goldSoft}>
            {ADDRESSES_CARD.title}
          </Text>
          {block.addresses.map((address) => (
            <AddressCard key={address.id} address={address} />
          ))}
        </View>
      );

    case "account":
      return (
        <Card style={styles.panel}>
          <Text variant="eyebrow" color={colors.muted}>
            {ACCOUNT_CARD.title}
          </Text>
          {block.accountManagerName ||
          block.paymentTerms ||
          block.creditLimitFils !== undefined ? (
            <>
              {block.accountManagerName ? (
                <Row label={ACCOUNT_CARD.manager} value={block.accountManagerName} />
              ) : null}
              {block.paymentTerms ? (
                <Row label={ACCOUNT_CARD.terms} value={block.paymentTerms} />
              ) : null}
              {block.creditLimitFils !== undefined ? (
                <Row label={ACCOUNT_CARD.credit} value={formatAed(block.creditLimitFils)} />
              ) : null}
            </>
          ) : (
            <Text variant="body" color={colors.muted}>
              {ACCOUNT_CARD.empty}
            </Text>
          )}
        </Card>
      );

    case "contact":
      return <ContactCard points={block.points} hours={block.hours} />;

    case "notice":
      return (
        <Notice
          code={block.code}
          turn={turn}
          contactLink={contactLink}
          onResend={onResend}
          leave={leave}
        />
      );
  }
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text variant="micro" color={colors.muted}>
        {label}
      </Text>
      <Text variant="bodyStrong" color={colors.ink}>
        {value}
      </Text>
    </View>
  );
}

/**
 * Acme's contact details, as an Administrator set them (decision log, 11 Dec
 * 2026 D3).
 *
 * Each WhatsApp number is a full-width green button, because opening a chat
 * is what most people asking "how do I reach you" want next, and a large
 * target in the thumb's reach is the shortest way there. Phone numbers and
 * emails are quieter rows that open the dialler or a new email. The hours
 * close the card, since they qualify everything above them.
 */
function ContactCard({ points, hours }: { points: ContactPoint[]; hours?: string }) {
  const chats = points.filter((point) => point.kind === "whatsapp");
  const others = points.filter((point) => point.kind !== "whatsapp");

  return (
    <Card style={styles.panel}>
      <Text variant="eyebrow" color={colors.muted}>
        {CONTACT_CARD.title}
      </Text>

      {chats.map((point, index) => (
        <View key={`${point.value}-${index}`} style={styles.chat}>
          <GreenButton
            label={chats.length > 1 ? `${CONTACT_CARD.whatsapp}, ${point.label}` : CONTACT_CARD.whatsapp}
            onPress={() => void openContact(point)}
          />
          <Text variant="micro" color={colors.muted} style={styles.centre}>
            {chats.length > 1 ? point.value : `${point.label}, ${point.value}`}
          </Text>
        </View>
      ))}

      {others.map((point, index) => {
        const Icon = point.kind === "email" ? MailIcon : PhoneCallIcon;
        return (
          <View key={`${point.value}-${index}`}>
            {index > 0 || chats.length > 0 ? <Divider /> : null}
            <PressableScale
              onPress={() => void openContact(point)}
              accessibilityRole="link"
              accessibilityLabel={`${contactAction(point)}, ${point.value}`}
              style={styles.contactRow}
            >
              <Icon size={15} color={colors.green} />
              <View style={styles.contactText}>
                <Text variant="micro" color={colors.muted}>
                  {point.label}
                </Text>
                <Text variant="bodyStrong" color={colors.ink}>
                  {point.value}
                </Text>
              </View>
            </PressableScale>
          </View>
        );
      })}

      {hours ? (
        <Text variant="micro" color={colors.muted}>
          {`${CONTACT_CARD.hours}: ${hours}`}
        </Text>
      ) : null}
    </Card>
  );
}

function Notice({
  code,
  turn,
  contactLink,
  onResend,
  leave,
}: {
  code: AssistantNoticeCode;
  turn: AssistantTurn;
  /** Whether this notice carries the reply's one Contact Acme link. */
  contactLink: boolean;
  onResend?: () => void;
  leave: Leave;
}) {
  const notice = noticeText(code, turn);
  // Acme's first WhatsApp number, offered beside "Open Contact Acme" so a client
  // the assistant cannot help can reach a person in one tap (11 Dec 2026 D3).
  // Cached from the Contact screen or fetched once. Offline, the hook falls
  // back to the last details this phone received, so the link stays.
  const whatsapp = useAcmeContact().data?.points.find((point) => point.kind === "whatsapp");
  if (!notice) return null;
  const contact = notice.contact === true && contactLink;

  if (notice.quiet) {
    return (
      <Text variant="micro" color={colors.onGreenFaint} style={styles.quiet}>
        {notice.text}
      </Text>
    );
  }

  return (
    <View style={styles.notice}>
      <Text variant="body" color={colors.onGreenBody}>
        {notice.text}
      </Text>
      {contact || (notice.retry && onResend) ? (
        <View style={styles.links}>
          {notice.retry && onResend ? (
            <Link label={TRY_AGAIN} onPress={onResend} />
          ) : null}
          {contact ? (
            <Link label={CONTACT_LINK} onPress={() => leave("/account/contact")} />
          ) : null}
          {contact && whatsapp ? (
            <Link label={WHATSAPP_LINK} onPress={() => void openContact(whatsapp)} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlopFor(18)}
    >
      <Text variant="metaStrong" color={colors.gold}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  reply: { gap: space.sm, alignSelf: "stretch" },
  stack: { gap: space.sm },
  panel: { padding: space.md, gap: space.sm },
  row: { gap: 1 },
  notice: {
    alignSelf: "flex-start",
    maxWidth: "88%",
    gap: space.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.card,
    borderBottomLeftRadius: radii.badge,
    borderWidth: 1,
    borderColor: colors.alpha.hairlineOnGreen,
    backgroundColor: colors.alpha.panelOnDark,
  },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: space.lg, rowGap: space.sm },
  chat: { gap: space.xs },
  centre: { textAlign: "center" },
  contactRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.xs },
  contactText: { flex: 1, minWidth: 0, gap: 1 },
  quiet: { textAlign: "center", paddingHorizontal: space.lg },
});
