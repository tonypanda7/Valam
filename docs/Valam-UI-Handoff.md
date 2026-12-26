# Valam · UI design handoff

Android-first personal finance · 26 December 2026 · Product baseline 819ae29

## 01 / Brief / What changes

Design for someone who wants to know where their money went, fix a mistaken transaction and move on. The first screen should help them act. Charts belong on Analytics. Questions belong on Ask.

### The six destinations

| Tab | User’s question | First visible content |
|---|---|---|
| H · Home | What needs my attention? | Current month, quick actions, pending review, recent activity |
| T · Transactions | Who did I pay, and from where? | Search, time filters, chronological payments |
| A · Analytics | Where is my money going? | Net spending, comparison, trend, category breakdown |
| Q · Ask | How much did I spend on a specific thing? | Question field, microphone, examples or answer with evidence |
| B · Budget | What can I spend and what’s due? | Limit remaining, calendar, bills, goals, forecast |
| S · Settings | What have I connected or shared? | Identity, accounts, imports, reminders, preferences |

### How to read this document

- **Keep** means a capability exists in the current build. Retain its behavior, even when the layout changes.
- **Move** means an existing capability gets a new home. The current app has four tabs. The six-tab shell is the design target.
- **Proposed** marks a new interaction or refinement for the designer. Do not treat it as shipped. The six layout studies are illustrative, not screenshots.
- **Rule** identifies a data or safety constraint. Never solve missing information by inventing it.

### Scope

Keep the illustrated landing sequence, authentication, first-use setup, editable clock and ivory/forest visual identity. Preserve the familiar transaction cards, category review, budget calendar and account controls. Use synthetic names and numbers in mockups.

> The deliverable is a six-destination app, not six frames. Include the child screens, sheets, permission prompts, confirmation dialogs and recovery states listed below.

## 02 / Navigation / Where every action lives

Use one persistent bottom bar on all six roots. A person should be able to get from any root to another in one tap. Keep transaction creation separate from navigation.

### Migration map

| Today | Target | Interaction |
|---|---|---|
| Home → expense chart, category chart | A · Analytics | Move both charts and all period controls. Remove them from Home entirely. |
| Settings → Insights | A · Analytics | Merge net spending, paid vs linked, prior month and category values. Put bill and limit alerts in Budget. |
| Home / Settings → Ask Valam | Q · Ask | Replace the modal with a root. Keep a Home shortcut if space permits. |
| Settings → Spending plan | B · Budget | Put monthly and category limits, goals, bills and Forecast under one roof. |
| Settings → Bills & Reminders | B · Bills | Keep a Settings shortcut to the same bill list. Do not create another bill record. |
| Home / Transactions → Sync SMS | I · Import | Open the same importer with SMS selected. Home → Import opens the file choices. |
| Settings → Accounts / Import history | S · Settings | Link the same accounts, snapshots, coverage and source removal screens. |
| Review banner / Settings badge | R · Review | One queue. Opening either entry point shows the same count and decisions. |

### Shell behavior · proposed

- **Order:** Home · Transactions · Analytics · Ask · Budget · Settings. Icons: house, receipt, chart, message, wallet, sliders. Use a dark pine bar with an ivory selected pill. Ask is a tab, not a floating microphone.
- At 360 dp, six long labels will collide. Try a short visible label such as **Activity** for Transactions while retaining the full title and accessible name. Alternatively show the selected label only, as in the current bar. Test both at large text sizes.
- Switching tabs retains scroll, filters, calendar month and current question. Re-tap the active tab to scroll to top. Badges show actionable counts, not decorative dots.
- **Back** closes keyboard, then sheet, then child screen. Return to the exact originating list or answer. A form with changes offers **Keep editing / Discard**. Do not cover a save button with the tab bar.

## 03 / H · Home / A useful first glance

Keep the home surface short. Someone opening Valam should see the latest payments without scrolling past graphs.

### H01 · Order from top to bottom

1. **Greeting.** “Welcome back, Asha.” Truncate a long name before it pushes the action buttons off screen.
2. **Quick actions.** Keep **+** for a full transaction, **Sync SMS**, **Import** and **Add cash**. Label the plus for screen readers. Ask now has its own tab.
3. **Review banner.** “3 transactions need review.” Tap to open R01. Hide when empty. Show sync progress separately; a failed parse is not a category decision.
4. **Monthly snapshot.** One compact block: net spending, income and income minus spending. Label that difference “Surplus” or “Shortfall,” not bank balance. Move all comparisons, trends and category charts to Analytics.
5. **Recent.** Four latest entries using the same card as Transactions. **See all** opens T01. Tap a row to open T03.

### H02 · States to draw

- **First use:** “No payments yet.” Show Import statement and Add cash. Do not show a fictional balance, prefilled activity or an empty graph.
- **Sync active:** show “Syncing bank alerts · 12 imported.” Let the person leave. When finished show imported, skipped and failed counts.
- **Partial data:** use “Recorded this month.” Proposed **View coverage** takes the user to S03.
- **Error:** preserve previously loaded rows if available. Label stale data and offer **Retry**.

> Acceptance: there is no line chart, donut, category list, date stepper or trend selector on Home. Income and spending are summaries, not interactive chart controls.

## 04 / T · Transactions / Find a payment

