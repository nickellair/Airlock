# Look & Feel

Acme approved the prototype's look. Match it, then polish it.

**The vibe:** a five-star hotel kitchen. Deep emerald green, warm gold and soft cream. Calm,
confident and expensive-looking, never loud.

---

## Colours

| Colour | Hex | Use it for |
| ------ | --- | ---------- |
| **Acme Green** | `#0B3D2E` | Headers, sidebar, dark backgrounds |
| Green (lighter) | `#0F4F3B` | Gradients with Acme Green |
| Deep Green | `#072318` | Darkest backgrounds (splash, sign in) |
| **Acme Gold** | `#C8A24A` | Main buttons, active tab, highlights. **Accent only** |
| Gold (darker) | `#A9802F` | Gradients with Acme Gold |
| Soft Gold | `#E7D5A3` | Small labels on dark backgrounds |
| **Cream** | `#F8F6F1` | App background |
| Warm Grey | `#F4F2EC` | Admin Panel background |
| White | `#FFFFFF` | Cards |
| Ink | `#15201B` | Main text |
| Muted | `#7A857F` | Secondary text |
| Line | `#ECE9E1` | Borders and dividers |

**Status colours** (soft tinted pill + matching text):

| Status | Colour |
| ------ | ------ |
| Placed | Amber `#9A7414` |
| Acknowledged | Green `#1F7A52` |
| Dispatched | Blue `#3A6A92` |
| Delivered | Deep green with a ✓ |
| Error / delete | Rust `#B5462F` |

## Fonts

- **Playfair Display** (elegant serif) for screen titles, the brand name and big numbers like
  the order reference.
- **Inter** (clean sans-serif) for everything else.
- **Small labels** above sections: UPPERCASE, small and widely spaced, e.g. "YOUR REFERENCE".

## Shapes and depth

- Rounded corners everywhere: cards are gently rounded, buttons a little less, chips and
  pills fully rounded.
- Shadows are **soft, long and slightly green**, never harsh black.
- The main gold button has a soft gold glow.
- Dark screens (splash, sign in) use a subtle green gradient with a soft glow, not flat colour.

## Photos

- Product photos are **square**, bright and on clean backgrounds.
- Category tiles use big, appetising photos with the category name on top.
- If a product has no photo, use its category photo, never a broken image.
- Real Acme product photos and partner-brand logos are in `prototype/public/media/`.

## Buttons and controls

| Element | Look |
| ------- | ---- |
| Main button | Gold gradient, dark text, bold. Only **one** per screen |
| Second button | White with a thin border |
| + ADD | Small gold-outlined button that turns into a − qty + stepper |
| Chips (categories, quick replies) | Pill shape; white normally, green when selected |
| Locked price | Small 🔒 with "fixed" next to the price |
| Bottom tabs | Frosted white bar; the active tab is green with a small gold dot |

## Motion

- Short, smooth and quiet: things fade and slide in (about half a second).
- Every button reacts to a press with a tiny shrink or dip.
- Panels and sheets slide up from the bottom (app) or in from the right (admin).
- The "Order placed" screen gets a small celebratory animation on the check mark.
- Respect the phone's "reduce motion" setting.

## Admin Panel themes

| Theme | Description |
| ----- | ----------- |
| **Light** | Warm grey background, white cards, green sidebar (the prototype look) |
| **Semi-dark** | Green sidebar and top bar, light content area |
| **Dark** | Deep green and near-black surfaces, cream text, gold accents |

## Emails

Same brand: Acme logo at the top, a cream background, one gold button
(e.g. "Sign in to airlock"), and Acme's address and contact details in the footer. Keep
them short.

The **sign-in code email** is the one people see most:

- Subject: "Your airlock code: 482913"
- The code is huge and spaced out (**482 913**) in Playfair, centred
- One line under it: "Expires in 10 minutes. Didn't ask for this? You can ignore it."

## Do and don't

| ✅ Do | ❌ Don't |
| ----- | ------- |
| Lots of white space | Cram many things on one screen |
| One clear main action per screen | Several gold buttons competing |
| Gold as a highlight | Big gold backgrounds |
| Friendly, short wording | Technical or robotic messages |
| Show prices clearly with "AED" | Make prices look editable or "on sale" |
| Make statuses unmissable | Hide order status in small grey text |

## Before calling a screen done

- [ ] Uses only the Acme colours above
- [ ] Playfair for titles, Inter for text
- [ ] One clear main action
- [ ] Every button responds to a tap
- [ ] Text is easy to read (good contrast, not too small)
- [ ] Prices, references and statuses are easy to spot
- [ ] Looks good with real data: long product names, 0 items, 200 items
