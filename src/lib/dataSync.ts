import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Entry, EntryType, Loan, LoanPayment, SavingsContribution, SavingsPlan } from '@/types';
import { authenticatedRequest, ApiError } from './api';
import { useEntries } from '@/store/entries';
import { useSavings } from '@/store/savings';
import { useLoans } from '@/store/loans';
import { useSmsCapture, type SmsCaptureState } from '@/store/smsCapture';
import { useCategories } from '@/store/categories';
import { useEntrySync } from '@/store/entrySync';
import { categoryKey, type CategoryDefinition } from './categories';
import { GUEST_USER_ID, isLocalOnlyUserId } from './appMode';

type Resource = 'entries' | 'savings-plans' | 'savings-contributions' | 'loans' | 'loan-payments';
type DomainRecord = Entry | SavingsPlan | SavingsContribution | Loan | LoanPayment;
type SmsCaptureSnapshot = Pick<SmsCaptureState, 'enabled' | 'lastScannedAt' | 'suggestions'>;
type CategorySnapshot = {
  customCategories: Record<EntryType, CategoryDefinition[]>;
  hiddenCategories: Record<EntryType, string[]>;
};
type Snapshot = {
  entries: Entry[];
  savingsPlans: SavingsPlan[];
  savingsContributions: SavingsContribution[];
  loans: Loan[];
  payments: LoanPayment[];
  smsCapture: SmsCaptureSnapshot;
  categories: CategorySnapshot;
};
type Change = {
  opId: string;
  resource: Resource;
  id: string;
  deleted: boolean;
  queuedAt: string;
  data?: Record<string, unknown>;
};
type RemoteRecord = Record<string, unknown> & { id?: string; clientId?: string; updatedAt?: string; deletedAt?: string };
type CollectionPage<T> = { data: T[]; nextCursor: string | null };
type BootstrapResponse = {
  resources: {
    entries: CollectionPage<RemoteRecord>;
    'savings-plans': CollectionPage<RemoteRecord>;
    'savings-contributions': CollectionPage<RemoteRecord>;
    loans: CollectionPage<RemoteRecord>;
    'loan-payments': CollectionPage<RemoteRecord>;
  };
};

const ownerKey = 'ledger.domain-owner';
const outboxKey = (userId: string) => `ledger.sync-outbox.${userId}`;
const cacheKey = (userId: string) => `ledger.domain-cache.${userId}`;
const cursorKey = (userId: string) => `ledger.sync-cursor.${userId}`;
const bootstrapKey = (userId: string) => `ledger.sync-bootstrapped.${userId}`;
const emptyCategoryMap = <T,>(): Record<EntryType, T[]> => ({ expense: [], income: [], saving: [] });
const emptySnapshot = (): Snapshot => ({
  entries: [],
  savingsPlans: [],
  savingsContributions: [],
  loans: [],
  payments: [],
  smsCapture: { enabled: false, lastScannedAt: null, suggestions: [] },
  categories: { customCategories: emptyCategoryMap(), hiddenCategories: emptyCategoryMap() },
});

let generation = 0;
let activeUserId: string | null = null;
const accountControllers = new Map<string, AbortController>();
let suppressStoreEvents = false;
let cycleInFlight: Promise<Error | null> | null = null;
let cycleInFlightUserId: string | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let activeCleanup: (() => void) | null = null;
let retryCount = 0;
let startupInFlight: { userId: string; promise: Promise<void> } | null = null;

function makeOpId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function currentSnapshot(): Snapshot {
  return {
    entries: useEntries.getState().entries,
    savingsPlans: useSavings.getState().plans,
    savingsContributions: useSavings.getState().contributions,
    loans: useLoans.getState().loans,
    payments: useLoans.getState().payments,
    smsCapture: {
      enabled: useSmsCapture.getState().enabled,
      lastScannedAt: useSmsCapture.getState().lastScannedAt,
      suggestions: useSmsCapture.getState().suggestions,
    },
    categories: {
      customCategories: useCategories.getState().customCategories,
      hiddenCategories: useCategories.getState().hiddenCategories,
    },
  };
}