The list answers who, how much, when and which account. The bank’s narration is evidence, not the title.

### T01 · List

- **Header:** Transactions, **+** → T04, **Sync SMS** → I04. **Search & filters** opens T02.
- **Quick ranges:** All, Last 10 days, Last 30 days. Selected treatment persists while reading a detail. Switching range starts a fresh list.
- **Sections:** month and year, newest first. The list loads 20 at a time. Pull down to refresh; use a small footer loader for more. Keep section labels visible above the bottom bar.
- **Tap** opens T03. **Long-press** on an eligible manual entry exposes deletion with confirmation. Offer a visible equivalent under Edit.

### T02 · Search & filters

- **Search transactions:** match merchant, category, source, reference, note or date. This is a direct ledger filter, not an AI question.
- **Source:** All / Cash / SMS / Statement / Verified. Verified means backed by statement evidence, not a second copy.
- **Date, direction & account** expands Both / Debit / Credit, From, Through and Account suffix. Date bounds are inclusive. Use a four-digit numeric field. **Hide filters** collapses; **Clear filters** resets constraints.
- Show record count and live results. **Show more** reveals another 40 search rows. Tap through to the same edit and link flow.

### T02 · Edge cases

An empty ledger offers Add or Import. Zero matches offers Clear filters. An incomplete date, reversed range or invalid suffix needs field-level guidance. Preserve the query when the user returns.

> Proposed: show active filter chips above the list, with a remove control on each. Keep filtering available without microphone or AI permission.

## 05 / A · Analytics / Explain the numbers

Move the analytics currently on Home and the financial breakdown currently in Insights here. Do not add a second calculation for the same total.

### A01 · Summary

- Net spending for the current month, gross paid, offsets or exclusions, previous month’s recorded spending, income and surplus or shortfall.
- Explain the comparison period. A partial month vs a full month must be labelled. When last month is zero, show “No previous baseline” instead of an invented percentage.
- **Proposed:** tap a total to see the underlying filtered Transactions. Back restores the chart position.

### A02 · Spending trend

- Preserve **Daily / Weekly / Monthly**. Daily shows the last seven dates. Weekly shows Sunday–Saturday buckets clipped to the selected month. Monthly shows five months including this month.
- Plot net expense in INR. On touch, display the date or range and rupee value; clear the marker on release. Provide a readable summary for non-visual use.

### A03 · Categories

- Preserve the daily, weekly and monthly selector plus **Previous / Next** arrows. Show the selected period in words. Disable forward at the current period.
- Show category, amount and percentage. The current donut shows six leading groups. **Proposed:** combine the remainder as “Other categories” and provide a full ranked list. Never let a partial donut imply 100% coverage.
- **Proposed:** tap Food & Dining to inspect those debits, including reimbursements. Use the net values described in section 13.

> The current weekly category view starts Monday; trend weeks start Sunday. Either label both ranges explicitly or align them in implementation. Do not draw a single shared selector that suggests they already agree.

## 06 / Q · Ask / Ask about your money

Promote the existing question tool to its own page. This is an evidence-backed query, not a general chatbot or payment assistant.

### Q01 · Compose

- Large question field with **Search**, keyboard submit and, when enabled, **Speak**. Limit to 400 characters. Disable blank submission and repeated requests while working.
- Keep example prompts: “Spending this month”, “Food spending last month”, “இந்த மாத செலவு”, “इस महीने का खर्च”. Tap to populate and run.
- Show **Local search** or **Sarvam search** beside examples. Local means rules on Valam’s server, not offline device processing.
- If voice is off, show “Enable voice in Preferences.” **Proposed:** make this a direct link that returns to the existing draft.

### Q02 · Answer

1. Repeat the question, followed by a large labelled total: “Net spending: ₹600”.
2. Show interpreted dates, metric, merchant and category when present. Include a grouped breakdown by category, merchant or day as returned.
3. **Read aloud** plays the short answer when voice sharing is enabled. Display text even if playback fails.
4. Show supporting transactions. Tap to inspect or link; **Show more** expands the evidence. A ₹2,400 payment can contribute only ₹600 after reimbursement; explain that difference.

### Q03 · Failures and boundaries

Use distinct states for no matches, a real zero net total, unsupported wording, invalid filters and unavailable service. Preserve the last question and offer a precise rephrase. Do not imply chat history, autonomous edits, transfers or financial advice.

> Proposed: after editing a supporting payment, offer “Refresh answer” or re-run the same question. Do not leave a stale total beside updated rows.

## 07 / B · Budget / Plan what comes next

Keep the existing calendar, bills and savings goals. Bring monthly limits, category budgets and forecast out of Settings.

### B01 · Overview

1. **Monthly limit:** amount left, spent and limit. If unset, show net spending and **Set budget**. At 80% used, show a warning; after 100%, explicitly name the overspend.
2. **Calendar:** month label and previous/next controls, today state, selected date and distinct markers for bills and goal deadlines. Selecting a date reveals its scheduled items.
3. **Bills:** amount, due date, recurrence and status. **Add bill**, **Paid**, **Delete**, and **View all** to Calendar/List.
4. **Goals:** emoji, name, deadline, saved/target, progress and remaining. **Add goal**, open detail, contribute, delete.
5. **Category budgets** and **30-day forecast** are accessible from this root, not buried in account settings.

