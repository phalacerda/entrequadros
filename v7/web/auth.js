import { config } from '/config.js';

const callbackPath = '/auth/callback';
const refreshAhead = 60_000;
const proofLifetime = 15 * 60_000;
const identityChanged = 'A sessão mudou em outra aba. Reabra o espaço para continuar.';
let binding = null;
let notificationSent = false;
let timer = null;
let pilotPasswordRequired = false;
const dataActions = new Set(['eq_read','eq_head','eq_write','eq_v7_commit','eq_v7_restore','eq_v7_state','eq_v7_art','eq_v7_export','eq_v7_import','eq_v7_onboard','eq_v7_reset',
  'eq_v7_paint_state','eq_v7_paint_generate','eq_v7_paint_image','eq_v7_paint_apply','eq_v7_paint_restore','eq_v7_paint_discard']);

function failure(code, message, extra = {}) {
  return Object.assign(new Error(message), { code, ...extra });
}

function secureOrigin(url) {
  return url.protocol === 'https:' || (url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
}

function settings() {
  let url;
  try { url = new URL(config?.supabaseUrl); } catch { /* checked below */ }
  if (!url || !secureOrigin(url) || url.username || url.password || url.search || url.hash ||
      url.pathname !== '/' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config?.publishableKey || '')) {
    throw failure('config', 'Configure a URL do projeto e sua chave publicável.');
  }
  if (!window.isSecureContext || !secureOrigin(new URL(location.href)) ||
      !crypto.subtle || !navigator.locks) {
    throw failure('config', 'O acesso requer HTTPS ou localhost e um navegador com Web Crypto e Web Locks.');
  }
  const key = 'entrequadros.auth.v1:' + url.origin;
  return { origin: url.origin, key, intent: key + ':intent', proof: key + ':proof' };
}

function storage(area, method, key, value) {
  try { return window[area][method](key, ...(value === undefined ? [] : [value])); }
  catch { throw failure('config', 'O navegador não permitiu o armazenamento da sessão.'); }
}

function readSession(cfg) {
  const raw = storage('localStorage', 'getItem', cfg.key);
  if (raw === null) return null;
  let row;
  try { row = JSON.parse(raw); } catch { /* invalid */ }
  if (!row?.epoch || !row.uid || !row.access || !row.refresh || !Number.isFinite(row.expiresAt)) {
    storage('localStorage', 'removeItem', cfg.key);
    notifyExpired();
    throw failure('expired', 'A sessão local precisa ser iniciada novamente.');
  }
  return row;
}

function notifyExpired() {
  clearTimeout(timer);
  if (notificationSent) return;
  notificationSent = true;
  window.dispatchEvent(new Event('eq-session-expired'));
}

function remember(cfg, row) {
  storage('localStorage', 'setItem', cfg.key, JSON.stringify(row));
}

function erase(cfg) {
  storage('localStorage', 'removeItem', cfg.key);
  clearTimeout(timer);
}

function withLock(cfg, operation) {
  return navigator.locks.request(cfg.key, { mode: 'exclusive' }, operation);
}

function randomPart() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return base64url(bytes);
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function request(cfg, path, { token, body, method = 'GET' } = {}) {
  const headers = { apikey: config.publishableKey, Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return requestJSON(cfg.origin + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'omit', referrerPolicy: 'no-referrer'
  });
}

function requestData(action, args, accessToken) {
  return requestJSON('/api/caderno', {
    method: 'POST', mode: 'same-origin', credentials: 'same-origin',
    // Send the browser's actual Origin on POST even when the document uses no-referrer.
    referrerPolicy: 'strict-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-EQ-Session': accessToken },
    body: JSON.stringify({ action, args })
  }, true, action === 'eq_v7_paint_generate' ? 35_000 : 15_000);
}

const passwordMessage = 'Reabra esta página e confirme a senha do piloto no navegador.';