function applySnapshot(snapshot: Snapshot) {
  suppressStoreEvents = true;
  try {
    useEntries.setState({ entries: snapshot.entries });
    useSavings.setState({ plans: snapshot.savingsPlans, contributions: snapshot.savingsContributions });
    useLoans.setState({ loans: snapshot.loans, payments: snapshot.payments });
    useSmsCapture.setState(snapshot.smsCapture);
    useCategories.setState(snapshot.categories);
  } finally {
    suppressStoreEvents = false;
  }
}

async function persistSnapshot(snapshot: Snapshot) {
  await AsyncStorage.multiSet([
    ['ledger.entries', JSON.stringify({ state: { entries: snapshot.entries }, version: 1 })],
    ['ledger.savings', JSON.stringify({ state: { plans: snapshot.savingsPlans, contributions: snapshot.savingsContributions }, version: 1 })],
    ['ledger.loans', JSON.stringify({ state: { loans: snapshot.loans, payments: snapshot.payments }, version: 2 })],
    ['ledger.sms-capture', JSON.stringify({ state: snapshot.smsCapture, version: 1 })],
    ['ledger.categories', JSON.stringify({ state: snapshot.categories, version: 2 })],
  ]);
}

async function waitForStoreHydration() {
  const stores = [useEntries, useSavings, useLoans, useSmsCapture, useCategories];
  await Promise.all(stores.map((store) => new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) {
      resolve();
      return;
    }
    const unsubscribe = store.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  })));
}

function normalizeSnapshot(snapshot: Partial<Snapshot>): Snapshot {
  const empty = emptySnapshot();
  return {
    entries: snapshot.entries ?? empty.entries,
    savingsPlans: snapshot.savingsPlans ?? empty.savingsPlans,
    savingsContributions: snapshot.savingsContributions ?? empty.savingsContributions,
    loans: snapshot.loans ?? empty.loans,
    payments: snapshot.payments ?? empty.payments,
    smsCapture: { ...empty.smsCapture, ...snapshot.smsCapture },
    categories: {
      customCategories: { ...empty.categories.customCategories, ...snapshot.categories?.customCategories },
      hiddenCategories: { ...empty.categories.hiddenCategories, ...snapshot.categories?.hiddenCategories },
    },
  };
}

function mergeRows<T extends { id: string }>(accountRows: T[], guestRows: T[]) {
  const rows = new Map(accountRows.map((row) => [row.id, row]));
  for (const row of guestRows) if (!rows.has(row.id)) rows.set(row.id, row);
  return [...rows.values()];
}

function mergeCategoryDefinitions(account: CategorySnapshot, guest: CategorySnapshot): CategorySnapshot {
  const customCategories = emptyCategoryMap<CategoryDefinition>();
  const hiddenCategories = emptyCategoryMap<string>();
  for (const type of ['expense', 'income', 'saving'] as const) {
    const categories = new Map<string, CategoryDefinition>();
    for (const category of account.customCategories[type]) categories.set(categoryKey(category.name), category);
    for (const category of guest.customCategories[type]) categories.set(categoryKey(category.name), category);
    customCategories[type] = [...categories.values()];
    const customKeys = new Set(customCategories[type].map((category) => categoryKey(category.name)));
    const hidden = new Map<string, string>();
    for (const name of [...account.hiddenCategories[type], ...guest.hiddenCategories[type]]) {
      const key = categoryKey(name);
      if (!customKeys.has(key) && !hidden.has(key)) hidden.set(key, name);
    }
    hiddenCategories[type] = [...hidden.values()];
  }
  return { customCategories, hiddenCategories };
}