### B02 · Navigation within Budget

- **Proposed:** use Overview / Limits / Bills / Goals / Forecast as a segmented row or linked sections. The first view must show the monthly summary and next due items. These are child views, not more bottom tabs.
- Keep one **Add** per section with an explicit accessible name. In an empty section use a specific CTA, such as “Add your first goal”.
- **Manage** opens the corresponding plan actions. Close returns to the same section. Paid, contribution and limit changes must refresh the summary.

### B03 · Important distinction

Marking a bill paid or recording a contribution updates tracking only. Neither sends money nor creates a ledger entry. Do not display “Payment successful” for these actions.

> Proposed: offer “Record a payment” as a separate action after marking paid. Check for an existing bank transaction first to avoid double counting.

## 08 / S · Settings / Accounts and controls

Keep settings for identity, data sources, sharing and reminders. Ask and Analytics now have dedicated roots; remove duplicate destinations.

### S01 · Grouped list

- **Identity:** initial avatar, display name, email. No profile photo upload or name-edit flow is assumed.
- **Appearance:** Dark mode switch. Apply immediately and persist on the device. Design dark equivalents for every child surface.
- **Review:** pending count → R01. Display zero or “All caught up” rather than a permanent warning badge.
- **Accounts:** Connected accounts → S02; Import statement → I01; Import history → S03; Sync SMS → I04.
- **Reminders:** Daily review time shows the saved time or Off. Tap to edit the digital clock. Bills & reminders jumps to the same Budget bill list.
- **Preferences:** answer language, AI question processing, voice and document extraction. Show **Save preferences** and **Delete account** on the preference screen.
- **Sign out:** visually separated, with a confirmation on mobile. Do not use the permanent deletion treatment for sign-out.

### S01 · Consolidate repeated actions

The current Profile view also exposes review time, account management and sign-out. Use shared destinations instead of nested duplicates. Keep access to monthly planning from Budget and insights from Analytics.

### S01 · Interaction rules

A row with a chevron navigates. A switch changes a setting. A non-interactive summary has no chevron. Show a clear saved state for form preferences; do not visually imply they auto-save.

> Keep destructive actions out of accidental thumb paths. Removing an empty bank account, removing an import, deleting a manual entry and deleting the Valam account have four different consequences.

## 09 / Entry · E01–E06 / Landing and account access

Preserve the current botanical artwork, Fraunces headlines, three progress dots and bottom primary action. No mobile tab bar before setup.

### E01–E03 · Three welcome panels

| Frame | What the user sees | Controls and result |
|---|---|---|
| E01 · Welcome | Valam wordmark, landscape and sprout, “Make money make sense.” | **Get started** → E02. **Skip** → registration. **I already have an account** → sign-in. |
| E02 · One daily habit | Numbered overview of importing, cash and daily review | **Continue** → E03. Keep Skip and returning-user links. Feature rows are informational. |
| E03 · You’re in control | Shield, optional reminders, no bank password required | **Create an account** → E04. Keep Skip and sign-in. Do not promise manual approval for each SMS. |

### E04–E06 · Account forms

- **Register:** name (1–70 characters), email, password (minimum eight characters) and confirm password. **Create account** starts a session. **Already registered? Sign in** switches forms. Back returns to the welcome flow.
- **Sign in:** email and masked password; **Sign in**, **Email a password reset code**, **New to Valam? Create account**. Existing users who completed setup land on Home.
- **Recovery:** send using the entered email, then show neutral copy: “If registered, your email will receive a code valid for 15 minutes.” Enter Reset code and New password; **Change password** returns to sign-in. Delivery requires configured email.
- **Session restore:** quiet loading state. Failure exposes **Retry** and **Sign out**. Never render the previous member’s balances underneath an auth error.

### Required variants

Invalid email, missing name, short or mismatched passwords, duplicate registration, wrong credentials, expired code, service unavailable and submitting. Keep the user’s email; do not expose a password in an error or a notification.

> Proposed: add show/hide password, resend code with cooldown and explicit back-to-sign-in. These are refinements, not current controls.

## 10 / Entry · E07–E08 / First record and review time

The first-run sequence must work without a statement, SMS access, voice access or notifications.

### E07 · Bring in your money

| Control | Destination | Completion |
|---|---|---|
| Import a statement | I01 with CSV, PDF, SMS and eligible Vision choices | Show import result; let the user continue setup. |
| Track cash | T05 cash form | Save the entry, then resume setup. |
| Continue | E08 digital clock | No payment required. |
| Sign out | Entry | End the session without deleting records. |

### E08 · Editable digital clock

- Default **08:00 PM** when no preference exists. When editing, preload the saved time. Keep large digit boxes, colon and separate AM/PM controls. Do not substitute an analog clock or fixed time chips.
- Tap a digit box to select and type. Allow two digits. Up/down changes by one, wrapping 12 ↔ 01 and 59 ↔ 00. Pad single digits on blur. Use separate labels for hours, minutes and each arrow.
- Valid range: 01–12 hours and 00–59 minutes. Show a human preview such as “Every day at 8:35 PM.” Disable Save for blank or invalid values. Support noon and midnight correctly.
- **Save & continue** completes onboarding. **Skip for now** completes it with reminders off. Later, Settings → Daily review time uses **Save changes** or **Turn off reminders**. Back leaves saved values intact.
- Explain device-local scheduling. If OS notification permission is denied, distinguish “Time saved” from “Notifications disabled.” Never block access to Home.

