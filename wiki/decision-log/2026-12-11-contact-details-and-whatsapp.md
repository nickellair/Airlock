# Contact details are set in the admin panel, and WhatsApp opens from the app and the assistant

**Date:** 11 Dec 2026

## Summary

The distributor's phone numbers, WhatsApp numbers, email addresses, working hours and office
are no longer built into the app. An Administrator sets them on a Contact details page in the
admin panel (D1), as a labelled, ordered list (D2). The app's Contact Acme screen and the Acme
Assistant read them, and a WhatsApp entry opens a chat with that number (D3, D4). This
supersedes D9 of [the 13 Nov entry](2026-11-13-assistant-scope.md) in part.

## Decisions

### D1 · An Administrator sets the contact details; the app reads them
- **Before:** the Contact Acme screen offered call, WhatsApp and email, with the details
  built into the app.
- **Need:** staff can add and update the contact points clients use, and changes reach the
  app without a release.
- **Decision:** a Contact details page in the admin panel holds them. Every staff member can
  see it; only an Administrator can change it, the same rule as delivery addresses and credit
  limits, because a wrong number reaches every client at once. One set of details serves
  every client. A change reaches the app the next time Contact Acme is opened, with no app
  release.
- **Status:** ✅ Agreed

### D2 · Contact points are a labelled, ordered list
- **Decision:** each contact point is a phone number, a WhatsApp number or an email address,
  with a label such as "Orders desk" or "Accounts". There can be up to twelve, in the order
  the Administrator sets, so a second WhatsApp line needs no code change. Phone and WhatsApp
  numbers are written in international format, because a WhatsApp link needs the country
  code. The heading, subheading, working hours and office stay single fields; an empty one is
  not shown.
- **Status:** ✅ Agreed

### D3 · The assistant shows the contact details on a card
- **Decision:** asked how to reach the distributor, the assistant shows a contact card. Each
  WhatsApp number on it has a "Chat on WhatsApp" button; phone numbers and emails open the
  phone or mail app. When it cannot answer something, such as delivery cut-off times, its
  notice offers "Chat on WhatsApp" beside "Open Contact Acme". The numbers are on the card,
  never in the assistant's sentences.
- **Supersedes:** D9 of the 13 Nov entry, in part. Contact details are now stored, so the
  assistant gives them. Delivery cut-off times are still not stored, and it still points to
  Contact Acme for those.
- **Not changed:** D1 of the 13 Nov entry. The ✨ icon and the Acme Assistant card open the
  AI assistant, not WhatsApp.
- **Status:** ✅ Agreed

### D4 · WhatsApp opens an empty chat
- **Decision:** a WhatsApp link opens a chat with the number and nothing typed. The client
  writes the first message.
- **Status:** ✅ Agreed

## Open questions

- The migration copied the details the app used to have built in (phone +971 4 555 0101,
  WhatsApp +971 50 555 0100, email orders@acmefoods.example) into the database. They are
  placeholders and should be replaced on the Contact details page in any real deployment.