function mergeSnapshots(account: Snapshot, guest: Snapshot): Snapshot {
  return {
    entries: mergeRows(account.entries, guest.entries),
    savingsPlans: mergeRows(account.savingsPlans, guest.savingsPlans),
    savingsContributions: mergeRows(account.savingsContributions, guest.savingsContributions),
    loans: mergeRows(account.loans, guest.loans),
    payments: mergeRows(account.payments, guest.payments),
    smsCapture: guest.smsCapture,
    categories: mergeCategoryDefinitions(account.categories, guest.categories),
  };
}

type AccountActivation = { shouldMigrate: boolean; guestSnapshot?: Snapshot };

async function activateAccount(userId: string): Promise<AccountActivation> {
  const previousUserId = await AsyncStorage.getItem(ownerKey);
  if (previousUserId === userId) return { shouldMigrate: false };
  const current = currentSnapshot();
  if (previousUserId) await AsyncStorage.setItem(cacheKey(previousUserId), JSON.stringify(current));
  const stored = previousUserId ? await AsyncStorage.getItem(cacheKey(userId)) : null;
  const guestSnapshot = previousUserId === GUEST_USER_ID ? current : undefined;
  const accountSnapshot = stored
    ? normalizeSnapshot(JSON.parse(stored) as Partial<Snapshot>)
    : previousUserId ? emptySnapshot() : current;
  const next = guestSnapshot ? mergeSnapshots(accountSnapshot, guestSnapshot) : accountSnapshot;
  applySnapshot(next);
  await persistSnapshot(next);
  await AsyncStorage.setItem(ownerKey, userId);
  return { shouldMigrate: previousUserId === null, ...(guestSnapshot ? { guestSnapshot } : {}) };
}

export async function activateLocalGuest(userId: string) {
  const pendingCycle = cycleInFlight;
  stopDataSync();
  if (pendingCycle) await pendingCycle;
  await waitForStoreHydration();
  const previousUserId = await AsyncStorage.getItem(ownerKey);
  if (previousUserId === userId) return;
  const current = currentSnapshot();
  if (previousUserId) await AsyncStorage.setItem(cacheKey(previousUserId), JSON.stringify(current));
  const stored = await AsyncStorage.getItem(cacheKey(userId));
  const next = stored
    ? normalizeSnapshot(JSON.parse(stored) as Partial<Snapshot>)
    : previousUserId ? emptySnapshot() : current;
  applySnapshot(next);
  await persistSnapshot(next);
  await AsyncStorage.setItem(ownerKey, userId);
}

function payloadFor(resource: Resource, record: DomainRecord): Record<string, unknown> {
  const { id, ...fields } = record;
  if (resource === 'loans') {
    const { emiPaise: _derivedEmi, ...loanFields } = fields as Loan;
    return { ...loanFields, clientId: id };
  }
  if (resource === 'savings-plans') {
    // createdAt/updatedAt are server-managed; the local plan keeps them for UI ordering.
    const { createdAt: _created, updatedAt: _updated, ...planFields } = fields as SavingsPlan;
    return { ...planFields, clientId: id };
  }
  return { ...fields, clientId: id };
}

async function readOutbox(userId: string): Promise<Change[]> {
  const raw = await AsyncStorage.getItem(outboxKey(userId));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as Change[] : [];
  } catch {
    return [];
  }
}

let outboxWrite: Promise<void> = Promise.resolve();
function updateOutbox(userId: string, update: (changes: Change[]) => Change[]) {
  const operation = outboxWrite.catch(() => {}).then(async () => {
    const changes = update(await readOutbox(userId));
    await AsyncStorage.setItem(outboxKey(userId), JSON.stringify(changes));
    return changes;
  });
  outboxWrite = operation.then(() => undefined, () => undefined);
  return operation;
}

async function enqueue(userId: string, resource: Resource, record: DomainRecord, deleted = false) {
  const id = record.id;
  const data = deleted ? undefined : payloadFor(resource, record);
  const next: Change = { opId: makeOpId(), resource, id, deleted, queuedAt: new Date().toISOString(), ...(data ? { data } : {}) };
  await updateOutbox(userId, (changes) => {
    const remaining = changes.filter((change) => !(change.resource === resource && change.id === id));
    remaining.push(next);
    return remaining;
  });
  if (resource === 'entries') useEntrySync.getState().markPending(userId, id);
}