### Connected behavior

Daily SMS sync is a separate opt-in. It requires a review time and SMS permission. Choosing a clock time alone never authorizes reading a bank alert.

> Prototype: enter 08:35 PM by typing, change to 08:36 with one arrow, save, reopen Settings and turn reminders off.

## 11 / Transactions · T03 / Payment card and detail

Use one component in Home, Transactions, search, review, Ask evidence and proposed Analytics drill-down. Reduce density in preview rows without changing the meaning.

### Component anatomy

| Slot | Example | Display rule |
|---|---|---|
| Direction + name | Paid to Campus Cafe | Debit: “To” or “Paid to”. Credit: “From” or “Received from”. Use the clean counterparty, never the full UPI string. |
| Amount | −₹2,400.00 | Right-align, keep the entire number visible. Incoming +₹1,800.00. Transfers need an explicit transfer label. |
| Account | Canara Bank ••4821 | Use the known bank and masked suffix. Use Cash for the wallet. Unknown account ≠ a real account ending 0000. |
| When | 21 Dec 2026 · 7:42 PM | Show actual available time. A date-only statement shows 21 Dec 2026, never an invented 12:00 PM. |
| Classification | Food & Dining | Category chip plus AI, manual or statement origin. Keep review status independent of source. |
| Evidence | SMS · Statement verified | One payment can have both sources. “Verified” means a statement supports it. It is not a guarantee against fraud. |

### Detail sheet

**Tap card** → title, signed amount, counterparty, From and To, date/time, classification origin, optional notes, category selector and **Edit details & link payments**. **X**, backdrop or system Back closes. Use scrollable content on small devices.

- Debit: From my account → To merchant. Credit: From sender → To my account. Never infer someone else’s account digits.
- Show a neutral “Bank debit” or “Bank credit” when no name can be recovered. Keep reference, original bank narration and verification metadata in the expanded editor, not as the main headline.
- **Category dropdown:** select a category to save, show progress, refresh affected cards and totals. A failed save restores the prior category. Selecting the existing value closes without a write.

> Rule: the full signed payment stays on the receipt. For a linked payment, show a separate “Your share” value. Do not silently replace ₹2,400 paid with ₹600.

## 12 / Transactions · T04–T06 / Add, edit and remove

Keep fast cash entry and full manual entry distinct. Both write a personal record, not a real payment instruction.

### T04 · Full entry

| Element | Behavior |
|---|---|
| Expense / Income / Transfer | Single selection. Income defaults to Salary; Transfer to Transfer; Expense to Other. Transfer records an outgoing movement, not an actual bank transfer. |
| Account selector | Bank name, masked suffix and balance where known; Cash wallet available. Show selected state. Avoid treating an unknown balance as zero. |
| Amount + preview | Positive INR input, decimal keypad, live signed preview. Use two decimal places for the saved receipt. |
| Description / Category / Notes | Description required; choose one category chip. Notes optional. Preserve multi-line input above the keyboard. |
| Save transaction | Validate amount, account and description. Save once, show confirmation and refresh the list. Current time is assigned; there is no current manual date picker. |

### T05 · Quick cash

**Expense / Income**, amount in rupees, description and expense category. Current quick choices: Food, Transport, Shopping, Health, Bills, Other. **Save expense** or **Save income** writes the record. Voice-enabled users can **Speak** to prefill amount, description and a suggested direction. Always review before saving.

### T06 · Edit details

- Description, category and note are editable. Show the original narration when different. **Remember category for this merchant** is available on imported entries. **Save entry** persists the changes.
- Only manually recorded amounts can be changed. Bank and SMS amounts are read-only. A linked payment must be unlinked before amount changes or deletion.
- **Delete cash entry → Confirm deletion** or manual row long-press → **Cancel / Delete**. The full manual form can also record against a bank account. Proposed wording: “Delete manual entry” for these records.

> Full category set: Food & Dining, Transport, Shopping, Health, Utilities, Entertainment, Salary, Investment, Transfer and Other. Unidentified is a review state. Preserve custom labels; reconcile Bills vs Utilities explicitly before combining totals.

## 13 / Transactions · T07 / Link a credit

Help a person distinguish money they paid from their own spending. A link changes reporting, never the bank record.

### Worked example · one lunch

| Event | Bank movement | Reporting after linking |
|---|---|---|
| 21 Dec · Paid to Campus Cafe | −₹2,400 | Gross paid ₹2,400 |
| 22 Dec · Received from Meera | +₹1,800 | Reimbursement, not earned income |
| Personal spending | ₹2,400 − ₹1,800 | ₹600 in Food & Dining on 21 Dec |

### Interaction sequence

1. Open the outgoing payment → **Edit details & link payments** → **Link a credit**. Show remaining personal spending.
2. Choose **Reimbursement**, **Refund** or **Transfer**. Switching type clears the selected credit.
3. List eligible incoming payments, nearest dates first. Show payer, date, amount and source. Mark only the selected row. A credit can be linked once.
4. **Confirm reimbursement / Confirm refund / Confirm transfer** appears for a valid selection. Proposed preview: “Your spending changes from ₹2,400 to ₹600.”
5. Refresh both entries, totals, budgets and reports. Each side shows **Unlink** with the counterpart and amount. Removing a link restores the original reporting.

