# Acme's contact details are set in the admin panel, and WhatsApp opens from the app and the assistant

**Date:** 11 Dec 2026 · **With:** Acme Foods, relayed by the project lead · **Channel:** functional specification "WhatsApp to contact Acme", then the project lead's answers to four questions

## Summary

Acme's phone numbers, WhatsApp numbers, email addresses, working hours and office are no
longer built into the app. An Administrator sets them on a new Contact details page in
the admin panel (D1), as a labelled, ordered list (D2). The app's Contact Acme screen and
the Acme Assistant read them, and a WhatsApp entry opens a chat with that number (D3, D4).
This supersedes D9 of [the 13 Nov entry](2026-11-13-assistant-scope.md) in part.

## Decisions

### D1 · An Administrator sets Acme's contact details; the app reads them

- **Proposal:** §3.6: Contact Acme screen with call, WhatsApp and email.
- **Acme said:** the admin should be able to add and update the contact points Acme's
  customers use, and changes should reach the app.
- **Decision:** a Contact details page in the admin panel holds them. Every staff member
  can see it; only an Administrator can change it, the same rule as delivery addresses
  and credit limits, because a wrong number reaches every client at once. One set of
  details serves every client. A change reaches the app the next time Contact Acme is
  opened, with no app release.
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/03-customer-app.md`, `product/04-admin-panel.md`

### D2 · Contact points are a labelled, ordered list

- **Decision:** each contact point is a phone number, a WhatsApp number or an email
  address, with a label such as "Orders desk" or "Accounts". There can be up to twelve,
  in the order the Administrator sets, so Acme can add a second WhatsApp line without a
  code change. Phone and WhatsApp numbers are written in international format, because
  a WhatsApp link needs the country code. The heading, subheading, working hours and
  office stay single fields; an empty one is not shown.
- **Status:** ✅ Agreed

### D3 · The assistant shows Acme's contact details on a card

- **Decision:** asked how to reach Acme, the assistant shows a contact card. Each WhatsApp
  number on it has a "Chat on WhatsApp" button; phone numbers and emails open the phone
  or mail app. When it cannot answer something, such as delivery cut-off times, its
  notice offers "Chat on WhatsApp" beside "Open Contact Acme". The numbers are on the card,
  never in the assistant's sentences.
- **Supersedes:** D9 of the 13 Nov entry, in part. Contact details are now stored, so
  the assistant gives them. Delivery cut-off times are still not stored, and it still
  points to Contact Acme for those.
- **Not changed:** D1 of the 13 Nov entry. The ✨ icon and the Acme Assistant card open
  the AI assistant, not WhatsApp.
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/05-ai-assistant.md`

### D4 · WhatsApp opens an empty chat

- **Decision:** a WhatsApp link opens a chat with Acme's number and nothing typed. The
  client writes the first message.
- **Status:** ✅ Agreed

## Open questions

- The details the app shows today came from the prototype: phone +971 4 555 0101,
  WhatsApp +971 50 555 0100, email orders@acmefoods.example. They are copied into the
  database when this is deployed. Acme to confirm or correct them on the Contact details
  page.

## Next steps

- Deploy the API and admin, then send the app change as an over-the-air update.