// A geração espera até 25 s no servidor; o limite maior evita tratar uma resposta lenta como perdida.
async function requestJSON(url, options, dataRequest = false, limit = 15_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), limit);
  try {
    const response = await fetch(url, {
      ...options, cache: 'no-store', redirect: 'error', signal: controller.signal
    });
    if (dataRequest && response.status === 401 &&
        /^Basic(?:\s|$)/i.test(response.headers.get('WWW-Authenticate') || '')) {
      throw failure('pilot_password', passwordMessage, { status: 401 });
    }
    const raw = await response.text();
    let data = null;
    if (raw) {
      try { data = JSON.parse(raw); } catch {
        if (response.ok) throw failure('network', 'O serviço enviou uma resposta inesperada.');
      }
    }
    if (!response.ok) {
      const status = response.status;
      const reason = String(data?.error_code || data?.code || data?.error || '');
      if (status === 409 || reason === '40001' || reason === '23505') {
        throw failure('conflict', 'Os dados mudaram. Confira a versão atual.', { status });
      }
      if (status === 401 || ['invalid_grant', 'bad_jwt', 'session_not_found', 'refresh_token_not_found',
        'refresh_token_already_used', 'flow_state_expired', 'flow_state_not_found'].includes(reason)) {
        throw failure('expired', 'A sessão ou o código de entrada expirou.', { status });
      }
      if (status === 403 || reason === '42501') {
        throw failure('forbidden', 'Esta conta não tem permissão para esta operação.', { status });
      }
      if (status === 429 || status >= 500 || status === 408) {
        throw failure('network', 'O serviço está indisponível. Tente novamente.', { status });
      }
      throw failure('invalid', 'O serviço recusou a solicitação.', { status });
    }
    if (dataRequest && (!data || typeof data !== 'object' || Array.isArray(data))) {
      throw failure('network', 'Não foi possível confirmar a resposta do caderno.');
    }
    return data;
  } catch (error) {
    if (error instanceof Error && typeof error.code === 'string' && !(error instanceof DOMException)) throw error;
    throw failure('network', 'Não foi possível confirmar a resposta do serviço.');
  } finally { clearTimeout(timeout); }
}

function tokens(payload) {
  if (typeof payload?.access_token !== 'string' || !payload.access_token ||
      typeof payload.refresh_token !== 'string' || !payload.refresh_token) {
    throw failure('expired', 'A autenticação precisa ser iniciada novamente.');
  }
  const expiresAt = payload.expires_at != null ?
    Number(payload.expires_at) * 1000 : Date.now() + Number(payload.expires_in) * 1000;
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    throw failure('expired', 'O servidor devolveu uma sessão expirada.');
  }
  return { access: payload.access_token, refresh: payload.refresh_token, expiresAt };
}

async function verifiedUser(cfg, access) {
  const source = await request(cfg, '/auth/v1/user', { token: access });
  if (typeof source?.id !== 'string' || !source.id || source.is_anonymous === true) {
    throw failure('forbidden', 'A identidade da conta não pôde ser confirmada.');
  }
  const metadata = {};
  for (const key of ['full_name', 'name']) {
    if (typeof source.user_metadata?.[key] === 'string') metadata[key] = source.user_metadata[key];
  }
  return { id: source.id, email: typeof source.email === 'string' ? source.email : null, user_metadata: metadata };
}

function checkBinding(row, expectedUserId) {
  if ((binding && (binding.epoch !== row.epoch || binding.uid !== row.uid)) ||
      (expectedUserId != null && expectedUserId !== row.uid)) {
    notifyExpired();
    throw failure('conflict', identityChanged);
  }
}

function schedule(cfg, row) {
  clearTimeout(timer);
  // Renewal is opportunistic. Wake shortly before expiry even if the tab is idle.
  const delay = Math.min(2_147_000_000, Math.max(1000, row.expiresAt - Date.now() - refreshAhead));
  timer = setTimeout(async () => {
    try { await session(); } catch (e) {
      if (e.code === 'network') {
        if (row.expiresAt <= Date.now()) notifyExpired();
        else timer = setTimeout(() => schedule(cfg, row), Math.min(10_000, row.expiresAt - Date.now()));
      }
    }
  }, delay);
}