### Constraints and recovery

- Multiple credits may offset one debit, but their total cannot exceed it. There is no arbitrary partial allocation of one large credit.
- A transfer requires an equal and opposite pair for the full amount. Exclude the matched movement from personal spending and income. Do not offer it on a partially reimbursed debit.
- No eligible credit: “Import or record the incoming payment first.” Already linked, changed amount or stale selection: explain the conflict and reload candidates.

> Do not confuse “Link a credit” with import matching. A link connects two different bank movements. Reconciliation combines two sources for one movement.

## 14 / Review · R01–R02 / Classify with confidence

Use a single queue for uncertain classifications. A person should recognize the payment without deciphering a bank narration.

### R01 · Queue

- Entry points: Home pending banner, Settings review row and review badge. Count the same unresolved records everywhere.
- Each card shows amount and direction, counterparty, masked account, date, time if known and reason when available. Keep income visually distinct without relying only on color.
- **Category chips:** one selection per transaction. **Apply to similar transactions from this merchant** is optional and starts unchecked. Explain that it changes existing matching entries.
- **Confirm** requires a choice. Show progress on that card, then dismiss it and update the count. On failure, preserve the selection and show Retry.
- **Skip** dismisses the card from this visit. It does not classify the payment and it can return later. Do not imply that a skipped record was resolved.
- **Back** returns to the previous tab. Empty queue: “All caught up!” If records were skipped, proposed copy: “Nothing else to review this visit.”

### R02 · Three different corrections

| Action | User intent | Design requirement |
|---|---|---|
| Category in detail | Correct this entry | Save immediately. Show the resulting manual category. |
| Remember category | Reuse a merchant preference | Indicate future matching use; this is not a historical bulk edit. |
| Apply to similar | Correct existing matches too | Proposed: preview affected count and request confirmation for a broad change. |

### Unknown and ambiguous names

If only a reference is known, show a neutral title and the reference below. Give the user **Edit description**. Do not infer that a transfer to a person is salary or a purchase. Avoid offering a broad merchant rule for “Debit” or “Unknown”.

> Review is not import approval. SMS transactions can already be saved when they enter this queue. The review action is about category accuracy.

## 15 / Import · I01–I02 / Choose a source

One import screen serves onboarding, Home and Settings. Sync SMS shortcuts jump directly to the SMS mode. Explain what is sent before a file or alert leaves the phone.

### I01 · File chooser

| Mode | Controls | What happens |
|---|---|---|
| CSV | Last four account digits · Choose CSV | Pick a bank export. Require oldest first, one unique reference per row. |
| PDF | Last four account digits · Choose PDF | Parse selectable text, wrapped narrations, debit/credit columns and balances. Accept supported multi-page and reverse-ordered layouts. |
| SMS | Sync bank SMS | No digits or file required. Matching alerts save automatically. See I04. |
| Vision | Last four account digits · Choose PDF for Sarvam | Available only after explicit document consent. Send the selected PDF for extraction, then review converted rows. |

Use a numeric four-character field that preserves leading zeros. Enable file selection only when valid. Show **Reading…** during extraction. Cancelling the OS picker must not create an import.

### I02 · Reading and validation

- File limit: 5 MB. Import 1–500 transactions per batch. Standard text-PDF limit: 100 pages. For larger statements instruct the user to export a shorter period.
- CSV columns: Date, Description, Reference, Debit, Credit, optional Balance. Recommend YYYY-MM-DD, one nonzero side per transaction. Running balances must agree when supplied.
- **Encrypted file only:** reveal a secure PDF password field, **Unlock statement** and **Choose another PDF**. Wrong password stays on this file. Never show this prompt for a layout error.
- **Scanned / no text:** suggest a bank CSV or opt-in Vision. **Invalid layout, dates, duplicates, broken file or balance mismatch:** identify the problem; do not save partial or uncertain results.
- Vision may take longer. Keep a distinct busy state. Low-confidence or incomplete extraction stops before confirmation. Never silently send a standard PDF to Vision.

> Proposed chooser helper: “Use the last four digits of the account this statement belongs to.” These digits identify a ledger account; they are not a bank login or PDF password.

## 16 / Import · I03 / Preview and reconcile

Statement import is a two-step flow. The first request reads and previews. Only **Confirm import** applies the result.

### I03a · Summary

Display “Review 48 entries” with account ••4821 and a count equation: **12 matched + 3 to review + 33 new = 48**. Keep the counts visible while resolving decisions. Do not count a confirmed match as new spending.

### I03b · Match decisions

| State | What to present | Required action |
|---|---|---|
| Matched | Existing reference and compatible date/amount | No manual decision. Explain that another source supports the payment. |
| Possible match | Date, payee, signed amount and reference; candidates from the same account | Pick an existing entry or **Keep separate**. Show selection clearly. |
| New | No match found | Included on confirmation. Proposed disclosure: expand all new rows. |
| Conflict | Reused reference with inconsistent details, or two rows assigned to one payment | Block saving. Explain which decision needs correction. |

