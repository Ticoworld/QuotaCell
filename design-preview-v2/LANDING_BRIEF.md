# QuotaCell landing — design plan (v4)

v3 was rejected as a template: card collections, no imagery, no wow moment, wrong mood. This plan starts from a blank page.

## Lessons from the references (studied 2026-12-22)

- **Wealthsimple**: the page is a sequence of full-bleed *chapters*, each its own colour field with one huge image (a macro photo of a card in raking light, an oversized phone cropped by the screen edge, an abstract render) and a two-line statement whose second line is muted. Products are listed as giant serif words separated by hairlines. **No cards anywhere.**
- **Revolut**: one photographed object in hard light is enough for a hero.
- **Monzo**: real people doing real work make money feel human.
- **Ramp/Mercury**: one verifiable fact up top earns authority.

## Rules for this page

1. No cards, no rounded panels, no grids of boxes. Structure comes from full-bleed fields, type scale and hairlines.
2. Every chapter has exactly one image or one interaction, and one statement.
3. Real photography (Unsplash licence) and real product UI, shown big.
4. A serif for the big words (Newsreader), a geometric sans for everything else (Jost). Tabular numbers for money.
5. Copy is short: a statement and a muted second line. No section labels.
6. Every claim is true: product numbers are sample data, ledger numbers are real Pudge transactions.

## Chapters and why each exists

| # | Chapter | Field | Image / interaction | Why |
|---|---|---|---|---|
| 1 | **Give them a budget. Keep the keys.** | Near-black | Full-bleed macro photo of a key; a live payment notice appears on it | The promise in one look. The key is the owner's control; the notice shows money moving within limits |
| 2 | **You decide four things. / CKB enforces every one.** | Warm paper | Giant serif questions on hairlines, each answered in large blue serif with an arrow | The four rules readable in five seconds, with the answers as loud as the questions |
| 2b | **One afternoon, one Pocket.** | Near-black, glow turns blue to coral | Pinned scroll story: a giant "shared limit left" number counts 339 → 264 → 203, shakes and holds on two refusals, then the owner pauses Tomás | The wow moment. You watch the rules work instead of reading about them |
| 3 | **Change your mind. / Any time, one step.** | Dusk gradient | A live phone acting out three owner actions, picked from a list beside it: pause Tomás (available drops to 145), add 200 CKB (shared limit stays 203), close and recover (1,069 CKB back, 134 locked) | Shows the owner's power instead of repeating the balance; each change ends in a wallet signature |
| 4 | **Two people. Two budgets. / One balance.** | Full-bleed photos | Two portraits side by side, each labelled with their rule | Makes it human: who spends, and what each may do |
| 4b | **For anyone who pays for things together.** | Paper | Studios / App teams / Communities as giant serif words; a photo follows the cursor on hover (inline on touch) | Lets each visitor see themselves in it, without a grid of persona cards |
| 5 | **Try to overspend. / The network won't let you.** | Charcoal | Slider over a 0-400 CKB scale of 10 CKB cells with marked limits; cells past the first broken limit turn coral; opens on a refused 180 CKB; Error 10 and Error 17 set large | The same cell language as the story, now in your hands; the real test evidence carries weight |
| 6 | **Nine transactions. / All of them public.** | Paper | Hairline ledger with real block numbers and explorer links | Authority you can check |
| 7 | **Hand out money. / Not control.** | Full-bleed photo | A small team at work, with the call to action | Ends on people and one clear action |

## Assets

Licensed photos live in `assets/`, with sources listed in `assets/CREDITS.md`.