function orderChange(a: Change, b: Change) {
  if (a.deleted !== b.deleted) return a.deleted ? -1 : 1;
  const order: Resource[] = a.deleted
    ? ['entries', 'loan-payments', 'loans', 'savings-contributions', 'savings-plans']
    : ['loans', 'savings-plans', 'savings-contributions', 'loan-payments', 'entries'];
  return order.indexOf(a.resource) - order.indexOf(b.resource);
}

function withoutServerFields(record: RemoteRecord, resource: Resource): DomainRecord {
  const { id: remoteId, clientId, createdAt: _created, updatedAt: _updated, deletedAt: _deleted, ownerId: _owner, __v: _version, ...fields } = record;
  const id = String(remoteId ?? clientId ?? '');
  if (resource === 'entries') return { ...fields, id } as unknown as Entry;
  if (resource === 'savings-plans') return { ...fields, id } as unknown as SavingsPlan;
  if (resource === 'savings-contributions') return { ...fields, id } as unknown as SavingsContribution;
  if (resource === 'loans') return { ...fields, id } as unknown as Loan;
  return { ...fields, id } as unknown as LoanPayment;
}

async function applyOneRemote(resource: Resource, record: RemoteRecord, deleted = false) {
  const id = String(record.id ?? record.clientId ?? '');
  if (!id) return;
  const snapshot = currentSnapshot();
  if (resource === 'entries') snapshot.entries = deleted ? snapshot.entries.filter((x) => x.id !== id) : replaceById(snapshot.entries, withoutServerFields(record, resource) as Entry);
  if (resource === 'savings-plans') snapshot.savingsPlans = deleted ? snapshot.savingsPlans.filter((x) => x.id !== id) : replaceById(snapshot.savingsPlans, withoutServerFields(record, resource) as SavingsPlan);
  if (resource === 'savings-contributions') snapshot.savingsContributions = deleted ? snapshot.savingsContributions.filter((x) => x.id !== id) : replaceById(snapshot.savingsContributions, withoutServerFields(record, resource) as SavingsContribution);
  if (resource === 'loans') snapshot.loans = deleted ? snapshot.loans.filter((x) => x.id !== id) : replaceById(snapshot.loans, withoutServerFields(record, resource) as Loan);
  if (resource === 'loan-payments') snapshot.payments = deleted ? snapshot.payments.filter((x) => x.id !== id) : replaceById(snapshot.payments, withoutServerFields(record, resource) as LoanPayment);
  applySnapshot(snapshot);
  await persistSnapshot(snapshot);
}

function replaceById<T extends { id: string }>(rows: T[], value: T): T[] {
  const index = rows.findIndex((row) => row.id === value.id);
  if (index < 0) return [...rows, value];
  const next = [...rows];
  next[index] = value;
  return next;
}

async function acknowledgeChange(userId: string, change: Change) {
  const remaining = await updateOutbox(userId, (changes) => changes.filter((item) => item.opId !== change.opId));
  if (change.resource === 'entries' && !remaining.some((item) => item.resource === 'entries' && item.id === change.id)) {
    useEntrySync.getState().markSynced(userId, change.id);
  }
}

function syncRequest<T>(userId: string, path: string, options: RequestInit = {}) {
  return authenticatedRequest<T>(path, { ...options, signal: accountControllers.get(userId)?.signal });
}

