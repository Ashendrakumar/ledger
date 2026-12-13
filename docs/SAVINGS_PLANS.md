# Savings Plans — Complete Plan (replaces Goals)

**Status:** Implemented (P1-P4). Savings Plans replaces Goals; legacy goals migrate on launch. Quality gates pass (`tsc --noEmit`, `expo lint`, savings engine tests).
**Updated:** Plan and Activity now present a single **Savings** entity — plan installments render inside the Savings section, not in a separate “Savings plans” card.
**Scope:** Data model · savings math/projection engine · grants of SIP/RD/FD/PPF/NPS/Goal · list/create/edit/detail/schedule/payment screens · recurring “mark as paid” + ledger integration · Home/Plan/Settings/Insights integration · reminders · offline persistence · sync/backend parity · migration from Goals.
**Precedent:** Mirrors `docs/LOAN_EMI_PLAN.md` (derived schedules, `LoanPayment`-style installments, `Mark paid` flow, “payments are separate from planned entries” policy).

---

## 1. Product decisions

### 1.1 What “Savings Plans” means

The existing `Goal` is a single shape: `{ name, targetPaise, savedPaise, targetMonth }`. It cannot express an FD’s maturity, an RD’s installment schedule, a SIP’s expected return, or “mark this month paid”.

A **Savings Plan** is one instrument/account the user is saving into:

| Type | Real-world product | Money in | Maturity / target |
|---|---|---|---|
| `fd` | Fixed Deposit | One lump sum (+ optional top-ups) | Fixed date, compound interest |
| `rd` | Recurring Deposit | Fixed monthly/quarterly installment | Fixed date, compound interest |
| `sip` | Systematic Investment Plan (mutual fund) | Fixed monthly/quarterly installment | Optional target date/corpus; market-linked projection |
| `ppf` | Public Provident Fund | Monthly/yearly contribution | 15 years (editable), annual compounding |
| `nps` | National Pension System | Monthly/yearly contribution | Retirement target; market-linked projection |
| `goal` | Generic savings goal (legacy Goals, emergency fund, trip, phone) | Any contribution amount | User target amount + target month |

New products are added later by extending **one registry** (`SAVINGS_PRODUCTS`) — no store or screen rewrite.

### 1.2 Core policies

1. **Single source of truth:** the plan definition + explicit contributions are stored. Schedule, maturity, progress, current value, and statuses are derived (`getSavingsOverview`).
2. **All money is integer paise.** Rates are percentages (`7.1` = 7.1% p.a.).
3. **Savings is one entity in the UI.** Plan installments are rows inside the existing Savings section (Budget/Plan and Activity) rather than a separate “Savings plans” card, and are not duplicated as `planned` saving entries.
4. **Mark as paid records a `SavingsContribution`** and (when enabled) creates one linked **actual `saving` entry** in the ledger. This avoids double counting: the ledger entry is the cash movement; the contribution is the plan progress.
5. **Recurring plans appear in the Savings section with a “Pay” pill**, styled like the section’s Add badge. Tapping records that month’s contribution and the row switches to a “Paid” badge.
6. **Nothing is stored redundantly.** `savedPaise`, `emiPaise`, schedule rows, and maturity values are never persisted.
7. **Old Goals are migrated, not discarded.** `savedPaise` becomes the plan’s opening invested amount; the Goals screens/store are removed.

### 1.3 Non-goals (this release)

- Live NAV / market prices, broker/bank sync, autopay execution.
- Tax certificates, capital-gains reports, TDS.
- Multi-currency.
- Bank-rate auto-updates (rates are user-entered; suggestions are static placeholders, never stale hardcoded promises).
- Loan refinancing or insurance products.

---

## 2. Data model (`src/types.ts`)

```ts
export type SavingsType = 'sip' | 'rd' | 'fd' | 'ppf' | 'nps' | 'goal';

/** How often a scheduled contribution is made. */
export type SavingsFrequency = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'one-time';

/** How interest/returns are projected. */
export type SavingsCompounding = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'simple' | 'none';

export type SavingsPlanStatus = 'active' | 'paused' | 'completed';

export interface SavingsPlan {
  id: string;
  name: string;
  type: SavingsType;

  /** Optional purpose label, e.g. "Emergency fund", "House down payment". */
  purpose?: string;
  /** Bank / AMC / post office name. */
  institution?: string;
  /** Ledger category used when a contribution is posted. Defaults by type. */
  ledgerCategory?: string;
  /** Optional note (max 500). */
  note?: string;

  /** 'YYYY-MM' — first installment/opening month. */
  startMonth: string;

  /** Opening amount already invested/deposited (FD principal, legacy goal saved amount). */
  principalPaise: number;
  /** Scheduled amount per contribution. 0 for FD (unless top-ups are scheduled). */
  contributionPaise: number;
  frequency: SavingsFrequency;

  /** Total duration in months. Required for FD/RD/PPF; optional for SIP/NPS/Goal. */
  tenureMonths?: number;
  /** 'YYYY-MM' — target/maturity month. Derived for fixed products, user-picked for goals. */
  targetMonth?: string;
  /** Target corpus. Derived for fixed products; user input for goals. */
  targetPaise?: number;

  /** Expected annual return / interest rate, e.g. 7.1. 0 for plain goals. */
  annualRatePct: number;
  compounding: SavingsCompounding;

  /** Day of month the installment is due (1–31). Default 5. */
  dueDay?: number;

  /** Per-plan reminder opt-out. Global setting still applies. */
  remindersEnabled?: boolean;
  /** When true, marking a contribution paid also creates a linked actual `saving` entry. */
  trackLedger?: boolean;

  status: SavingsPlanStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type SavingsContributionKind = 'actual' | 'planned';

export interface SavingsContribution {
  id: string;
  planId: string;
  /** 'YYYY-MM' — installment month. For lump sums, the deposit month. */
  month: string;
  amountPaise: number;
  kind: SavingsContributionKind;
  /** 'YYYY-MM-DD' — actual only. */
  date?: string;
  note?: string;
  /** True for an extra/top-up deposit that is not part of the scheduled installments. */
  lumpSum?: boolean;
}
```

