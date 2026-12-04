# Reading Diary: plan

A personal, Duolingo-style web app that keeps me reading every day and asks for a short diary entry about what I read. XP tracks my progress. I spend coins on **real-life rewards** (a new book, running shoes, …).

---

## 1. The daily loop

1. **Read.** Start a timer, or log minutes/pages afterwards.
2. **Write the diary.** 2–3 sentences on what I read today. This **claims** the day.
3. **Get rewarded.** XP and coins, the streak goes up, the book's progress bar fills, and sometimes a badge unlocks.

> Key rule: **no diary entry, no reward.** Reflection is how I claim the day, so it is the habit that gets rewarded.

---

## 2. Two currencies (as in Duolingo)

| | **XP** | **Coins 🪙** |
|---|---|---|
| Earned by | Minutes read, plus a bonus for the diary entry | Claiming the day, daily quests, streak milestones, level-ups |
| Spent? | Never. It only goes up | Yes |
| Used for | Levels and rank (Novice → Bookworm → Scholar → Sage …) | Streak freezes, streak repair, real-life rewards |

XP is to see progress. Coins are to spend.

---

## 3. Reward shop (my real wishlist)

I create the items myself, each with a price. Examples:

| Item | Price |
|---|---|
| ☕ Nice café coffee | 100 🪙 |
| 📕 New book | 300 🪙 |
| 👟 Running shoes | 2,000 🪙 |
| 🧊 Streak freeze | 50 🪙 (max 2 held) |

- **Pin one item as the current goal.** The Today screen shows a savings bar: *"👟 Shoes: 1,240 / 2,000 · about 5 weeks to go."*
- **Redeem:** confetti and "Reward unlocked!" I buy it in real life and tick **"got it ✓"**.
- **Trophy room:** redeemed rewards with the date and how many reading days each took.
- A book I earn becomes my next reading quest.
- Option: set prices in **days of reading** ("shoes = 80 days") and let the app convert that to coins.

---

## 4. Pricing (based on 20 min/day)

| Source | Coins |
|---|---|
| Claiming a day (diary entry plus daily goal met) | ~20 |
| All 3 daily quests done (chest) | +10 |
| Streak milestone 7 / 30 / 100 / 365 days | +50 / +150 / +500 / +1,000 |
| Level-up | +100–200 (one-off) |

That is about **700–900 🪙/month**, so a book takes about 2 weeks and shoes about 2–3 months.

---

## 5. Honesty rules (I'm the only one checking)

- No coins without a diary entry.
- **Daily coin cap**, so one 4-hour binge can't buy the shoes. Consistency beats intensity.
- I can backfill **yesterday only**, nothing further back.
- XP is based on **minutes**, not pages, so skimming doesn't pay.

---

## 6. Features copied from Duolingo

- 🔥 **Streak flame** with milestone celebrations (7, 30, 50, 100, 365 days)
- 🧊 **Streak freeze**: held in advance (max 2), used automatically on a missed day
- 🔧 **Streak repair**: a missed day with no freeze can be restored for coins within 24 hours
- 🎯 **Daily goal**: Casual 10 min / Regular 20 min / Serious 30 min
- 📋 **3 daily quests**, e.g. "Read 15 min", "Save a quote", "Write 50+ words". All 3 open a chest
- ⭐ **Perfect week** badge
- 🔔 **Evening reminder**: "Your 23-day streak is at risk!"
- 📈 **Beat last week's you** (in place of leagues): "+12% minutes vs last week"

---

## 7. Diary

- One short entry per day (~280 characters by default, can be expanded), linked to the book.
- Optional prompts (pick one):
  - One idea I want to remember
  - A line that stuck with me (saved as a quote)
  - What I think happens next
  - How it made me feel (mood emoji)
- **"On this day"** shows an old entry from 1 week, 1 month or 1 year ago.
- Export everything to Markdown.

---

## 8. Badges (starter set)

First Finish · 7-day / 30-day / 100-day Streak · Early Bird (reading before 8am) · Night Owl (after 11pm) · Quote Collector (10 quotes) · Genre Explorer (3 genres) · Perfect Week · First Reward Redeemed

---

## 9. Screens

1. **Today** opens on the current book’s illustrated jacket with its title, author, current page and daily goal. Show the sequence “Read → Reflect → Earn” before logging and actual minutes, XP and coins afterward. Place the streak and pinned reward below the jacket. Daily quests arrive in v2.
2. **Shop** holds the wishlist, streak freezes and trophy room.
3. **Bookshelf** groups books into Reading, Finished and Want to read.
4. **History** offers a timeline with a book filter and a month calendar. Mark dates with entries. Selecting a date reveals the book, reflection and minutes, or an empty state. Keep existing Diary links working. Saved quotes arrive in v2.
5. **Profile** brings together level, XP, badges, reading heatmap and coin activity. Add weekly comparisons in v2.

### Shared interface

