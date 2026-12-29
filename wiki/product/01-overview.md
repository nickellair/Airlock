# Overview

## In one line

A closed procurement platform: each client organisation orders its own approved products
at its own fixed prices from a mobile app, staff work those orders from a web panel, and
all of it runs with no outbound connection.

## Core and pack

The platform has two layers.

- **The core** is the same for every deployment: organisations, an approved catalogue per
  organisation, fixed prices, orders with a fixed lifecycle, staff roles and an audit
  trail. These pages describe the core.
- **A domain pack** supplies what one kind of procurement needs on top: the words, the
  data, the currency and tax, the reference number formats, the assistant's prompt and the
  test cases. See [Domain packs](07-domain-packs.md).

Every example in these pages comes from the first pack, food distribution. **Acme Foods** is
a fictitious distributor that supplies hotels, restaurants and caterers through two
divisions, Acme Frozen and Acme Gourmet. Where a page says "Acme", "AED" or "carton", a
different pack would say something else. The rules stay the same.

## The problem it solves for the people ordering

Without a system like this, requests arrive by chat message and email. That means:

- Messy requests: free text, photos and voice notes.
- Disputes about prices.
- Calls asking "where is my order?"
- Wrong deliveries for organisations with many locations.

The problem airlock as a whole answers, local models for organisations that cannot use a
hosted one, is set out in the [root README](../../README.md) and [the lab](../lab/readme.md).

## The three parts

| Part | Who uses it | What it does |
| ---- | ----------- | ------------ |
| **Customer app** (Android and iOS) | People at client organisations | See their own products and prices, order in a few taps, track orders |
| **Admin panel** (web) | Staff | Onboard clients, set products and prices, work incoming orders |
| **AI assistant** (inside the customer app) | People at client organisations | Answer questions and build an order by chat |

Behind them is one API that owns the database and every rule.

## The golden rules

1. **Invite only.** Nobody signs up. Staff create every account.
2. **Each client sees only their own products.** There is no public catalogue.
3. **Prices are fixed.** Staff set a price for each client. Clients can never change it.
4. **Every order gets a unique reference.**
5. **No payments in the app.** Clients pay outside it.
6. **No link to an ERP or accounting system.** Staff type their own order number into the
   panel, and move data in and out with spreadsheets.
7. **Privacy between clients.** One client can never see anything of another's, not even
   that it exists. This holds for the assistant too, and is enforced in code, not asked of
   a model.
8. **Nothing leaves.** The running system makes no outbound connection, and that includes
   the model behind the assistant.

## What it is not

- Not a public shop, and has no self sign-up.
- Not a payment app.
- Not connected to an ERP or accounting system.
- Not stock or warehouse management.
- Not delivery routing or driver tracking.
- No custom roles. The staff roles are fixed, with permission switches on top.
- Not multi-language or multi-currency. One language and one currency per pack.

## Read next

1. [Core concepts](02-core-concepts.md): the ideas everything is built on
2. [Customer app](03-customer-app.md): every screen
3. [Admin panel](04-admin-panel.md): every screen
4. [AI assistant](05-ai-assistant.md): what it says and does
5. [Look and feel](06-look-and-feel.md): the food pack's visual language
6. [Domain packs](07-domain-packs.md): what a pack supplies