Entry link (new optional field):

```ts
export interface Entry {
  // ...existing fields
  /** Links an actual saving entry to the savings contribution that created it. */
  savingsContributionId?: string;
}
```

### 2.1 Field matrix by product

| Field | FD | RD | SIP | PPF | NPS | Goal |
|---|---|---|---|---|---|---|
| `principalPaise` | **required** (deposit) | optional opening | optional opening | optional opening | optional opening | **opening saved** (legacy) |
| `contributionPaise` | 0 (top-ups optional) | **required** | **required** | **required** | **required** | optional |
| `frequency` | `one-time` | monthly (quarterly allowed) | monthly (quarterly allowed) | monthly/yearly | monthly/yearly | monthly/one-time |
| `tenureMonths` | **required** | **required** | optional | default 180 | optional | optional |
| `targetMonth` | derived | derived | derived/optional | derived | optional | **required** |
| `annualRatePct` | **required** | **required** | optional expected return | **required** | optional expected return | 0 |
| `compounding` | quarterly default | quarterly default | monthly projection | yearly | monthly projection | none |
| `dueDay` | n/a (deposit date) | **required** | **required** | optional | optional | optional |
| `trackLedger` | on at creation | on | on | on | on | on |
| `targetPaise` | derived maturity | derived maturity | optional target corpus | derived maturity | optional corpus | **required** |

### 2.2 Product registry (`src/lib/savingsProducts.ts`)

```ts
export interface SavingsProductConfig {
  type: SavingsType;
  label: string;
  shortLabel: string;
  description: string;
  icon: FeatherName;
  recurring: boolean;
  requiresTenure: boolean;
  supportsRate: boolean;
  defaultFrequency: SavingsFrequency;
  defaultCompounding: SavingsCompounding;
  defaultTenureMonths?: number;
  maxTenureMonths: number;
  defaultRatePct: number;      // suggestion only; user can change
  rateLabel: string;           // "Interest rate" vs "Expected return"
  defaultLedgerCategory: string;
  color: string;
  tint: string;
}
export const SAVINGS_PRODUCTS: Record<SavingsType, SavingsProductConfig>;
```

Registry drives the type picker, conditional form fields, icons, colors, defaults, labels, and the schedule engine’s product behavior. Adding `ssy`/`elss`/`gold` later = one registry entry + one icon mapping.

---

## 3. Savings math engine (`src/lib/savings.ts`)

Pure functions, zero React/store imports, unit-tested with `node:test`.

### 3.1 Period and schedule

```ts
periodMonths(frequency): 1 | 3 | 6 | 12 | 0
installmentCount(plan): number   // tenure/period, or months to targetMonth, capped at 600
scheduleMonths(plan): string[]   // startMonth + i*period
maturityMonth(plan): string      // shiftMonth(startMonth, tenureMonths) or targetMonth
```

- FD: exactly one scheduled deposit row at `startMonth` (opening principal) unless the user adds explicit top-ups.
- Recurring with tenure: `ceil(tenureMonths / period)` rows.
- Open-ended (SIP/NPS/Goal): rows up to `targetMonth` when set, otherwise a rolling 12-month window for the due list; projection horizon is only shown when tenure/target exists.
- Maximum 600 rows (50 years) to keep screens and math bounded.

### 3.2 Row shape and statuses

```ts
export type SavingsRowStatus =
  | 'paid' | 'partial' | 'planned' | 'due' | 'overdue' | 'upcoming' | 'matured';

export interface SavingsScheduleRow {
  month: string;
  scheduledPaise: number;
  actualPaise: number;
  plannedPaise: number;
  status: SavingsRowStatus;
  /** Running total of actual contributions up to and including this row. */
  cumulativeInvestedPaise: number;
  /** Estimated value of actual contributions by this month (projection). */
  projectedValuePaise: number;
}
```

Status ladder (mirrors EMI semantics):

| Status | Condition |
|---|---|
| `paid` | `actualPaise >= scheduledPaise` |
| `partial` | `0 < actualPaise < scheduledPaise` |
| `planned` | no actual, but `plannedPaise >= scheduledPaise` |
| `overdue` | plan active, month < current month, not settled |
| `due` | plan active, month == current month, today.getDate() >= dueDay, not settled |
| `upcoming` | future month, or current month before dueDay |
| `matured` | plan/maturity month has passed (only on the maturity marker row/plan card) |

Paused/completed plans keep their rows but are excluded from “due/overdue” counts and reminders. Partial payments replace the month’s recorded amount (same upsert rule as `markPayment`); extra amounts are recorded as lump sums.

### 3.3 Overview

