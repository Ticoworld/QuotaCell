# QuotaCell UI audit and design direction

Status: proposal for review · December 2026
Scope: the public browser app (`frontend/`, `VITE_QUOTACELL_BROWSER=1`, the Netlify build) and the creation, owner, spender and transaction flows in `main.tsx`, `CreationFlow.tsx` and `OperationDialog.tsx`.
Out of scope: contracts, the qualified beta, backend behavior. Nothing in this folder is imported by `frontend/`.

The interactive prototype lives next to this file: `index.html` (landing page) and `app.html` (application). All numbers in the prototype are sample data shaped like the public demo Pocket (739 CKB balance, 666 CKB above reserve, 261 of 600 CKB shared limit used).

---

## 1. What a first-time visitor sees today

The public URL opens on a page with an `h1` reading "QuotaCell", a "Connect wallet" button, an unlabeled-looking text field ("Open Pocket by ID or link"), and two grey buttons. There is no explanation of what QuotaCell is, who it is for, or why anyone would connect a wallet. **There is no landing page.**

The Pocket page that follows is accurate and carefully engineered — its error handling and transaction-state tracking are stronger than most production dapps — but it is written and laid out for the people who built the contract.

## 2. Findings

Severity: **P0** blocks the proposal's Section 3 promise · **P1** reads as amateur / costs trust · **P2** polish.

### Section 3 promises vs. today

| Proposal promise | Today | Gap |
| --- | --- | --- |
| How much money is in the Pocket | "Protected balance 739 CKB" | Understandable, but "protected" is jargon. **P1** |
| How much is available to spend | "Potentially spendable above occupied capacity: 666 CKB" | The real answer is **339 CKB** (the shared limit binds first). The UI never computes it. **P0** |
| Who has spending permission | Only visible to the connected owner; disconnected visitors see nothing | Spenders are called "Delegate 1 / Delegate 2" unless renamed locally. **P0** |
| Where payments can go | A raw `ckt1…` address in a `<code>` tag | No payee name, no "only here" framing. **P1** |
| Which transactions are completed or pending | List of rows with tiny status text; "Loading committed transactions from Pudge…" | No grouping of pending vs done, no progress, statuses like "Proposed" / "Uncertain" are chain vocabulary. **P0** |

### Landing / entry

- **P0** No product story, no value proposition, no visual. A DAO reviewer or a team lead cannot tell what it does without reading the README.
- **P0** The primary action on the first screen is "Connect wallet" — asking for trust before earning it.
- **P1** "Open Pocket by ID or link" expects a 32-byte hex ID. Real users receive links; the field should be secondary.
- **P1** "View Live Demo Pocket" is the most persuasive thing in the product and it is the last, least-styled button.

### Dashboard

- **P0** Two equally weighted metric cards (balance vs. allowance) make the user do the arithmetic. The single most important number — what can be spent right now, and what is limiting it — is missing.
- **P1** "Cell capacity is reserved by the on-chain Cell. It is separate from spending authority." Correct, but it is an apology for the protocol on the main screen. Explain once, behind a "Why?" affordance.
- **P1** The owner's management actions ("Add funds", "Close and recover") sit in a generic bordered box between metrics and permissions. Primary actions belong in the page header.
- **P1** The spender view shows three numbers of equal weight (remaining, max payment, shared remaining). The spender needs one: "You can pay up to X now", with the reason.
- **P1** "Technical details", "Participant names: Export / Import JSON", indexer tip hashes are all in the main column.
- **P2** Status pill "Active" is 10px green text in the corner; Pocket has no name in the header (it says "Pocket").

### Creation

- **P1** The steps (People → Spending rules → Review) start with wallets and invitation codes before the user has said what the Pocket is for. Start with intent (name, purpose), then limits, then people.
- **P1** Limits are three blank number inputs per delegate with an error message after the fact ("Check each amount…"). Show the rule relationships live: per-payment ≤ personal ≤ shared.
- **P1** The 600 CKB policy cost is disclosed as one sentence. It is a significant number for a new user and deserves a clear cost card: held, returned on close (466), stays locked (134).
- **P2** Invitation flow requires copy-pasting a `QCR1` response code. Keep the mechanism; give it a clear three-state UI (Invite → Waiting → Joined).

### Wallet connection

- **P1** The header button changes label between "Connect wallet" / "Connecting wallet…" with no explanation of which wallets work. UTXO Global is the verified wallet; this should be stated in the picker, not discovered through an error ("Only the UTXO Global…").
- **P1** After connecting, the header shows an address and an "×" that disconnects instantly — destructive action with no label.
- **P2** Role ("Owner", "Delegate 1") appears as small bold text beside the address; it should be the headline of the account chip.

### Transaction feedback

- **P0** Progress is communicated through a toast plus a notice panel with a 64-character hash. There is no visible sequence (review → wallet → sent → confirmed), so users cannot tell whether to wait, retry, or worry.
- **P1** Vocabulary: "Proposed", "Uncertain", "Not submitted", "pool-admission", "dry-run". Map to: *Waiting for your wallet*, *Sent – confirming*, *Confirmed*, *Not sent – nothing left your wallet*, *Taking longer than usual*.
- **P1** The "Send signed transaction to Pudge?" confirmation exposes RPC relaying details as the main copy. Keep the safety step, lead with what happens.

### Visual identity

- **P1** Pale blue-grey ground (`#f6f8fb`), 1px borders on every card, system font, 10–11px labels: the default look of an unstyled admin panel.
- **P1** The logo in the app header is a hexagon (`CellMark`) while the brand logo in `design-preview/logo.svg` is the three-shape blue mark. Pick one; the prototype uses the brand mark.
- **P2** Unicode glyphs as icons (`↻`, `↗`, `◈`, `×`, `!`).
- **P2** Many labels under 12px; fails comfortable reading on mobile.