async function syncChange(userId: string, change: Change) {
  const base = `/${change.resource}/${encodeURIComponent(change.id)}`;
  if (change.deleted) {
    try {
      await syncRequest<void>(userId, base, { method: 'DELETE' });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404) throw error;
    }
    return;
  }
  const payload = { ...(change.data ?? {}) };
  if (change.resource === 'entries') delete payload.smsCapture;
  if (change.resource === 'loans') delete payload.emiPaise;
  try {
    await syncRequest(userId, `/${change.resource}`, { method: 'POST', body: JSON.stringify(payload) });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409 || error.code !== 'CLIENT_ID_CONFLICT') throw error;
    const response = await syncRequest<{ data: RemoteRecord }>(userId, `${base}?includeDeleted=true`);
    const remote = response.data;
    if (remote.deletedAt) {
      await applyOneRemote(change.resource, remote, true);
      return;
    }
    const remoteUpdatedAt = remote.updatedAt;
    if (!remoteUpdatedAt || new Date(remoteUpdatedAt).getTime() > new Date(change.queuedAt).getTime()) {
      await applyOneRemote(change.resource, remote);
      return;
    }
    const { clientId: _clientId, ...fields } = payload;
    await syncRequest(userId, base, {
      method: 'PATCH',
      headers: { 'If-Match': new Date(remoteUpdatedAt).toISOString() },
      body: JSON.stringify(fields),
    });
  }
}

async function flushOutbox(userId: string) {
  const changes = (await readOutbox(userId)).sort(orderChange);
  for (const change of changes) {
    await syncChange(userId, change);
    await acknowledgeChange(userId, change);
  }
}

async function fetchBootstrap(userId: string) {
  const cursors: Record<Resource, string | null> = { entries: null, 'savings-plans': null, 'savings-contributions': null, loans: null, 'loan-payments': null };
  const completed = new Set<Resource>();
  const records: Record<Resource, RemoteRecord[]> = { entries: [], 'savings-plans': [], 'savings-contributions': [], loans: [], 'loan-payments': [] };
  while (completed.size < 5) {
    const params = new URLSearchParams({ limit: '100' });
    const cursorParams: Record<Resource, string> = {
      entries: 'entriesCursor',
      'savings-plans': 'savingsPlansCursor',
      'savings-contributions': 'savingsContributionsCursor',
      loans: 'loansCursor',
      'loan-payments': 'loanPaymentsCursor',
    };
    for (const resource of Object.keys(cursorParams) as Resource[]) {
      if (cursors[resource]) params.set(cursorParams[resource], cursors[resource]!);
    }
    const response = await syncRequest<BootstrapResponse>(userId, `/sync/bootstrap?${params.toString()}`);
    for (const resource of Object.keys(cursorParams) as Resource[]) {
      if (completed.has(resource)) continue;
      const page = response.resources[resource];
      records[resource].push(...page.data);
      cursors[resource] = page.nextCursor;
      if (!page.nextCursor) completed.add(resource);
    }
  }
  return records;
}

function localRecords(snapshot: Snapshot): Record<Resource, DomainRecord[]> {
  return {
    entries: snapshot.entries,
    'savings-plans': snapshot.savingsPlans,
    'savings-contributions': snapshot.savingsContributions,
    loans: snapshot.loans,
    'loan-payments': snapshot.payments,
  };
}

async function enqueueSnapshot(
  userId: string,
  snapshot: Snapshot,
  isCurrent: () => boolean = () => true,
) {
  for (const [resource, items] of Object.entries(localRecords(snapshot)) as [Resource, DomainRecord[]][]) {
    if (!isCurrent()) return;
    for (const item of items) {
      if (!isCurrent()) return;
      await enqueue(userId, resource, item);
    }
  }
}