// Called under the project-wide browser lock. Never derive a user ID from a decoded JWT.
async function resolve(cfg, expectedUserId) {
  let row = readSession(cfg);
  if (!row) return null;
  checkBinding(row, expectedUserId);
  try {
    if (row.expiresAt <= Date.now() + refreshAhead) {
      const payload = await request(cfg, '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: row.refresh }
      });
      row = { ...row, ...tokens(payload) };
      // Retain the rotated token even if the following user verification is interrupted.
      remember(cfg, row);
    }
    const user = await verifiedUser(cfg, row.access);
    if (user.id !== row.uid) throw failure('expired', 'A identidade da sessão mudou. Entre novamente.');
    binding = { uid: user.id, epoch: row.epoch };
    notificationSent = false;
    schedule(cfg, row);
    return { row, user };
  } catch (error) {
    if (error.code === 'expired' || error.code === 'forbidden') {
      erase(cfg);
      notifyExpired();
    } else if (error.code === 'network' && row.expiresAt <= Date.now()) notifyExpired();
    throw error;
  }
}

async function session() {
  const cfg = settings();
  const state = await withLock(cfg, () => resolve(cfg));
  return state ? { user: state.user, expiresAt: state.row.expiresAt } : null;
}

async function signIn() {
  const cfg = settings();
  const verifier = randomPart();
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const intent = randomPart();
  await withLock(cfg, () => {
    storage('sessionStorage', 'setItem', cfg.proof, JSON.stringify({ verifier, intent, created: Date.now() }));
    storage('localStorage', 'setItem', cfg.intent, intent);
  });
  const url = new URL('/auth/v1/authorize', cfg.origin);
  url.searchParams.set('provider', 'google');
  url.searchParams.set('redirect_to', location.origin + callbackPath);
  // GoTrue's Google provider already supplies email and profile.
  url.searchParams.set('scopes', 'openid');
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 's256');
  location.assign(url.href);
}

async function callback() {
  if (location.pathname !== callbackPath) throw failure('invalid', 'Caminho de retorno inválido.');
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  history.replaceState(null, '', callbackPath);
  const cfg = settings();
  return withLock(cfg, async () => {
    const raw = storage('sessionStorage', 'getItem', cfg.proof);
    storage('sessionStorage', 'removeItem', cfg.proof);
    let pending;
    try { pending = JSON.parse(raw); } catch { /* invalid */ }
    if (!pending || pending.intent !== storage('localStorage', 'getItem', cfg.intent) ||
        !/^[A-Za-z0-9_-]{43}$/.test(pending.verifier) ||
        !Number.isFinite(pending.created) || Date.now() < pending.created ||
        Date.now() - pending.created > proofLifetime) {
      throw failure('expired', 'Retome a entrada na mesma aba em que ela foi iniciada.');
    }
    storage('localStorage', 'removeItem', cfg.intent);
    const reason = url.searchParams.get('error') || fragment.get('error');
    const detail = url.searchParams.get('error_code') || fragment.get('error_code');
    if (reason || detail) {
      if (['signup_disabled', 'access_denied', 'provider_disabled'].includes(detail)) {
        throw failure('forbidden', 'O provedor não autorizou esta entrada.');
      }
      if (reason === 'access_denied' && !detail) {
        throw failure('cancelled', 'A entrada foi cancelada ou não recebeu consentimento.');
      }
      if (['server_error','temporarily_unavailable'].includes(reason)) {
        throw failure('network', 'A entrada foi interrompida pelo provedor.');
      }
      throw failure('forbidden', 'O provedor não autorizou esta entrada.');
    }
    const codes = url.searchParams.getAll('code');
    if (codes.length !== 1 || !codes[0]) throw failure('expired', 'O retorno não contém um código válido.');
    const payload = await request(cfg, '/auth/v1/token?grant_type=pkce', {
      method: 'POST', body: { auth_code: codes[0], code_verifier: pending.verifier }
    });
    const pair = tokens(payload);
    const user = await verifiedUser(cfg, pair.access);
    const row = { ...pair, uid: user.id, epoch: randomPart() };
    remember(cfg, row);
    binding = { uid: user.id, epoch: row.epoch };
    notificationSent = false;
    schedule(cfg, row);
    return { user, expiresAt: row.expiresAt };
  });
}

