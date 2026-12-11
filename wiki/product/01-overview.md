# airlock: Overview

## In one line

A private ordering app where Acme Foods's business clients order their approved products
at their agreed prices, and Acme staff manage everything from a web panel.

## Who is Acme?

Acme Foods is a food supplier in Dubai. It delivers to hotels, restaurants and caterers
across the UAE. It sells through two divisions:

| Division | What it sells |
| -------- | ------------- |
| **Acme Frozen** | Frozen chicken, beef, lamb, seafood, vegetables, fries |
| **Acme Gourmet** | Imported premium groceries: rice, oils, cheese, sauces, pasta, drinks, and Pantry, Acme's own brand of kitchen staples: canned goods, spices, oils, honey |

Acme Pantry was a third division until 11 Dec 2026; its products are now part of Acme Gourmet
(decision log, 11 Dec 2026).

## The problem

Today Acme's clients order by WhatsApp and email. That means:

- Messy orders: free text, photos and voice notes.
- Arguments about prices.
- Phone calls asking "where is my order?"
- Offers lost in chat groups.
- Wrong branch deliveries for clients with many locations.

## The solution

airlock has **three parts**:

| Part | Who uses it | What it does |
| ---- | ----------- | ------------ |
| 📱 **Customer App** (iPhone + Android) | Acme's clients (chefs, storekeepers, buyers) | See their own products and prices, order in a few taps, track orders |
| 🖥️ **Admin Panel** (web) | Acme staff | Add clients, set products and prices, handle incoming orders |
| ✨ **AI Assistant** (inside the Customer App) | Acme's clients | Answer questions and build an order by chat |

## The golden rules

These rules make airlock what it is. Never break them.

1. **Invite only.** Nobody can sign up. Acme creates every account.
2. **Each client sees only their own products.** No public catalogue.
3. **Prices are fixed.** Acme sets a price for each client. Clients can never change it.
4. **Every order gets a unique reference number**, such as `AC-841205`.
5. **No payments in the app.** Clients pay Acme the usual way, outside the app.
6. **No ERP connection.** Acme types its own reference numbers (sales order, picklist, invoice) into the panel.
7. **Privacy between clients.** One client can never see another client's anything.

## What it is NOT

- Not an online shop for the public. No self sign-up.
- Not a payment app.
- Not connected to Acme's ERP or accounting system (that's a future, separate project).
- Not stock or warehouse management.
- Not delivery routing or driver tracking.
- No custom roles. The staff roles are fixed.
- Not multi-language or multi-currency (English only, prices in AED).
- Not a marketing website. The prototype shows website ideas, but they are not part of this build.

## How it should feel

Premium, calm and simple. Think of a five-star hotel, not a discount supermarket.

- Deep green and gold on warm cream.
- Big, clear product photos.
- One obvious next step on every screen.
- Ordering should take **under a minute** for a repeat order.

See [06-look-and-feel.md](06-look-and-feel.md).

## Useful references

| What | Where |
| ---- | ----- |
| What we promised Acme | [../proposal.md](../proposal.md) |
| The approved prototype (open it and click around) | `prototype/` → Customer App → **Design A · Classic** |
| Acme's original request, product catalogue, brochure | [../client-materials/](../client-materials/) |
| Real products and prices for three real clients | `prototype/data/CUSTOMER SAMPLE.xlsx` |

## Read next

1. [Core concepts](02-core-concepts.md): the ideas everything is built on
2. [Customer App](03-customer-app.md): every screen
3. [Admin Panel](04-admin-panel.md): every screen
4. [AI Assistant](05-ai-assistant.md): what it says and does
5. [Look & feel](06-look-and-feel.md): how to make it beautiful