Candidates have the same signed amount and are within one day. Dates and amounts alone do not prove a match. An outgoing ₹500 SMS and a ₹500 statement row might be the same debit; a +₹500 refund is a different event.

### I03c · Commit or discard

- **Confirm import** stays disabled until all possible matches are decided. Disable it during submission. Show added and existing counts on success; refresh account snapshot, history and activity.
- **Discard preview** returns to the source selector without saving. Proposed confirmation if the person has already made match choices.
- A repeated identical statement should add zero new payments. Present “No new transactions” as a successful result, not an error.
- Failed save: preserve selections where still valid. If records changed during review, reload the preview and flag conflicts.

> The current preview emphasizes unresolved rows. Proposed: allow “View all 48” with filters for Matched, Needs review and New. Keep raw references secondary to readable names.

## 17 / Import · I04–I05 / SMS sync and daily refresh

Unlike a statement, SMS sync saves recognized transactions automatically. State this before the first sync.

### I04 · Manual sync

1. Explain: “Valam checks recent bank alerts. Matching messages are processed by Sarvam and recognized payments are saved.” Do not imply every message is uploaded.
2. **Sync bank SMS** → Android SMS permission → inspect up to 2,000 recent inbox messages within 90 days. No account suffix, typed date or reference is required.
3. The device filters supported bank senders and message content. The server checks again, skips duplicates, extracts payments and categorizes them. Current sender families include Axis, Canara, Indian Bank, HDFC, ICICI, SBI, Kotak and Paytm.
4. During sync show **Syncing…**, imported count and “You can leave this screen.” Disable duplicate starts. Refresh activity as records arrive.
5. **Last sync:** imported / skipped / failed. Skipped includes previously imported alerts and non-transactions; it does not mean failure. Retry failed processing via the same sync action.

### I05 · Daily refresh switch

Android only. Requires a saved review time and SMS access. On opening or resuming after that time, check once that day for the last seven days among up to 500 recent messages. This is not a continuously running background service. Turning it off does not remove existing transactions.

### States and alternatives

| Situation | Response |
|---|---|
| Permission denied | Explain how to enable SMS in Android Settings. Offer statement import. |
| No matching alerts | Explain sender and date coverage; do not imply a zero bank balance. |
| Partial failure | “12 imported · 4 skipped · 1 failed.” Keep the successes. Provide retry. |
| iOS / development browser | Multiline paste, one per line, bracketed sender such as [AD-CANBNK-S]. **Sync pasted alerts**. No inbox permission. |

> Proposed: make the final counts tappable to show the imported entries. Do not display an invented percentage or claim that every bank is supported.

## 18 / Accounts · S02–S03 / Balances and source history

An account is a ledger identity, not a live bank connection. Make the data source and age visible wherever a balance is shown.

### S02 · Connected accounts

- Total bank balance excludes the Cash wallet. Use **Recorded bank balance** with a freshness note. If balances are unavailable, show “Not available” rather than a confident ₹0.
- Each card shows bank name, masked suffix, type, balance and as-of date where available. Cash is a separate wallet with its own recorded net amount.
- Pull to refresh. **Delete** on an eligible bank card → confirm removal or Cancel. Block accounts with transactions and explain why. No delete action for the Cash wallet.
- **Add or rename account:** enter a name and four digits. Tapping an existing account pre-fills both. Saving the same suffix changes the name. A different suffix identifies another account. Do not promise separate accounts for duplicate suffixes.

### S03 · Coverage and import history

- Show “176 of 190 bank entries backed by a statement.” The denominator excludes cash. This measures evidence within Valam, not complete access to a bank’s history.
- Account rows show a signed snapshot with **As of** date. A snapshot older than one day is marked stale. Use a dash and “No statement balance” where appropriate.
- Each source row shows type, account, first/last dates, row count, added and matched totals, and whether running balances were checked. Vision currently arrives through converted CSV rows.
- **Delete import → Cancel / Confirm removal.** Explain that transactions supported only by this source and links attached to removed entries may disappear. Keep SMS-supported records and those backed by another statement. Recompute coverage and balance from remaining evidence.

### Distinct empty states

No accounts yet · wallet only · account without a balance · no statements yet · stale snapshot · matched records with no new entries. Do not flatten all six into “No data.”

> Proposed: link each verified transaction to its supporting import and each import to its covered rows. Keep original document contents behind a deliberate action, not on account cards.

## 19 / Budget · B04–B05 / Limits and forecast

Keep the budget the person chose separate from the amount the app estimates they might spend.

### B04 · Monthly and category limits

- **Monthly budget in rupees → Save budget.** Show limit, net spend, remaining or amount over. With no limit, report recorded spending and offer setup. Never divide by an unset budget.
- **Add budget:** category name and positive amount. **Manage → New budget in rupees → Update budget**. **Close** collapses controls. **Remove plan** removes the plan, not its transactions.
- Match category spending for the current month. Proposed: suggest existing labels to prevent accidental duplicates. Use explicit numeric progress above 100%, even when a bar is visually capped.
- Example: limit ₹15,000; spent ₹12,400; ₹2,600 remaining; 83% used. At ₹16,200 show “₹1,200 over,” not “−₹1,200 left.”

