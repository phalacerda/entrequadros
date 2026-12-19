// As operações recebem o dia de eq_v7_state({clock:true}) e IDs já resolvidos no caderno atual.
import { bindSelectionSession } from '/auth.js';

const dbName = 'entrequadros.escolhas-hoje.v1';
const storeName = 'contas';
const signalName = 'eq-escolhas-hoje-mudaram';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const taskId = /^[A-Za-z0-9_-]{1,128}$/;
const reservedIds = new Set(['__proto__', 'constructor', 'prototype']);
const maxTasks = 5000; // Teto de itens do próprio snapshot da 001.

function issue(code) {
  const messages = {
    selection_expired: 'A conta ou o dia mudou. Atualize Hoje para continuar.',
    selection_invalid: 'Não foi possível reconhecer a escolha ou a data.',
    selection_unavailable: 'Não foi possível acessar as escolhas neste navegador.'
  };
  return Object.assign(new Error(messages[code]), { code });
}

function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return false;
  const utc = new Date(day + 'T00:00:00Z');
  return Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === day;
}

function validTask(id) {
  return typeof id === 'string' && taskId.test(id) && !reservedIds.has(id);
}

async function scopeFor(owner, epoch) {
  const input = new TextEncoder().encode(JSON.stringify(['entrequadros/hoje/v1', owner, epoch]));
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    let done = false;
    const fail = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(issue('selection_unavailable'));
    };
    const timer = setTimeout(fail, 2500);
    try {
      const opening = indexedDB.open(dbName, 1);
      opening.onerror = opening.onblocked = fail;
      opening.onupgradeneeded = () => {
        if (done) { opening.transaction.abort(); return; }
        const rows = opening.result.createObjectStore(storeName, { keyPath: 'owner' });
        rows.createIndex('day', 'day');
      };
      opening.onsuccess = () => {
        const db = opening.result;
        if (done) { db.close(); return; }
        clearTimeout(timer);
        done = true;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    } catch { fail(); }
  });
}

function mutate(db, owner, operation, passiveReadOpen) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const rows = tx.objectStore(storeName);
    let result, error, getStarted = false, abandoned = false;
    const timer = setTimeout(() => {
      try { tx.abort(); } catch { return; } // The terminal event still owns an uncertain outcome.
      // Before GET's callback, this transaction has issued no put, delete or pruning cursor.
      // Only an open passive read can end without a terminal event. Fence its late callbacks.
      if (!getStarted && passiveReadOpen?.()) {
        abandoned = true;
        reject(issue('selection_unavailable'));
      }
    }, 2500);
    tx.oncomplete = () => { clearTimeout(timer); if (!abandoned) resolve(result); };
    tx.onabort = () => { clearTimeout(timer); if (!abandoned) reject(error || issue('selection_unavailable')); };
    const get = rows.get(owner);
    if (passiveReadOpen) get.onerror = () => { getStarted = true; }; // Keep the native default abort.
    get.onsuccess = event => {
      if (abandoned) return;
      getStarted = true;
      try { result = operation(rows, event.target.result); }
      catch (e) {
        error = e?.code?.startsWith?.('selection_') ? e : issue('selection_unavailable');
        tx.abort();
      }
    };
  });
}

function notifyTabs(channel) {
  window.dispatchEvent(new Event(signalName));
  try { if (channel) { channel.postMessage(1); return; } } catch { /* Try storage events. */ }
  try {
    localStorage.setItem(signalName, crypto.randomUUID());
    localStorage.removeItem(signalName);
  } catch { /* The next foreground/read refreshes from IndexedDB. */ }
}

function pruneOldRows(rows, day) {
  const cursor = rows.index('day').openKeyCursor(IDBKeyRange.upperBound(day, true));
  cursor.onsuccess = () => {
    const key = cursor.result;
    if (key) { rows.delete(key.primaryKey); key.continue(); }
  };
}

export function createTodayStore({ owner }) {
  if (typeof owner !== 'string' || !uuid.test(owner)) throw issue('selection_invalid');
  let session;
  try { session = bindSelectionSession(owner); }
  catch (e) { throw issue(['expired', 'selection_expired'].includes(e?.code) ? 'selection_expired' : 'selection_unavailable'); }
  let closed = false, channel;
  const listeners = new Set();
  try { channel = new BroadcastChannel(signalName); } catch { /* storage + foreground fallback */ }
  const invalidate = () => {
    if (!closed) for (const listener of listeners) listener();
  };
  const onStorage = e => { if (e.key === signalName && e.newValue !== null) invalidate(); };
  const onVisible = () => { if (document.visibilityState === 'visible') invalidate(); };
  if (channel) channel.onmessage = invalidate;
  window.addEventListener(signalName, invalidate);
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', invalidate);
  window.addEventListener('focus', invalidate);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('eq-session-expired', close);
  let scopePromise;

  async function change(day, id, wanted) {
    if (closed) throw issue('selection_expired');
    if (!validDay(day) || (wanted !== undefined && (!validTask(id) || typeof wanted !== 'boolean'))) throw issue('selection_invalid');
    let db;
    try {
      scopePromise ||= scopeFor(owner, session.epoch);
      const scope = await scopePromise;
      db = await openDatabase();
      const outcome = await session.run(() => mutate(db, owner, (rows, old) => {
        if (closed) throw issue('selection_expired');
        if (old && old.scope === scope && old.day > day) throw issue('selection_expired');
        const same = old?.scope === scope && old.day === day;
        const ids = same ? old.ids : [];
        if (!Array.isArray(ids) || ids.length > maxTasks || !ids.every(validTask) || new Set(ids).size !== ids.length)
          throw issue('selection_unavailable');
        const chosen = new Set(ids);
        if (wanted === true) chosen.add(id);
        if (wanted === false) chosen.delete(id);
        if (chosen.size > maxTasks) throw issue('selection_unavailable');
        const changed = ids.length !== chosen.size;
        const next = [...chosen];
        if (!same || changed) rows.put({ owner, scope, day, ids: next });
        if (!same) pruneOldRows(rows, day);
        return { ids: next, notify: changed || (!!old && !same) };
      }, wanted === undefined ? () => !closed : undefined));
      if (closed) throw issue('selection_expired');
      if (outcome.notify) notifyTabs(channel);
      return outcome.ids;
    } catch (e) {
      if (['selection_expired', 'selection_invalid', 'selection_unavailable'].includes(e?.code)) throw e;
      throw issue('selection_unavailable');
    } finally { db?.close(); }
  }

  function close() {
    if (closed) return;
    closed = true;
    listeners.clear();
    channel?.close();
    window.removeEventListener(signalName, invalidate);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', invalidate);
    window.removeEventListener('focus', invalidate);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('eq-session-expired', close);
  }

  return {
    read: day => change(day),
    set: (day, id, wanted) => typeof wanted === 'boolean' ? change(day, id, wanted) : Promise.reject(issue('selection_invalid')),
    subscribe(listener) {
      if (!closed) listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close
  };
}

// Called only after the local credentials have been removed. A delayed cleanup cannot
// remove a new session's choices because the generation is checked *inside* the transaction.
export async function clearTodayChoices(owner, epoch) {
  const scope = await scopeFor(owner, epoch);
  const db = await openDatabase();
  try {
    await mutate(db, owner, (rows, record) => {
      if (record?.scope === scope) rows.delete(owner);
    });
  } finally { db.close(); }
}