async function applyBootstrap(userId: string, records: Record<Resource, RemoteRecord[]>) {
  const pending = await readOutbox(userId);
  const snapshot = currentSnapshot();
  const localByResource = localRecords(snapshot);
  for (const resource of Object.keys(records) as Resource[]) {
    const currentById = new Map(localByResource[resource].map((record) => [record.id, record]));
    const pendingForResource = pending.filter((item) => item.resource === resource);
    const pendingIds = new Set(pendingForResource.map((item) => item.id));
    const next = new Map<string, DomainRecord>();
    for (const record of records[resource]) {
      const value = withoutServerFields(record, resource);
      if (!pendingIds.has(value.id)) next.set(value.id, value);
    }
    for (const item of pendingForResource) {
      if (item.deleted) next.delete(item.id);
      else {
        const current = currentById.get(item.id);
        if (current) next.set(item.id, current);
      }
    }
    const values = [...next.values()];
    if (resource === 'entries') snapshot.entries = values as Entry[];
    if (resource === 'savings-plans') snapshot.savingsPlans = values as SavingsPlan[];
    if (resource === 'savings-contributions') snapshot.savingsContributions = values as SavingsContribution[];
    if (resource === 'loans') snapshot.loans = values as Loan[];
    if (resource === 'loan-payments') snapshot.payments = values as LoanPayment[];
  }
  applySnapshot(snapshot);
  await persistSnapshot(snapshot);
}

async function applyDelta(userId: string) {
  let cursor = await AsyncStorage.getItem(cursorKey(userId));
  let hasMore = true;
  while (hasMore) {
    const params = new URLSearchParams({ limit: '100' });
    if (cursor) params.set('cursor', cursor);
    const response = await syncRequest<{ changes: { resource: Resource; deleted: boolean; data: RemoteRecord }[]; nextCursor: string; hasMore: boolean }>(userId, `/sync/changes?${params.toString()}`);
    const pending = await readOutbox(userId);
    const pendingKeys = new Set(pending.map((item) => `${item.resource}:${item.id}`));
    for (const change of response.changes) {
      const id = String(change.data.id ?? change.data.clientId ?? '');
      if (!pendingKeys.has(`${change.resource}:${id}`)) await applyOneRemote(change.resource, change.data, change.deleted);
    }
    await persistSnapshot(currentSnapshot());
    cursor = response.nextCursor;
    if (cursor) await AsyncStorage.setItem(cursorKey(userId), cursor);
    hasMore = response.hasMore;
  }
}

function scheduleRetry(userId: string) {
  if (retryTimer || activeUserId !== userId || accountControllers.get(userId)?.signal.aborted) return;
  const delay = Math.min(60_000, 1_000 * 2 ** Math.min(retryCount, 6));
  retryCount += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (activeUserId === userId) void runSyncCycle(userId);
  }, delay);
}

function runSyncCycle(userId: string): Promise<Error | null> {
  if (cycleInFlight) {
    if (cycleInFlightUserId === userId) return cycleInFlight;
    return cycleInFlight.then(() => runSyncCycle(userId));
  }
  if (activeUserId !== userId) return Promise.resolve(null);
  cycleInFlightUserId = userId;
  cycleInFlight = (async () => {
    try {
      await flushOutbox(userId);
      const didBootstrap = await AsyncStorage.getItem(bootstrapKey(userId));
      if (!didBootstrap) {
        const records = await fetchBootstrap(userId);
        await applyBootstrap(userId, records);
        await AsyncStorage.setItem(bootstrapKey(userId), '1');
      }
      await applyDelta(userId);
      retryCount = 0;
      return null;
    } catch (error) {
      // Preserve local edits and their outbox entries. Retry with capped backoff.
      scheduleRetry(userId);
      return error instanceof Error ? error : new Error('Could not sync data.');
    }
  })().finally(() => { cycleInFlight = null; cycleInFlightUserId = null; });
  return cycleInFlight;
}

function observeStore<S, T extends { id: string }>(resource: Resource, select: (state: S) => T[], subscribe: (listener: (state: S, previous: S) => void) => () => void) {
  return subscribe((state, previous) => {
    if (suppressStoreEvents || !activeUserId) return;
    const current = select(state);
    const previousRows = select(previous);
    const oldById = new Map(previousRows.map((item) => [item.id, item]));
    const currentById = new Map(current.map((item) => [item.id, item]));
    for (const item of current) {
      if (JSON.stringify(oldById.get(item.id)) !== JSON.stringify(item)) {
        const ownerId = activeUserId;
        if (ownerId) void enqueue(ownerId, resource, item as unknown as DomainRecord).then(() => runSyncCycle(ownerId));
      }
    }
    for (const item of previousRows) {
      if (!currentById.has(item.id)) {
        const ownerId = activeUserId;
        if (ownerId) void enqueue(ownerId, resource, item as unknown as DomainRecord, true).then(() => runSyncCycle(ownerId));
      }
    }
  });
}