### Mobile

- **P1** Header crams network chip, language select, refresh, and wallet button into 375px. The Pocket header buttons ("My Pockets", "Copy Pocket access link") wrap above the balance, pushing the key number below the fold.

## 3. Benchmarks

What we take from each — not their look, their decisions.

| Product | Lesson |
| --- | --- |
| Ramp / Brex cards | A limit is a **meter with a sentence** ("$420 left of $1,000 this month"), never two numbers. Admins see every card in a list with the same meter. |
| Mercury | Calm, dense, confident typography. Pending items sit in their own group above settled ones. |
| Monzo Pots / Revolut shared accounts | Named containers with a purpose; the name leads, the number follows. |
| Wise transfers | A transfer is a **timeline** with timestamps for each step and an honest ETA. |
| Stripe Dashboard | Technical detail (IDs, raw payloads) is one click away, never in the way. |

## 4. Design direction

### Principles

1. **Answer the question before showing the data.** Every screen leads with one sentence: "You can spend 339 CKB now. The shared limit is what's stopping more."
2. **People and payees have names.** Addresses are detail.
3. **One primary action per view.** Owner: Add funds. Spender: Pay. Visitor: Connect.
4. **Every transaction is a timeline.** Same four steps everywhere, same words.
5. **Honest by design.** Testnet and experimental status are always visible, calmly, never as a scary banner. No claims the evidence does not support.

### Language map

| Contract / current UI | Product language |
| --- | --- |
| Delegate 1 / Delegate 2 | Spender (with their name) |
| Approved recipient | Approved payee — "Payments can only go to…" |
| Shared lifetime allowance | Shared limit (lifetime — topping up doesn't reset it) |
| Personal allowance | Personal limit |
| Maximum per payment | Per-payment cap |
| Protected balance | Balance |
| Occupied capacity | Reserved by the network |
| Policy capacity (600 / 134 CKB) | Setup deposit — 466 CKB returned when you close, 134 CKB stays locked |
| Revoke permission | Pause spending (the owner can turn it back on with "Update permissions") |
| Update permissions (admin) | Raise limits / Resume spending — limits can only go up |
| Close and recover | Close Pocket |
| Proposed / Pending / Submitted | Sent — confirming |
| Uncertain | Taking longer than usual |
| Committed | Confirmed |
| Not submitted | Not sent — nothing left your wallet |

### Identity

- **Colour.** QuotaCell blue `#2457E8` as the brand field (hero, primary action, owner accents). Ink `#0C1222`. White surfaces on a warm neutral `#F4F3EF` ground. One sharp accent, signal orange `#FF6A3D`, used only for "attention" (pending, limit binding). Spenders get two fixed identity colours (blue `#2457E8`, teal `#0E9384`) used consistently in meters, avatars and activity. Dark theme: same system on `#0A0F1D`.
- **Type.** Instrument Sans (Google Fonts) for everything, tabular figures for amounts. Amounts are the largest type on any screen. Minimum 13px.
- **Shape.** 14px radius surfaces, no borders on primary cards (soft shadow), 1px hairlines only for lists.
- **Iconography.** One stroke icon set (1.75px), no Unicode glyphs.
- **Illustration.** The product itself is the illustration: the landing hero is a real dashboard composition, and the "how it works" section is a live limit simulator.

### Information architecture

```
Landing (/)
App
 ├─ Overview        role-aware: owner dashboard or spender "Pay" view
 ├─ Activity        pending group, then confirmed, filterable by person
 ├─ People & limits owner: names, pause / resume, raise limits · visitor: read-only
 ├─ Create Pocket   Basics → Limits → People → Review & create
 └─ Wallet          picker sheet · account chip with role
```

## 5. What the prototype demonstrates

- Landing page: story, live limit simulator, roles, safeguards, honest status, FAQ.
- Owner dashboard: "available now" answer with binding constraint, stacked shared-limit meter, spender cards, payees, pending + confirmed activity, owner actions.
- Spender view: single "you can pay up to" answer, locked payee, Pay flow.
- Transaction timeline with outcomes you can switch: confirmed, wallet declined, network slow.
- Wallet picker with verified/supported labelling and account chip with role.
- Create Pocket in four steps with live limit validation and a cost card.
- Visitor (not connected) read-only view.
- Responsive from 360px; light and dark.

## 6. Suggested sequencing (fits Milestone 2, weeks 5–7)

1. Week 5 — Design tokens, typography, icon set, app shell (header, nav, account chip), language map applied to `i18n.ts` (EN + 简体中文).
2. Week 6 — Overview (owner + spender), transaction timeline component replacing the notice panel + toasts, activity grouping.
3. Week 7 — Creation flow reorder + live validation, wallet picker, landing page, mobile pass, accessibility pass.

Each step is presentational; it reuses existing state from `main.tsx` (e.g. `available`, `sharedRemaining`, `delegates`, `transactionNotice`) and does not change transaction construction or signing.

## 7. Open questions for the team

- Revoke is reversible through the admin action (`mask` reactivation in `OperationDialog.tsx`), so the prototype calls it "Pause spending" with a matching "Resume". Confirm this is the wording we want on-chain-facing screens.
- Do we want a public read-only Pocket page that shows spenders and payees by name to visitors? Names are local-only today (`metadata.ts`), so visitors would see "Spender 1".
- Wallet list: confirm which wallets beyond UTXO Global and Khie we are willing to label "supported".
- Funding note from the proposal: this work is design exploration on our own time; implementation in `frontend/` should start only after the vote concludes, so it counts as new development.