// Local, non-authorizing generation guard. The editor obtains the civil day from its admitted RPC.
export function bindSelectionSession(owner) {
  const cfg = settings();
  function currentEpoch() {
    const row = readSession(cfg);
    if (!row || row.uid !== owner || binding?.uid !== owner || binding.epoch !== row.epoch ||
        notificationSent || pilotPasswordRequired || row.expiresAt <= Date.now()) {
      throw failure('selection_expired', 'A sessão das escolhas terminou.');
    }
    return row.epoch;
  }
  const epoch = currentEpoch();
  return { epoch, run: work => withLock(cfg, () => {
    if (currentEpoch() !== epoch) throw failure('selection_expired', 'A sessão das escolhas mudou.');
    return work();
  }) };
}

async function clearChoicesAfterSignOut(row) {
  let timer;
  try {
    return await Promise.race([
      import('/escolhas-hoje.js').then(m => m.clearTodayChoices(row.uid, row.epoch)).then(() => 'done', () => 'unconfirmed'),
      new Promise(resolve => { timer = setTimeout(() => resolve('unconfirmed'), 1500); })
    ]);
  } finally { clearTimeout(timer); }
}

async function signOut({ expectedUserId } = {}) {
  const cfg = settings();
  const row = await withLock(cfg, () => {
    const current = readSession(cfg);
    if (current) checkBinding(current, expectedUserId);
    erase(cfg);
    storage('localStorage', 'removeItem', cfg.intent);
    storage('sessionStorage', 'removeItem', cfg.proof);
    binding = null;
    return current;
  });
  if (!row) return { selectionCleanup: 'unconfirmed' };
  const cleanup = clearChoicesAfterSignOut(row);
  try {
    let token = row.access;
    if (row.expiresAt <= Date.now()) {
      const fresh = await request(cfg, '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: row.refresh }
      });
      token = tokens(fresh).access;
    }
    await request(cfg, '/auth/v1/logout?scope=local', { method: 'POST', token });
  } catch (error) {
    throw failure(error.code, 'Você saiu deste navegador. A revogação da sessão no servidor não foi confirmada.',
      { localSignedOut: true, selectionCleanup: await cleanup });
  }
  return { selectionCleanup: await cleanup };
}

async function rpc(name, args = {}, { expectedUserId } = {}) {
  if (!dataActions.has(name) || !args || typeof args !== 'object' || Array.isArray(args)) {
    throw failure('invalid', 'Operação inválida.');
  }
  if (pilotPasswordRequired) throw failure('pilot_password', passwordMessage);
  const cfg = settings();
  const state = await withLock(cfg, () => resolve(cfg, expectedUserId));
  if (!state) throw failure('expired', 'Entre para continuar.');
  // Do not hold the auth lock during a database operation; another tab can sign out immediately.
  let result, error;
  try {
    result = await requestData(name, args, state.row.access);
  } catch (e) { error = e; }
  await withLock(cfg, () => {
    const now = readSession(cfg);
    if (!now || now.epoch !== state.row.epoch || now.uid !== state.user.id) {
      throw failure('conflict', identityChanged);
    }
    if (error?.code === 'expired' && now.access === state.row.access) {
      erase(cfg);
      notifyExpired();
    }
  });
  if (error?.code === 'pilot_password' && !pilotPasswordRequired) {
    // A rejected native password must not trigger refreshes, polls or automatic login retries.
    pilotPasswordRequired = true;
    if (window.parent !== window) parent.postMessage({ type: 'eq-pilot-password' }, location.origin);
  }
  if (error) throw error;
  return result;
}

window.addEventListener('storage', event => {
  if (!binding) return;
  let cfg;
  try { cfg = settings(); } catch { return; }
  if (event.key !== cfg.key && event.key !== null) return;
  try {
    const current = readSession(cfg);
    if (!current || current.epoch !== binding.epoch || current.uid !== binding.uid) notifyExpired();
  } catch { notifyExpired(); }
});

export const auth = Object.freeze({ session, signIn, callback, signOut, rpc });