```ts
export interface SavingsOverview {
  schedule: SavingsScheduleRow[];
  investedPaise: number;          // principal + actual contributions
  plannedPaise: number;           // future scheduled installments
  nextDue?: SavingsScheduleRow;
  overdueCount: number;
  paidCount: number;
  pendingCount: number;
  progressRatio: number;          // invested / target-or-total-contributed, clamped 0..1
  projectedValuePaise: number;    // value of actual money today
  maturityValuePaise: number;     // projection if the full schedule is paid
  maturityMonth?: string;
  gainPaise: number;              // maturityValue - totalContributed
  monthlyCommitmentPaise: number; // normalized per month for Home/Insights
  displayStatus: 'active' | 'paused' | 'matured' | 'completed';
}

export function getSavingsOverview(plan, contributions, today = new Date()): SavingsOverview;
export function aggregateSavings(plans, contributions, today = new Date()): {
  invested: number; target: number; monthlyCommitment: number;
  overdue: number; nextDue?: { planId; planName; month; amountPaise };
  activeCount: number; maturedCount: number;
};
```

### 3.4 Projection formulas (normative)

Let `r = annualRatePct / 100`, `m = compounding periods per year`, `i = r / 12` for monthly projections.

- **FD (compound):** `A = P · (1 + r/m)^(m · t)`, `t = tenureMonths / 12`.
- **FD (simple):** `A = P · (1 + r · t)`.
- **RD:** row-wise simulation is the source of truth:
  `A = Σ_{k=0}^{n−1} C · (1 + r/m)^(m · remainingMonths_k / 12)`,
  where a deposit made at the start of period `k` grows for the remaining months to maturity. Quarterly compounding (`m = 4`) is the default.
- **SIP / NPS:** deposits at the start of each month:
  `A = P·(1+i)^N + C · ((1+i)^N − 1)/i · (1+i)`; if `i = 0`, `A = P + C·N`.
  This is an **expected-return projection**, not a guarantee; UI labels it “Est. value”.
- **PPF:** yearly compounding; contributions are simulated month-by-month and compounded annually.
- **Goal:** value = invested (or `P + C·N` if a rate is supplied); no interest by default.
- **Zero rate / none:** `A = total contributions`.
- **Current projected value** replays only actual contributions/opening principal from their month to today. It never includes money the user has not paid.
- **Maturity value** assumes every remaining scheduled installment is paid on time. Missed installments reduce `investedPaise`/`projectedValuePaise` but not the quoted “if you keep contributing” maturity.

Rounding: compute in paise, `Math.round` only at display boundaries; totals always sum rows rather than re-deriving from a rounded monthly figure. Final row absorbs any 1-paise residual.

### 3.5 Progress semantics

- **Goal:** `invested / targetPaise` (clamped), plus “₹X to go” and target month.
- **FD:** time progress (`elapsedMonths / tenureMonths`) and value progress; primary number is invested + est. maturity.
- **RD/SIP/PPF/NPS:** installment progress (`paidCount / installmentCount`) and target-corpus progress when a target exists; show both “Invested” and “Est. maturity”.
- Completed when `target > 0 && invested >= target` **or** the final installment is paid **or** the user marks the plan completed.

---

## 4. Store (`src/store/savings.ts`)

```ts
interface SavingsState {
  plans: SavingsPlan[];
  contributions: SavingsContribution[];

  add: (plan: Omit<SavingsPlan, 'id'>) => SavingsPlan;
  updatePlan: (id: string, patch: Partial<Omit<SavingsPlan, 'id'>>) => void;
  remove: (id: string) => void;
  setStatus: (id: string, status: SavingsPlanStatus) => void;

  /** Upserts the actual/planned contribution for plan+month (lump sums always insert). */
  markContribution: (input: {
    planId: string; month: string; amountPaise: number;
    kind: SavingsContributionKind; date?: string; note?: string; lumpSum?: boolean;
  }) => SavingsContribution;
  removeContribution: (id: string) => void;
}
```

- Persist key: **`ledger.savings`**, `version: 1`.
- IDs use the existing `uid()` pattern; prefixes `sp`/`sc` are optional but useful in logs.
- `migrateSavingsState` is defensive on every rehydrate: drops unknown types/frequencies/statuses, invalid `YYYY-MM` months, non-finite/negative paise, rates outside `0..100`, tenure outside `1..720`, `dueDay` outside `1..31`; drops contributions whose plan no longer exists; clamps to valid enums. Corrupt storage must never crash.
- `updatePlan` recomputes nothing stored (derived); it only normalizes fields (e.g. FD forces frequency `one-time` and contribution `0` unless top-ups are enabled).
- `remove(planId)` removes its contributions. Linked ledger entries are removed by the caller helper (§5) so the store stays domain-clean.

### 4.1 Migration from Goals

New one-time helper `src/lib/savingsMigration.ts`:

```
migrateLegacyGoals(): Promise<{ imported: number }>
```

1. Read `ledger.goals` from AsyncStorage (`state.goals`).
2. Map each `Goal` → `SavingsPlan`:
   - `type: 'goal'`, `name`, `startMonth: monthKey(today)`,
   - `principalPaise: savedPaise` (opening saved amount),
   - `contributionPaise: 0`, `frequency: 'monthly'`,
   - `targetPaise`, `targetMonth`, `annualRatePct: 0`, `compounding: 'none'`,
   - `trackLedger: false`, `status: savedPaise >= targetPaise ? 'completed' : 'active'`.
