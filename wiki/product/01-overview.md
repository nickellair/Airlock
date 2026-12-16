# Overview

## In one line

A closed ordering platform: each client business orders its own approved products at its
own fixed prices from a mobile app, and staff run everything from a web panel.

## The example business

Every example in these pages comes from the food distribution pack. **Acme Foods** is a
fictitious food distributor that supplies hotels, restaurants and caterers. It sells
through two divisions:

| Division | What it sells |
| -------- | ------------- |
| **Acme Frozen** | Frozen chicken, beef, lamb, seafood, vegetables, fries |
| **Acme Gourmet** | Imported groceries and kitchen staples: rice, oils, cheese, sauces, pasta, drinks, canned goods, spices, honey |

A different pack would rename these things and bring different data. The rules on this page
stay the same.

## The problem it solves

Without a system like this, business clients order by chat message and email. That means:

- Messy orders: free text, photos and voice notes.
- Disputes about prices.
- Calls asking "where is my order?"
- Wrong deliveries for clients with many locations.

## The three parts

| Part | Who uses it | What it does |
| ---- | ----------- | ------------ |
| **Customer app** (Android and iOS) | People at client businesses | See their own products and prices, order in a few taps, track orders |
| **Admin panel** (web) | Staff | Onboard clients, set products and prices, work incoming orders |
| **AI assistant** (inside the customer app) | People at client businesses | Answer questions and build an order by chat |

Behind them is one API that owns the database and every business rule.

## The golden rules

1. **Invite only.** Nobody signs up. Staff create every account.
2. **Each client sees only their own products.** There is no public catalogue.
3. **Prices are fixed.** Staff set a price for each client. Clients can never change it.
4. **Every order gets a unique reference**, such as `AC-841205`.
5. **No payments in the app.** Clients pay outside it.
6. **No ERP connection.** Staff type their own sales order number into the panel, and move
   data in and out with spreadsheets.
7. **Privacy between clients.** One client can never see anything of another's, not even
   that it exists. This holds for the assistant too, and is enforced in code rather than
   asked of a model.

## What it is not

- Not a public shop, and has no self sign-up.
- Not a payment app.
- Not connected to an ERP or accounting system.
- Not stock or warehouse management.
- Not delivery routing or driver tracking.
- No custom roles. The staff roles are fixed, with permission switches on top.
- Not multi-language or multi-currency. English only, one currency per pack.

## Read next

1. [Core concepts](02-core-concepts.md): the ideas everything is built on
2. [Customer app](03-customer-app.md): every screen
3. [Admin panel](04-admin-panel.md): every screen
4. [AI assistant](05-ai-assistant.md): what it says and does
5. [Look and feel](06-look-and-feel.md): the food pack's visual language