- Keep **Log reading + diary** beneath the book title on Today. When the jacket scrolls out of view, the same button docks above the bottom navigation on iPhone or at the bottom right on desktop. Keep it available on every page. After a claim, it becomes **View today’s log**.
- Use one typeface, Avenir Next with system fallbacks, in regular and semibold. Use sentence case, a paperback-inspired jacket, and an ember-orange streak flame with a gold center.
- Pip, the bookmark mascot, celebrates a saved reflection. Show a brief reward reveal with the actual amount earned. Reduced-motion mode gives the same result immediately. Return keyboard focus to the relevant action after saving.

---

## 10. Data model

| Entity | Fields |
|---|---|
| `Book` | id, title, author, totalPages, status (reading/finished/wishlist), cover, startedAt, finishedAt |
| `Session` | id, date, bookId, minutes, startPage, endPage |
| `DiaryEntry` | id, date, bookId, text, prompt, mood, quote |
| `Reward` | id, name, emoji, price, pinned, redeemedAt, gotItAt |
| `Transaction` | id, date, amount (+/-), reason (claim, quest, milestone, levelup, freeze, repair, reward) |
| `Achievement` | key, unlockedAt |
| `Settings` | dailyGoalMinutes, dailyCoinCap, reminderTime, freezesHeld |

Streak, XP and level are **calculated** from sessions and entries, not stored. The coin balance is the sum of `Transaction`. Nothing can get out of sync.

---

## 11. One codebase for Vercel and iPhone

Use Vite, React, TypeScript and Tailwind for the shared interface. Keep reading sessions, streak rules, rewards and History in the same codebase. A separate native implementation would duplicate these features and their tests. Capacitor can package the compiled web assets into an iOS app while leaving room for native plugins later. [Capacitor setup](https://capacitorjs.com/docs/getting-started)

**Current state.** The interactive prototype in [reading-diary.html](reading-diary.html) starts with sample books and reward ideas. It stores the journal in IndexedDB using the bundled Dexie 4.4.7 browser build. Offline launch, deployment and native packaging are implementation work.

### Delivery order

1. **Save the diary locally first.** Use IndexedDB through Dexie for books, sessions, entries, settings and transactions. Save the entry and its earnings together. Use the reader’s local calendar date. Verify that closing and reopening preserves entries, coin balances and streaks, and that retrying a save cannot award coins twice.
2. **Release the web app on Vercel.** Deploy the Vite build and add a web app manifest, icons and a service worker for offline launch after the first visit. On iPhone, open the Vercel URL in Safari, choose Share → Add to Home Screen, and enable Open as Web App if offered. This path requires neither Developer Mode nor an Apple Developer account. Verify a full offline log, close and reopen from the Home Screen. [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite) · [Apple Home Screen guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)
3. **Package the iPhone build with Capacitor.** Bundle the same compiled assets in the iOS target and run it from Xcode on a paired iPhone with Developer Mode enabled. For personal testing, sign with a free Apple Account using Personal Team. Free provisioning expires after seven days and requires rebuilding and reinstalling. Web releases deploy through Vercel. Updating the bundled iPhone interface requires a new iOS build. Verify offline launch, safe-area spacing, logging and History on the device. [Capacitor iOS guide](https://capacitorjs.com/docs/ios) · [Apple account guide](https://developer.apple.com/help/account/basics/about-your-developer-account/)
4. **Add cross-device sync when needed.** The laptop browser, iPhone Home Screen app and native installation each have local data. To share one diary across them, add an authenticated sync service such as Supabase. Test entering a reflection offline and reconnecting so it appears once on both devices with one coin award. See [Supabase setup](supabase/README.md) to configure account sync and run the live smoke test.

---

## 12. Roadmap

### MVP
- [x] Persistent local data and real reading dates
- [x] History timeline and calendar backed by saved entries
- [ ] Vercel deployment and offline iPhone Home Screen installation
- [ ] Add and manage books (bookshelf)
- [ ] Log a reading session with a diary entry (claims the day)
- [ ] Streak, daily goal, streak freeze (auto-use, max 2)
- [ ] XP and levels
- [ ] Coins: earn rules, daily cap, transaction log
- [ ] Reward shop: create, pin, savings bar, redeem, trophy room
- [ ] Reading heatmap
- [ ] Starter badges
- [ ] Markdown export

### iPhone delivery after web MVP
- [ ] Package the shared build with Capacitor and test on a physical iPhone

### v2
- [ ] Reading timer
- [ ] Daily quests and chest
- [ ] Streak repair
- [ ] Evening reminder notification
- [ ] Saved quotes, "On this day"
- [ ] Weekly recap / beat last week's you

### v3
- [ ] AI features: quiz from my own diary entries, end-of-book summary written from my notes
- [ ] Multi-device sync

---

## Open questions

- For a reflection below the minute goal, confirm the prototype rule: award XP and count the reading day, with zero daily claim coins.
- Set the daily coin cap and production XP curve.
- First wishlist items and prices for the starting shop?