3. Skip IDs already present in `ledger.savings`.
4. Write the merged plans into `useSavings`, persist, set `ledger.savings-migrated = '1'`, then remove `ledger.goals`.
5. Run once after store hydration in `RootLayout` (and for signed-in accounts during the first sync bootstrap — §10).

Old `goals` data is preserved as plans; no progress is lost. The `Goal` type, `useGoals` store, `/goals`, `/goal-new`, `seedGoals`, and their routes are removed after the migration ships.

---

## 5. Ledger integration (`src/lib/savingsLedger.ts`)

The Plan tab’s **Mark paid** button and the detail screen’s **Record contribution** both call one orchestrator:

```ts
saveSavingsPayment({
  plan, month, amountPaise, date, note,
  addToLedger, existing,
}): { contribution, entry? }
```

Rules:

- Upsert `SavingsContribution` for `planId + month + kind:'actual'` (replaces an existing installment payment for that month).
- If `addToLedger && plan.trackLedger`:
  - find an entry with `savingsContributionId === contribution.id`;
  - update it if present, else create `{ kind:'actual', type:'saving', amountPaise, category: plan.ledgerCategory ?? defaultForType, month, date, note, savingsContributionId }`;
  - if `addToLedger` is off on an edit, delete the previously linked entry.
- Deleting a contribution (`deleteSavingsPayment`) removes the contribution and any linked entry.
- Deleting a plan removes all its contributions and all linked entries.
- `useEntries` gets `removeSavingsContributionEntries(ids)` (mirrors `removeLoanPaymentEntries`).
- Ledger entries remain normal savings entries: they count in balance/savings totals, so plan progress and cash flow stay consistent **without** adding plan totals to selectors again.

Default ledger category by type: SIP/RD/FD/PPF/NPS → `Investment`; Goal → `Goals`; user can override per plan (dropdown from the existing saving categories).

### 5.1 Mark-as-paid UX rules

- Prefill amount with the **remaining** scheduled amount (`scheduled − already paid`), not the full installment.
- Date defaults to today, must match the installment month (`YYYY-MM-DD`).
- Toggle “Add to ledger” defaults to `plan.trackLedger`, visible in the sheet.
- On success: haptic + success toast, row becomes `paid`, budgets/reminders refresh.
- Partial amount → row `partial`, remaining shown on the card and Plan row.
- Editing/deleting an existing payment is available from the contribution list and the payment sheet.

---

## 6. Screens, components & flows

Routes (Expo Router, all non-route components outside `src/app/`):

| Route | Purpose |
|---|---|
| `/savings` | Savings Plans list (replaces `/goals`) |
| `/savings-new` | Create/edit plan modal |
| `/savings/[id]` | Plan detail |
| `/savings/[id]/schedule` | Full schedule + payment history |
| `/savings-payment` | Record/edit contribution sheet (transparent modal) |

### 6.1 `/savings` — list

- `ScreenHeader` “Savings Plans”, back, `+` button; `Screen refreshable`.
- **Ink summary hero:** total invested, total target/projected corpus, monthly commitment, progress bar, `N active · M matured` line.
- **Filter chips:** All · SIP · RD · FD · PPF · NPS · Goal (horizontal scroll, `accessibilityRole="tab"`).
- **Plan cards** (swipe left for Edit/Delete, long-press action sheet):
  - type icon/tint, name, institution/purpose, type badge, status pill (`Active`, `Paused`, `Matured`, `Overdue`, `Completed`);
  - invested amount, target/maturity amount, progress bar/ring;
  - next due (`₹X · 5 Aug`), `N of M paid`, or `Matures Mar 2027`;
  - quick action: **Pay** (recurring due/next) or **Add** (FD top-up / goal deposit).