export function startDataSync(userId: string): Promise<() => void> {
  if (isLocalOnlyUserId(userId)) return Promise.resolve(() => {});
  activeCleanup?.();
  activeCleanup = null;
  const myGeneration = ++generation;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  activeUserId = null;
  const startup = (async () => {
    await waitForStoreHydration();
    if (generation !== myGeneration) return () => {};
    const activation = await activateAccount(userId);
    if (generation !== myGeneration) return () => {};
    const pending = await readOutbox(userId);
    if (generation !== myGeneration) return () => {};
    useEntrySync.getState().setPendingEntryIds(
      userId,
      pending.filter((change) => change.resource === 'entries').map((change) => change.id),
    );
    activeUserId = userId;
    const controller = new AbortController();
    accountControllers.set(userId, controller);
    const unsubscribers = [
      observeStore('entries', (state) => state.entries, useEntries.subscribe),
      observeStore('savings-plans', (state) => state.plans, useSavings.subscribe),
      observeStore('savings-contributions', (state) => state.contributions, useSavings.subscribe),
      observeStore('loans', (state) => state.loans, useLoans.subscribe),
      observeStore('loan-payments', (state) => state.payments, useLoans.subscribe),
    ];
    if (activation.guestSnapshot || activation.shouldMigrate) {
      const initialSnapshot = activation.guestSnapshot ?? currentSnapshot();
      void enqueueSnapshot(userId, initialSnapshot, () => generation === myGeneration)
        .then(() => generation === myGeneration ? runSyncCycle(userId) : undefined)
        .catch(() => scheduleRetry(userId));
    } else {
      void runSyncCycle(userId);
    }
    const timer = setInterval(() => {
      if (activeUserId === userId) void runSyncCycle(userId);
    }, 60_000);
    const cleanup = () => {
      if (generation !== myGeneration) return;
      ++generation;
      activeUserId = null;
      controller.abort();
      if (cycleInFlightUserId !== userId) accountControllers.delete(userId);
      clearInterval(timer);
      for (const unsubscribe of unsubscribers) unsubscribe();
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      if (activeCleanup === cleanup) activeCleanup = null;
    };
    activeCleanup = cleanup;
    return cleanup;
  })();
  const readiness = startup.then(() => undefined, () => undefined);
  startupInFlight = { userId, promise: readiness };
  return startup.then(
    (cleanup) => {
      if (startupInFlight?.promise === readiness) startupInFlight = null;
      return cleanup;
    },
    (error: unknown) => {
      if (startupInFlight?.promise === readiness) startupInFlight = null;
      throw error;
    },
  );
}

export function stopDataSync() {
  activeCleanup?.();
}

export async function refreshDataSync(userId: string): Promise<void> {
  if (isLocalOnlyUserId(userId)) return;
  if (activeUserId !== userId && startupInFlight?.userId === userId) {
    await startupInFlight.promise;
  }
  if (activeUserId !== userId) throw new Error('Sync is not ready yet. Please try again.');
  const error = await runSyncCycle(userId);
  if (error) throw error;
}

export async function clearAccountDataCache(userId: string) {
  await AsyncStorage.multiRemove([outboxKey(userId), cacheKey(userId), cursorKey(userId), bootstrapKey(userId)]);
  useEntrySync.getState().clearUser(userId);
  if (await AsyncStorage.getItem(ownerKey) === userId) await AsyncStorage.removeItem(ownerKey);
}