### B05 · 30-day forecast

| Field or output | Meaning |
|---|---|
| Source balances | Masked account snapshots and dates. Label “not live.” |
| Starting balance in rupees | Editable. Use recorded data as a starting point only. |
| What if I spend… | Optional nonnegative purchase amount. Zero represents the baseline. |
| Calculate forecast | Show expected balance, low/high range, variable spending and outstanding bills. Changing inputs clears the old result. |

Current estimate = starting balance − proposed purchase − last 30 days’ net variable spending − outstanding bills due through the next 30 days. No future income is assumed. The variable calculation excludes the category named Bills. Do not assume every Utilities entry is excluded.

**Example:** ₹30,000 − ₹2,000 − ₹10,000 − ₹3,000 = **₹15,000**. The range is ±20% of variable spending: **₹13,000–₹17,000**. It is a scenario, not a guarantee.

> Design negative forecasts, a missing starting balance and limited history explicitly. Never label the result “safe to spend” or represent it as a live bank prediction.

## 20 / Budget · B06–B07 / Calendar and bills

Give people two ways to find a bill: by its date and by its name. Use the same bill record on both surfaces.

### B06 · Calendar / List

- **Previous / Next month**, month title, weekday labels, today outline, selected date fill and markers. The overview also marks goal deadlines. Use different shapes or labels as well as colors.
- Tap a day to reveal bills and goal deadlines. Empty date: “Nothing scheduled for this day.” A day with several bills shows individual names and amounts.
- **Calendar / List** toggles date-based and full bill views. Show recurring amount, due date, frequency and status: Upcoming, Due soon or Overdue. Paid items should not look unpaid.
- **Paid / Mark paid** updates the tracked due item. A recurring bill advances to the next due date; a one-off is completed. A projected future recurrence is not a second independent bill. Avoid marking the wrong occurrence paid.
- **Delete** → confirmation naming the bill and recurrence → Cancel / Delete. Success refreshes calendar, list, alerts and forecast.

### B07 · Add bill reminder

| Control | Specification |
|---|---|
| Name / Amount | Required bill name and positive rupee amount. Example: Rent · ₹12,000. |
| First due date | Calendar picker with previous month, next month and selectable day. Display human-readable dates. |
| Frequency | Daily / Weekly / Monthly / Yearly in the recurring form. One-off is currently in Plan. Proposed: unify as Once / Daily / Weekly / Monthly / Yearly. |
| Reminder | Days before, default 3 in recurring form, valid 0–30. Zero means due day. Explain notification permission if needed. |
| Description | Optional free text. |
| Add bill reminder | Validate, disable while saving, close on success. Preserve fields after failure. |

> Mobile reminders are scheduled locally for future notification times. If notification access fails, distinguish a saved bill from a reminder that could not be scheduled.

## 21 / Budget · B08–B10 / Savings goals

Goal progress comes from recorded contributions. A goal is not a savings account and a contribution is not a bank transfer.

### B08 · Goal cards and directory

- Show emoji, name, target date if set, saved / target amount, remaining, percentage and a progress bar. The entire card opens details. A separate delete icon requires confirmation.
- Show goal deadlines on the Budget calendar. A goal without a deadline belongs in the list, not on a fictional date.
- **Add goal** is available from the Budget section and goal list. Proposed **View all goals** makes the existing list reachable without duplicating cards.

### B09 · Create

Select emoji, enter name and target amount, optionally select a deadline with previous/next month and date controls, and optionally add a description. **Create goal** validates required fields and a positive target. A target date is optional. On success, return to the updated list.

### B10 · Detail and contributions

| Area | Interaction or display |
|---|---|
| Header | Emoji, name, optional description, progress, saved, target and remaining. |
| Pace | Days left, weekly and monthly amounts needed when meaningful. States: no deadline, on track, behind, overdue, completed. |
| Contribution | Positive amount, optional note, **Contribute to Goal**. Disable repeated taps. Refresh progress and history on success. |
| History | Newest first. Date, amount, optional note. Empty: invite the first contribution. |
| Completion | Show success, 100% visual progress, actual saved amount. Hide the contribution form after completion. |
| Delete Saving Goal | Identify goal by name. Explain that tracked contribution history is removed. Cancel or confirm. |

**Example:** “New laptop” · ₹18,000 of ₹60,000 saved · 30%. After recording ₹3,000, show ₹21,000 saved, 35%, ₹39,000 remaining. The Home spending total must not change.

> When a deadline is absent, hide pace estimates. When overdue, show the remaining amount rather than dividing by zero days.

## 22 / Privacy · S04–S06 / Language, voice and permissions

Permission to use one feature does not imply consent to every other feature. Show the reason immediately before the relevant action.

### S04 · Preferences

| Setting | What changes | Off or denied |
|---|---|---|
| Answer language | English (India), தமிழ் or हिन्दी. Affects answer wording and spoken totals. | This is not a full interface-language switch. |
| Questions for AI search | Sarvam interprets a sanitized question as filters. Valam computes totals from ledger rows. | Use supported rule-based search. Do not claim the whole app works offline. |
| Voice recordings and spoken totals | Speech transcription for Ask and cash drafts; spoken answers for Ask. | Keep typing available. Do not request microphone access merely to play audio. |
| Document extraction | Makes Vision available for selected PDFs. | Normal PDF and CSV import still work. Do not send files to Vision silently. |