- Completed/matured plans collapsed under a “Completed plans (N)” section, like completed loans`.
- Empty state reuses the `goal` illustration with copy “Start your first savings plan”.
- `hideAmounts` masks all amounts via `<Money>`.

### 6.2 `/savings-new` — create/edit

- `Sheet` modal, `KeyboardAvoidingView`, `ScrollView keyboardShouldPersistTaps="handled"`.
- **Type picker:** horizontally scrollable cards/chips (icon + label + one-line description). Changing type:
  - applies registry defaults (frequency, compounding, tenure, due day, ledger category);
  - shows/hides fields;
  - warns before losing incompatible entered values (not a hard reset once user has edited).
- Fields:
  - Plan name + quick-pick chips per type.
  - Institution (optional), purpose (optional).
  - **FD:** deposit amount, interest rate, tenure (months chips + free input), compounding, start month. Maturity preview.
  - **RD/SIP/PPF/NPS:** installment amount, frequency chips, due duty (1/5/10/15/28 + free), tenure months or target month (chips for 1/3/5/10/15/20/30 years), expected/interest rate, compounding (fixed types).
  - **Goal:** target amount, target month, optional monthly contribution.
  - Opening amount already saved (all types; pre-filled from legacy on edit).
  - Track in ledger toggle; reminders toggle; ledger category picker; note.
- **Live estimate card** (dark ink, like loan-new): monthly commitment, total contributed, est. maturity value, est. gain, maturity month, first 3 installments (month + amount + running total).
- Inline validation with red border + helper text; primary button disabled until valid.
- Footer: Cancel | Create/Save. Delete (danger) when editing, with contribution count in the confirmation.
- On create → `router.replace('/savings/[id]')` so the new plan is visible immediately (same as loan-new).

### 6.3 `/savings/[id]` — detail

- Header: plan name, subtitle (`type · institution`), Edit button.
- **Ink hero:** invested/current value, progress bar, next due or maturity month, paid/pending counts.
- **Stat tiles:** monthly commitment, total contributed, est. value today, maturity value, est. gain, maturity date.
- **Primary action card:** “Record contribution” or “Add deposit” → opens `/savings-payment` with the next due month (or today for lump sums).
- **Contributions & schedule** card → `/savings/[id]/schedule`.
- **Plan facts:** type, rate, compounding, tenure, frequency, due day, start, target, ledger category.
- Actions: Pause/Resume, Mark completed, Edit, Delete. Delete confirmation includes contribution count and mentions linked ledger entries.

### 6.4 `/savings/[id]/schedule`

- `Segmented`: `Scheduled (N)` | `Paid (N)` | `All`.
- Virtualized `SectionList` (scrollEnabled=false inside `Screen`, same pattern as loan schedule), capped rows.
- Row: status icon + month, scheduled amount, actual/planned amount, cumulative invested; tap opens the payment sheet; closed/matured rows are non-interactive.
- Payment history includes lump sums and extra deposits with edit/delete.
- Empty states for “No payments yet” / “No scheduled installments”.

### 6.5 `SavingsContributionSheet` + `/savings-payment`

Mirrors `LoanPaymentSheet`:

- Amount (prefilled remaining), date (`DateField`), note, “Add to ledger” toggle, delete when editing.
- Month/plan context in the subtitle; validation matches backend date/month rules.
- Uses `Sheet`, `useToast`, haptics; closes and refreshes on save.

### 6.6 Reusable components

- `SavingsPlanCard.tsx` — list card with quick Pay/Add.
- `SavingsSummaryCard.tsx` — ink hero for the list.
- `SavingsTypePicker.tsx` — product selector.
- `SavingsContributionSheet.tsx` — payment form (used by route).
- `SavingsPlanRow.tsx` — compact row for the Plan tab.
- `SavingsStatusPill.tsx` — text + icon status (never color-only).
- Reuse `ProgressRing`, `ProgressBar`, `Sparkline`/`BarChart` for projection visuals.

---

## 7. App integration

### 7.1 Home (`src/app/(tabs)/index.tsx`)

Replace the Goals card with a **Savings** card:

- icon `target`, savings tint;
- no plans → “No savings plans yet — create one”;
- overdue → red `N contributions overdue`;
- next due → `Next ₹X · 5 Aug`; otherwise `Matured/active` summary;
- right side: total invested via `<Money>`;
- tap → `/savings`;
- single summary row (like Loans & EMI) — no per-goal rows on Home; goal-type plans are already part of the invested/next-due/overdue totals via `aggregateSavings`, and their progress lives on the Savings screens;
- the Savings metric card counts cash actually moved: manual and contribution-linked saving entries plus `actual` contributions recorded with the ledger link off (`unlinkedSavingsTotal()`), so a recorded installment never needs a duplicate manual entry; plan opening principal and `planned` installments stay out of it.

**Available balance and recorded savings.** The Home *Total balance* card, the `AVAILABLE BALANCE` sheet and the Android balance widget deduct savings recorded with the ledger link off. `unlinkedSavingsTotal()` in `src/lib/selectors.ts` counts `actual` contributions that have no entry carrying their `savingsContributionId`; linked contributions are already in the ledger, so nothing is counted twice. Plan opening `principalPaise` and `planned` contributions are not deducted.

### 7.2 Plan tab (`src/app/(tabs)/plan.tsx`)

Add a collapsible **“Savings plans”** card after “EMI / Loans”, only for recurring plans active in the selected month:

- Header total = scheduled amount for the selected month; item count = plans.
- Row: type icon, plan name, `Paid` / `Partial · ₹X left` / `Due` / `Overdue` / `Upcoming`, amount, and a **Pay** button (min 44×44, accessible label).
- Pay → `/savings-payment?planId=…&month=…`.
- Row tap → `/savings/[id]`.
- Empty state: “No savings contribution scheduled this month” + link to Savings.
- Hero/summary: show “EMI + savings left to pay this month” with the EMI and savings-plan remainders, plus the combined amount due.
- **Planned savings:** add every active plan's scheduled installment for the month to the Savings metric, so RD/SIP/PPF/NPS commitments count without creating duplicate budget entries.
- **Left to allocate:** subtract those installments once (they are already inside the Savings metric) together with the **full EMI due for the month** (not just what has been paid, so the figure stays stable all month):
  `left = plannedIncome − plannedExpense − (plannedSaving + savingsScheduled) − emiDue`.
- Only `actual` loan payments and prepayments count as paid; `planned` EMI/contribution payments are placeholders and never settle an installment in the "left" math.
- Add the one-line explainer: “EMIs and savings plans are tracked separately from planned entries — don’t budget the same amount twice.”
- No planned saving entries are auto-created (avoids duplicates). This is the recommended policy; see §13 for the alternative.

### 7.3 Settings (`src/app/settings.tsx`)

- Replace the “Goals” row with “Savings plans” → `/savings`.
- Update the reminder copy to cover savings contributions (or add a separate toggle — §13).
- Account deletion clears `useSavings` (plans + contributions) in addition to entries/loans/goals shim.
- “Load sample data” seeds sample savings plans instead of goals (optional; keep sample entries unchanged).
- CSV/backup includes savings plans + contributions (Phase P4).

### 7.4 Insights (optional P4)

Add a “Savings plans” card: total invested, monthly commitment, projected corpus at maturity, and share of income committed. Reuse `aggregateSavings`.

### 7.5 Reminders (`src/lib/reminders.ts` + `reminderContent.ts`)

- Extend the existing scheduler to savings recurring rows (current + next month), skipping paid/partial-settled, paused, completed, and `remindersEnabled === false`.
- Fire 3 days before `dueDay` 09:00 and on `dueDay` 09:00; content:
  `"{Plan} contribution {₹X} due today/in 3 days"`; amounts omitted when `hideAmounts`.
- `data: { type: 'savings', planId }`; notification tap → `/savings/[id]`.
- Reschedule on plan/contribution/settings changes (debounced), cancel on delete/pause/mark paid.
- Reuse `billReminders` (copy updated to “EMIs and savings contributions”) unless a separate toggle is preferred (§13). No new native dependency — `expo-notifications` is already installed.

---

## 8. Offline persistence & sync

### 8.1 Local-first

- `ledger.savings` persists plans + contributions via Zustand `persist` with defensive `migrate` (same storage adapter as other stores).
- Derived data is never persisted; screens recompute via `useMemo` + a contribution index (`Map<planId, SavingsContribution[]>`) so a 600-row schedule is not O(n²).
- Legacy `ledger.goals` is converted once and removed.

### 8.2 Cloud sync (`src/lib/dataSync.ts`) — Phase P3

New resources:

- `savings-plans`
- `savings-contributions`

Changes:

- `Resource` union, `DomainRecord`, `Snapshot` (`savingsPlans`, `savingsContributions`), `emptySnapshot`, `normalizeSnapshot`, `currentSnapshot`, `applySnapshot`, `persistSnapshot` (`ledger.savings`, version 1), `mergeSnapshots`, `localRecords`, `orderChange` (plans before contributions), `withoutServerFields`, `applyOneRemote`, `payloadFor`, `fetchBootstrap` cursors, `BootstrapResponse`.
- `startDataSync` observes `useSavings` plans and contributions.
- Legacy goals: on first bootstrap for an account with `resources.goals`, map them into savings plans (same mapping as §4.1), enqueue the new plans, enqueue goal deletions, and never re-apply them. Flag `ledger.savings-migrated.<userId>`. After all clients are updated, remove `goals` from the backend.

Backend (`backend/src`):

- `models.ts`: `savingsPlanSchema` (`ownedBase` + plan fields, enums, numeric bounds, indexes on `ownerId+clientId`, `ownerId+updatedAt`) and `savingsContributionSchema` (index `ownerId+planId+month+kind+deletedAt`).
- `resources.ts`: zod `savingsPlanFields` (strict) + `savingsContributionFields` (strict), date/month superRefines (actual requires date; date matches month; scheduled rows cannot be lump sums without a month), plan existence check for contributions, delete guards (plan with contributions → `RECORDS_LINKED`; contribution with linked entry → `RECORDS_LINKED`, mirrors loans), list filters (`type`, `planId`, `month`).
- `sync.ts`: add both models to bootstrap/changes, resource order (plans before contributions on create, reverse on delete), cursors.
- `server.ts`: include both collections in the account sync/export/delete lists.
- API tests/manual checks for create/update/delete/conflict paths.

If backend deployment is out of scope for this pass, Phase P3 can be deferred; the local app remains fully functional and the store shape is already sync-ready.

---

## 9. React Native features & coding standards

Must be present in the implementation:

- **Accessibility:** `accessibilityRole`/`accessibilityLabel`/`accessibilityState` on every Pressable, tab, chip, toggle; text+icon status (never color-only); ≥44×44 touch targets; `accessibilityLiveRegion` via toast for save/error announcements.
- **Keyboard:** `KeyboardAvoidingView` (iOS padding / Android height), `keyboardShouldPersistTaps="handled"`, `decimal-pad`/`number-pad`, sanitized numeric input, `returnKeyType`.
- **Haptics:** `expo-haptics` light impact on save/pay, success notification on payment (wrapped in `.catch`).
- **Feedback:** `Alert` confirmations for delete/pause/close; success + error toast (extend `Toast` with `showSuccess`, keeping `showError`); disabled/pressed button states.
- **Lists/perf:** `SectionList`/`FlatList` for long schedules; `useMemo` for overview/schedule; contribution `Map`; capped schedule; no per-render allocations that break memo.
- **Responsive:** `useWindowDimensions` for summary/card widths where needed; layouts tested at small phone width; long plan names use `numberOfLines`, `adjustsFontSizeToFit` on money.
- **Dark mode:** only theme tokens (`colors.*`, `radius.*`, `font.*`); no hardcoded light-only colors.
- **Safe areas:** `Screen` handles insets; sheets use `useSafeAreaInsets` (already built in).
- **Swipe/long-press:** `SwipableRow` edit/delete + long-press action sheet on cards.
- **Pull-to-refresh:** `Screen refreshable`.
- **Charts:** `react-native-svg` progress ring + optional projection sparkline.
- **Animations:** existing `Sheet` reanimated gestures; collapsible sections using the established conditional-render pattern (optionally `FadeIn`); no layout jank.
- **Offline-first:** AsyncStorage persists every action; no network required to create/pay.
- **Strict TypeScript:** no `any` in new code, explicit return types for engine functions, union exhaustiveness in registries, comments for non-obvious math.
- **Quality gates:** `npx tsc --noEmit`, `npx expo lint`, and unit tests must pass before “done”.

---

## 10. File-by-file change list

### New

```
src/lib/savings.ts                  # engine: schedule, overview, formulas, statuses
src/lib/savingsProducts.ts          # product registry
src/lib/savingsMigration.ts         # legacy Goal import + defensive migration helpers
src/lib/savingsLedger.ts            # contribution <-> ledger entry orchestration
src/lib/savings.test.ts             # engine/migration unit tests
src/store/savings.ts                # useSavings (plans + contributions)
src/components/SavingsPlanCard.tsx
src/components/SavingsSummaryCard.tsx
src/components/SavingsTypePicker.tsx
src/components/SavingsContributionSheet.tsx
src/components/SavingsPlanRow.tsx
src/components/SavingsStatusPill.tsx
src/app/savings.tsx
src/app/savings-new.tsx
src/app/savings/[id].tsx
src/app/savings/[id]/schedule.tsx
src/app/savings-payment.tsx
```

### Modified

```
src/types.ts                        # SavingsPlan, SavingsContribution, Entry.savingsContributionId
src/app/_layout.tsx                 # register routes; run legacy goal migration once
src/app/(tabs)/index.tsx            # Goals card -> Savings card
src/app/(tabs)/plan.tsx             # Savings plans section, Pay button, left-to-allocate
src/app/settings.tsx                # Savings row, reset/delete, reminder copy
src/store/entries.ts                # removeSavingsContributionEntries (+ optional upsert helper)
src/components/AccumulatedSummaryCard.tsx  # secondaryItems support (backward compatible)
src/components/EmptyState.tsx       # copy/illustration label for savings (reuse `goal`)
src/lib/reminders.ts                # savings reminder sync + tap deep link
src/lib/reminderContent.ts          # savingsReminderContent
src/lib/csv.ts                      # plans/contributions in export (P4)
src/lib/dataSync.ts                 # savings snapshot/resources/observe (P3)
src/data/seed.ts                    # seedSavingsPlans instead of seedGoals
backend/src/models.ts               # savings schemas
backend/src/resources.ts            # savings zod schemas + routes
backend/src/sync.ts                 # savings resources/cursors
backend/src/server.ts               # account export/delete includes savings
```

### Removed after migration

```
src/app/goals.tsx
src/app/goal-new.tsx
src/store/goals.ts
src/data/seed.ts -> seedGoals export
docs/README references to Goals (update copy)
```

`/goals` may temporarily redirect to `/savings` for deep links, then be deleted in the next release.

---

## 11. Implementation phases (TODO)

> Shipped. This checklist is the original execution plan, kept for traceability. Optional/separately-unverified follow-ups remain unchecked (Insights savings card, README/TODO copy, performance profiling).

### Phase P0 — Foundation

- [ ] Add `SavingsType`, `SavingsFrequency`, `SavingsCompounding`, `SavingsPlan`, `SavingsContribution`, `SavingsPlanStatus`; add `Entry.savingsContributionId`.
- [ ] Build `SAVINGS_PRODUCTS` registry with FD/RD/SIP/PPF/NPS/Goal defaults, icons, labels, categories.
- [ ] Implement `src/lib/savings.ts`: period/count/schedule, row statuses, `getSavingsOverview`, `aggregateSavings`, FD/RD/SIP/PPF formulas, lump sums, zero-rate paths, 600-row cap.
- [ ] Write `src/lib/savings.test.ts` (statuses, schedule counts, formulas, lump sums, zero rate, aggregates).
- [ ] Implement `src/store/savings.ts` with persisted `ledger.savings` v1 and defensive migration.
- [ ] Implement `src/lib/savingsMigration.ts` and run it once from `RootLayout`; remove `useGoals`.
- [ ] Add `removeSavingsContributionEntries` to the entries store; implement `savingsLedger` orchestration.
- [ ] Replace `seedGoals` with `seedSavingsPlans`; update sample-data reset.

### Phase P1 — Core savings UI

- [ ] `SavingsStatusPill`, `SavingsPlanCard`, `SavingsSummaryCard`, `SavingsTypePicker`.
- [ ] `/savings` list: hero, filters, cards, quick Pay/Add, completed section, empty state, swipe/long-press actions.
- [ ] `/savings-new`: type picker, conditional fields, defaults, live projection preview, validation, create/edit/delete.
- [ ] `/savings/[id]`: hero, stats, primary action, facts, pause/resume/complete/edit/delete.
- [ ] `/savings/[id]/schedule`: segmented list, contribution history, edit/delete.
- [ ] `SavingsContributionSheet` + `/savings-payment`: amount/date/note/ledger toggle, partial payments, delete.
- [ ] Register all routes in `_layout.tsx` (modal options for `savings-new` and `savings-payment`).

### Phase P2 — App integration

- [ ] Home: replace Goals card with Savings (totals, next due, overdue).
- [ ] Plan: collapsible Savings plans section, per-month statuses, **Pay** button, left-to-pay metric, updated “left to allocate”, explainer copy.
- [ ] Extend `AccumulatedSummaryCard` for the savings line (or add a compact secondary card).
- [ ] Settings: Savings plans row; account deletion/reset clears savings; reminder copy.
- [ ] Toast success variant + haptics wiring.
- [ ] Accessibility pass (roles/labels/states/touch targets) and `hideAmounts` pass.
- [ ] Remove `/goals`/`/goal-new` links and old store references.

### Phase P3 — Reminders, sync & backend

- [ ] Savings reminder content + scheduling/deep link; reschedule on plan/contribution/settings changes; skip paused/completed/paid/hidden amounts.
- [ ] `dataSync`: new snapshot fields/resources, observe stores, bootstrap/changes, persist, merge, migration shim for legacy goals.
- [ ] Backend models/zod/routes/sync/server for `savings-plans` and `savings-contributions`; cascade/link guards.
- [ ] Verify conflict/idempotency paths and account export/delete.

### Phase P4 — Polish, tests, docs

- [ ] Insights savings card (optional): invested, monthly commitment, projected corpus, % of income.
- [ ] CSV/backup export for plans + contributions.
- [ ] Empty/error/loading states reviewed on small screens and dark mode.
- [ ] Performance check on 600-row schedules and 50+ plans.
- [ ] Run `npx tsc --noEmit`, `npx expo lint`, `npx tsx --test src/lib/savings.test.ts`.
- [ ] Update `docs/TODO.md`, `README.md`, and replace Goals copy.

---

## 12. Acceptance criteria

1. **Legacy migration:** upgrading an install with the three seeded goals shows all three as `Goal` savings plans with saved amounts, targets, and target months preserved; `/goals` no longer exists in navigation.
2. **FD:** create ₹1,00,000 @ 7.1% for 12 months with quarterly compounding → maturity ≈ ₹1,07,300; list shows invested ₹1,00,000, maturity date, est. gain; detail shows the same numbers.
3. **RD:** create ₹5,000/month for 12 months @ 6.8% → schedule has 12 rows; Plan tab shows the current month’s ₹5,000 row; **Pay** records the contribution, marks the row paid, creates one linked actual `Investment` entry, and removes it from “left to pay”.
4. **SIP:** create ₹10,000/month for 10 years @ 12% expected return → est. maturity ≈ ₹23.2L (annuity-due formula), zero-rate path works, open-ended plan shows a rolling due list without inventing a maturity.
5. **Partial payment:** pay ₹3,000 of a ₹5,000 installment → row `partial`, ₹2,000 remains, Plan/Home show the remainder; paying the rest marks it `paid`.
6. **Edit:** change installment/rate/tenure/due day → schedule and projections recompute; recorded contributions remain intact; linked ledger entries keep their amounts unless the user edits them.
7. **Delete:** deleting a plan removes its contributions, linked ledger entries, and reminders after confirmation that names the count.
8. **Pause/resume:** paused plans show no due/overdue and schedule no reminders; resume restores them.
9. **Overdue:** an unpaid past month shows danger status on Savings, Home, and Plan; mark-as-paid clears it everywhere.
10. **No double count:** a paid contribution appears once in savings totals — via its linked ledger entry when posted, or via `unlinkedSavingsTotal()` in the available balance when the ledger link is off — never both.
11. **Persistence:** kill/reopen the app → plans, contributions, and ledger links survive; corrupt `ledger.savings` boots without crashing and drops invalid rows.
12. **Hide amounts:** every savings amount (list, detail, Plan, Home, schedule, notifications) is masked via `<Money>`/content logic.
13. **Accessibility:** every action is reachable with a screen reader label; all touch targets ≥44; statuses are text+icon.
14. **Sync/backend (if in scope):** create/edit/delete a plan and a contribution on device A → device B receives them; legacy goals upload once as plans and old goal records are removed.
15. **Quality gates:** `npx tsc --noEmit` clean, `npx expo lint` clean, `npx tsx --test src/lib/savings.test.ts` green.

---

## 13. Open decisions (please confirm before execution)

1. **Product types:** SIP · RD · FD · PPF · NPS · Goal. Add more now (e.g. SSY, ELSS, Gold, Post Office MIS) or keep the registry ready for later?
2. **Goal compatibility:** fully replace Goals (recommended, with migration) or keep a separate Goals tab and add Savings as a new section? Plan assumes full replacement.
3. **Backend sync:** include Phase P3 (new `savings-plans` / `savings-contributions` resources) in this pass, or ship local-only first and defer sync?
4. **Plan-tab behavior:** separate “Savings plans” section with Pay (recommended, matches EMI, no duplicate entries), or auto-create planned `saving` entries for each recurring plan?
5. **FD opening deposit:** count it as invested immediately (recommended) and optionally create a linked ledger entry at creation, or require the user to record the deposit manually?
6. **Reminder toggle:** reuse the existing `billReminders` toggle (recommended, less UI), or add a separate “Savings reminders” setting?
7. **Default rates/tenures:** keep user-entered rates with static placeholder suggestions (recommended, avoids stale bank rates), or seed editable product defaults (e.g. PPF 7.1%)?
8. **Maturity/interest assumptions:** quarterly compounding for FD/RD and monthly annuity-due for SIP/NPS okay, or do you need bank-specific payout modes (non-cumulative FD, monthly interest payout)?
