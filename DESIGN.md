# Nivara design: the public and complainant side

Scope: the public site, the complaint journey (`/start`), sign in and sign up, My cases, the case page and Profile. The staff portals and the staff login share the tokens but keep their own layouts (`docs/NIVARA_FLOW_AND_UI_PLAN.md` §9.2–9.6).

History (9 Dec 2026): a "Station Board" look and a "quiet" grey-and-blue look were both tried and dropped. The site is back on the Nivara look below, with the D1 navbar and a polished account area. The complaint journey's layout is being redesigned next (same colours and type).

## Principle

Nivara is a complaint portal. People arrive upset, often on a phone, sometimes in danger. Every page is calm, warm and plain: one main action per view, a way out (Quick exit) and a way to call for help (14566, 112) always on screen, nothing decorative competing with the task.

## Where it lives

- `web/src/app/globals.css`: the tokens (`:root`), the `@theme inline` mapping for Tailwind, and the component classes (`.btn`, `.field`, `.card`, `.tag`, `.link`, `.display`, `.page-title`, `.num`, `.skeleton`, `.rise`).
- `web/src/components/theme/`: `world.tsx` (the page wrapper and its context for portalled popups), `help-strip.tsx` (the help bar), `stage-line.tsx` (the status tracker).
- `web/src/components/public/`: navbar (`site-nav.tsx`, `mobile-menu.tsx`), footer, wordmark, hero art, Quick exit.
- `web/src/components/person/account-header.tsx`: the signed-in header and tabs.

## Colour

| Token | Value | Use |
|---|---|---|
| `paper` | `#F7F6F2` | page background (warm) |
| `surface` / `surface-2` | `#FFFFFF` / `#F1EFE9` | panels, header, inputs / help bar, quiet fills |
| `line` | `#E3E0D8` | borders and dividers |
| `ink` / `ink-2` / `ink-3` | `#14181F` / `#4A5361` / `#646C79` | text, secondary text, hints (all AA on white, paper and surface-2) |
| `brand` / `brand-deep` / `brand-soft` | `#0B5563` / `#073B46` / `#E3F0F1` | petrol: main button, links, current step, selected options, focus ring, status chips |
| `marigold` / `marigold-deep` | `#F2B544` / `#D99A1E` | decoration only, never text: the urgent-help band, the hero sun, the complainant's own dot on a case timeline |
| `night` | `#0C1A1F` | the footer, Quick exit |
| `sage`, `sand`, `clay` (+ `-soft`) | | soft accents in illustrations and quiet notes |
| `ok` / `ok-soft` | `#1F6B3A` / `#E6F2EA` | done ticks, support given |
| `warn` / `warn-soft` | `#8A5A00` / `#FBF1CF` | "not set yet" notes (safe contact) |
| `danger` / `danger-soft` | `#B42318` / `#FDE9E6` | Emergency 112 and errors only |

Never a risk colour (Critical, High, Moderate, Low) on this side.

## Type

- **Display:** Fraunces (`.display`, `.page-title`), for page titles and section headings. Fraunces has no Indian-script letters, so in hi, mr, ta and bn headings fall back to Noto Sans.
- **Body:** IBM Plex Sans; Noto Sans Devanagari, Tamil and Bengali for the Indian scripts.
- **Numbers to read back** (reference numbers, phone numbers, times): IBM Plex Mono through `.num`.
- **Sizes:** page titles 32–40 px (`.display text-[2rem] md:text-[2.5rem]`; greetings up to 44 px); panel titles 22–24 px display; body 16 px; `text-body-sm` 15 px for most UI text; `text-lead` 17 px for lead paragraphs; the smallest text is 13 px.
- **Tamil and Bengali:** `h1` and `h2` are capped a step smaller (a rule at the end of `globals.css`), because those scripts set larger.

## Shape and depth

- 1 px borders in `line`.
- Corners: 8 px for buttons and fields (`rounded-lg`), 12 px for panels (`rounded-xl`), 16–20 px only for the home page's floating facts strip and hero panels (`rounded-2xl`), round for chips, dots and avatars.
- Depth: flat panels. `shadow-raise` only for the facts strip, open menus and dialogs.
- Motion: `.rise` entrance on the home hero only; the global reduced-motion rule turns it off.

## Components

- **Help bar** (every public, journey and account page, sticky at the top): phone icon with "NHAA helpline 14566", "Emergency 112" in red, the language switcher, and Quick exit as the one dark button. On phones the words collapse to the numbers; screen readers still hear them.
- **Public navbar (D1):** a white row with a thin rule under the help bar. Wordmark (Home), My cases, How it works, Privacy and Questions with the current one underlined; Staff login as a quiet link, Sign in (My account) as a secondary button, Register a complaint as the one primary button. On phones a "Menu" button opens a full-width list ending in a large Register button.
- **Account header:** wordmark, the tabs My cases · Profile · New complaint (underlined when current), and a round menu button with initials and first name (Profile, Sign out).
- **Buttons:** primary (petrol, white text) for the one main action per view; secondary (white, line border); quiet (text only); danger (red) only for Call 112. Sizes `btn-sm`, default, `btn-lg`.
- **Panels:** white, 1 px line border, 12 px corners. Lists inside are divided by 1 px lines, never cards inside cards. A panel's footer row may sit on `paper/60`.
- **Status chip:** a `brand-soft` pill with a petrol dot and the status in words (grey dot when closed).
- **Stage line** (`StageLine`): the one status tracker, used on the home page, My cases and the case page. Passed stages are filled petrol dots, the current one is a ringed dot with its name in bold and "Now" in words, later ones are hollow. Vertical on phones, horizontal from `sm`; `vertical` keeps it vertical in narrow columns.
- **Notes:** `warn-soft` with a shield icon for "please add" (safe contact); `danger-soft` for errors and the emergency panel; `brand-soft` for information.
- **Case timeline** (`ActivityTimeline`): entries grouped by day; the marker tells who acted (Nivara: hollow, staff: petrol, you: marigold), with the time in mono.

## Pages (complainant side)

- **My cases:** greeting (display) with Register a new complaint; a safe-contact note when none is set; each complaint as one panel (title and status, reference and dates on one line, the stage line, support beside View details); the contact details on file in one row at the end.
- **Case page:** back link; title and status on one row; reference and dates on one line; "Where it stands" in a soft panel; then "What has happened" beside "About this complaint" (what it is about, support arranged) and the call buttons. Each fact appears once.
- **Profile:** name in display beside initials; sections Your details, Safe contact, Sign-in and security with an "On this page" list on wide screens.

## Rules that do not change

- Victims never see scores, bands, indicators or staff names; there is no UI for them on this side.
- Quick exit, 14566 and 112 are visible on every page.
- Five languages (en, hi, mr, ta, bn); every string comes from `messages/*.json`.
- WCAG 2.1 AA: text contrast, 3:1 field edges, visible focus, 44 px touch targets on phones, states never shown by colour alone.
- No caste or community field anywhere.