**Save preferences** commits the selected values. SMS processing has its own disclosure and is not controlled by the AI question switch. The dark mode switch is separate and immediate.

### S05 · Voice and device prompts

- **Speak → microphone prompt → Finish recording → Working… → editable text.** Recording is capped at 25 seconds. Proposed: show elapsed time, stop and discard. A transcript is not a submitted query or saved payment.
- **Read aloud** plays a short answer in the chosen language. Proposed: expose Stop while playing. Keep the answer visible if playback fails.
- Request SMS only when starting SMS import or enabling daily sync; notifications when saving reminders; files through the system picker. Offer a manual route after denial.

### S06 · Leave or erase

**Sign out** ends the session, clears local session state and cancels scheduled reminders. **Delete account** opens a distinct permanent-deletion warning covering entries, plans and imports. **Cancel** reverses the prompt; **Delete permanently** erases the account and returns to public entry. Never present these actions as equivalents.

> For financial privacy, use masked account identifiers, avoid raw SMS on cards and omit amounts from generic error messages. Design permission-denied states as usable screens, not dead ends.

## 23 / Design system / Components and constraints

Preserve the calm, editorial feel of the landing pages. Use clear labels and consistent spacing so bank information remains legible under stress.

### Visual tokens · current baseline

| Role | Light | Dark |
|---|---|---|
| Canvas / surface | #FAF9F3 / #FFFEF9 | #0D221B / #17332A |
| Primary / secondary text | #12392E / #64766D | #FAF9F3 / #B2CABC |
| Muted fill / border | #E7EEE5 / #DCE3D9 | #29473B / #38594D |
| Action / positive | Pine #145944 / green #107657 | Use lighter equivalents where needed for contrast. |

- **Fraunces Medium / Bold** for headlines and wordmark. **DM Sans Regular / Medium / Semibold / Bold** for controls, text and numbers. Provide Tamil and Devanagari fallbacks. Use tabular figures for money and clock digits.
- **Proposed sizing:** 390 × 844 primary frame; test 360 and 320 dp. 16–22 dp page inset, 8 dp spacing rhythm, 12–20 dp radii, 48 dp minimum interactive targets. Use large readable totals, 16 dp body and 12–14 dp metadata. Avoid tiny footnotes for important disclosures.
- **Money:** ₹1,25,000.50; plus/minus and direction text as well as color. Show zero, missing and unavailable as different states. Keep the date before optional time. Use Indian date boundaries for ledger reporting, device-local time for reminders.

### Component library to supply

1. Tab bar, page header, back, close, notification count, segmented controls, chips, icon button, primary/secondary/destructive actions.
2. Summary tile, transaction card, account card, category chip, verification badge, match candidate, review card, bill row, goal progress and date cell.
3. Currency, password, numeric, date, note and question inputs; editable time unit; switch; voice recorder; permission rationale.
4. Line chart, donut with legend, progress bar, tooltip, totals table, empty/error panel, toast, confirmation sheet and skeleton.

> Test 4.5:1 contrast for normal text, 3:1 for large text and essential control outlines, magnified type, screen-reader labels and one-handed use. Never rely on red versus green alone.

## 24 / Handoff / Prototype and acceptance checklist

Deliver the six roots, the connected child flows and a component library. Name frames with the IDs in this document. Keep variations next to their parent frame.

### Frame inventory

| Set | Required frames |
|---|---|
| E01–08 | Welcome, features, privacy, register, sign-in, recovery, first record, clock |
| H01–02 · T01–07 | Home loaded/empty, activity, filters, detail, full entry, cash, edit, link credit |
| A01–03 · Q01–03 | Summary, trend, categories, Ask compose, answer, failure and voice variants |
| I01–05 · R01–02 | Source, file states, reconciliation, SMS, daily sync, queue, correction |
| B01–05 | Overview, sections, tracking confirmations, limits, forecast |
| B06–10 | Bills calendar/list, add bill, goals list, add goal, goal detail and contribution |
| S01–06 | Settings, accounts, history, preferences, permissions, sign-out and deletion |

### Click-through tests

1. New user skips import, sets 08:35 PM, reaches Home, then disables reminders. Repeat with notifications denied.
2. Import a PDF, resolve an SMS match, keep a second item separate, confirm, then reimport. Verify no duplicate spending. Show scanned and genuinely encrypted file paths separately.
3. Sync SMS with one failed alert. Leave the screen, come back, retry and correct a category. Show the result on the same card in Home and Transactions.
4. Link ₹1,800 to a ₹2,400 debit. Verify ₹600 in Analytics and Ask, then unlink. The receipt always shows the original amount.
5. Ask in Tamil, inspect filters and evidence, hear the answer, then repeat with voice disabled. Test a question with no matches.
6. Set a limit, cross 80%, add a weekly bill, mark it paid, contribute to a goal and calculate a forecast. No tracking action creates a payment.
7. Rename an account, remove one import and verify retained SMS entries. Cancel permanent account deletion. Sign out.

> Ready for review when every primary action has a destination, Back path, busy state and failure response; all six roots work at narrow widths; and Home contains no analytics charts.
