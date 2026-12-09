# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: the complainant.** A person who has faced a caste atrocity in India, or someone helping them (a relative, a neighbour, a field worker). Often on a phone, sometimes on a slow connection, possibly distressed, possibly watched by the person they are complaining about. Their job: register a complaint safely, in their own words and language, and later see what is happening with it.
- **Secondary: NHAA staff** (operators, counsellors, supervisors, police liaison). They triage, decide on support and follow up, on desktop screens, in long sessions. Their portals are outside the current redesign scope.
- **Also: SIH 2026 evaluators** who see the product at the presentation (problem statement SIH26093, Ministry of Social Justice and Empowerment).

## Product Purpose

Nivara is an integrated portal for the National Helpline Against Atrocities (NHAA 14566). The public side lets a person register a complaint by writing or speaking, organises their own words into a complaint without writing anything for them, gives them a reference number, and shows them in their account where each complaint stands. Behind it, a channel-independent module reads text and voice for warning signs, computes a Stress Vulnerability Index with deterministic rules, and puts the people at highest risk in front of a human first. Success: a frightened person files a complete complaint without being questioned by a machine, and the most at-risk people are seen soonest.

## Positioning

The AI never talks to the person and never shows them a score. It only listens for danger and organises the person's own words; every action is approved by a human. The person always sees a calm, plain account of their case, never an assessment of them.

## Operating Context

- Complaint journey: Before you begin → Tell us what happened (Write or Speak) → Organise → Details → Review → Registered. A complainant account is needed to file.
- My cases and a page per case replace public tracking by reference number.
- Quick exit on every public page (leaves at once, opens a neutral site; Back does not return).
- The helpline numbers 112 (emergency) and 14566 (NHAA) are always reachable.
- Five languages across the whole site: English (default), Hindi, Marathi, Tamil, Bengali (Devanagari, Tamil and Bengali scripts).
- Built in Next.js 16 (App Router), React, Tailwind, next-intl; deployed on free tiers only.

## Capabilities and Constraints

- Two inputs only: live text and live voice. No questionnaire; the portal asks no questions.
- Never show a complainant a score, band, indicator, staff name, case note or diagnostic wording.
- AI never writes text the person sees; all person-facing text is pre-written and translated.
- No caste or community field anywhere. Synthetic data only in demos and tests.
- Everything must stay free (no paid services).
- Staff portals use risk colours (Critical, High, Moderate, Low) as their only loud colours; the complainant side never shows risk colours.

## Brand Commitments

- Name: **Nivara**. The lotus mark stays.
- Quick exit, 112 and 14566 stay visible on every public and complainant page.
- Calm, simple, non-judgemental wording.
- The previous "calm instrument" look (petrol night band, marigold, Fraunces, cream paper; docs/NIVARA_FLOW_AND_UI_PLAN.md §9) is **not binding** for the public and complainant side as of 9 Dec 2026: it may be replaced.

## Evidence on Hand

- Real product content: the journey copy, consent text, emergency options and status wording in `web/messages/*.json` (five languages).
- The lotus mark and wordmark in `web/src/components/public/wordmark.tsx`.
- No testimonials, user numbers, partner logos or press. Never invent them.

## Product Principles

1. Safety before everything: a way out and a way to call for help are always one tap away.
2. The person's own words, never a machine's: the interface organises and reflects, it does not interpret them back.
3. Calm, not clinical: plain language and a steady pace for someone in distress.
4. Honest about what happens next: every status says what it means for the person, and nothing promises what the system cannot do.
5. Works for everyone: any of five languages, a cheap phone, a weak connection.

## Accessibility & Inclusion

WCAG 2.1 AA on all public, portal and staff pages (NFR-ACC-01): contrast on every token pair, full keyboard access, visible focus, 44 px touch targets on phones, reduced motion respected, text that fits in all five scripts.
