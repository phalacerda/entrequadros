const BUNDLE = __EQ_BUNDLE__;

const encode = new TextEncoder();
const csp = "default-src 'none'; base-uri 'none'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://fixture-supabase.example.invalid; frame-src 'self'; frame-ancestors 'self'; form-action 'self'";
const protectedHeaders = {
  'Cache-Control': 'no-store',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
  'Vary': 'Authorization',
  'Content-Security-Policy': csp,
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'X-Robots-Tag': 'noindex, nofollow, noarchive'
};
const entryRoutes = new Set(['/', '/entrar', '/auth/callback', '/quadros', '/foco', '/conta', '/quadrinho', '/diario', '/galeria']);

function reply(request, status, body, type = 'text/plain; charset=utf-8', extra = {}) {
  return new Response(request.method === 'HEAD' ? null : body, {
    status,
    headers: { ...protectedHeaders, 'Content-Type': type, ...extra }
  });
}

const pilotHost = 'entrequadros-fixture.example.invalid';
const project = 'entreqfixture00000000';
const upstream = 'https://' + project + '.supabase.co';
const snapshotLimit = 8 * 1024 * 1024;
const backupLimit = 8 * 1024 * 1024;
// Leva em conta o lote de até 32 comandos com identificadores de 128 caracteres.
const bodyLimit = Math.max(snapshotLimit,backupLimit) + 32 * 512;
const publicKey = /^sb_publishable_[A-Za-z0-9_-]{12,256}$/;
const secretKey = /^[A-Za-z0-9_-]{43}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions = new Set(['eq_head', 'eq_read', 'eq_write', 'eq_v7_state', 'eq_v7_art',
  'eq_v7_commit', 'eq_v7_restore', 'eq_v7_export', 'eq_v7_import']);
const palettes = new Set(['musgo','argila','ardosia']);
const mutations = new Set(['eq_v7_art','eq_v7_commit','eq_v7_restore','eq_v7_import']);
const nilUuid = '00000000-0000-0000-0000-000000000000';

function configured(env) {
  const secret = env?.PILOT_SECRET, admission = env?.EQ_ADMISSION_KEY, key = env?.SUPABASE_PUBLISHABLE_KEY;
  return env?.PILOT_HOST === pilotHost &&
    typeof secret === 'string' && secret.length === 43 && secretKey.test(secret) &&
    typeof admission === 'string' && admission.length === 43 && secretKey.test(admission) && admission !== secret &&
    typeof key === 'string' && publicKey.test(key) && !/[\r\n]/.test(key) &&
    key !== 'sb_publishable_' + secret && key !== 'sb_publishable_' + admission;
}

const jsonType = 'application/json; charset=utf-8';
function apiError(request, status, code, extra = {}) {
  return reply(request, status, JSON.stringify(code === '40001' ? {code, error:'conflict'} : {code}), jsonType, extra);
}
class ApiError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
function httpError(status, code) { return new ApiError(status, code); }
function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function keys(value, required) {
  return object(value) && Object.keys(value).length === required.length && required.every(k => Object.hasOwn(value, k));
}
function snapshotShape(value) {
  return keys(value, ['format','version','boards','items','routines','routineChecks']) &&
    value.format === 'entrequadros' && value.version === 4 &&
    ['boards','items','routines','routineChecks'].every(name => Array.isArray(value[name]));
}

// O limite usa os bytes efetivamente lidos, inclusive para corpos sem Content-Length.
async function boundedJson(source, limit, invalid, large) {
  const declared = source.headers.get('Content-Length');
  if (declared !== null && (!/^[0-9]+$/.test(declared) || Number(declared) > limit)) throw large;
  if (!source.body) throw invalid;
  const reader = source.body.getReader();
  const decode = new TextDecoder('utf-8', {fatal:true});
  let size = 0, text = '';
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        throw large;
      }
      text += decode.decode(value, {stream:true});
    }
    return JSON.parse(text + decode.decode());
  } catch (err) {
    if (err === large) throw large;
    throw invalid;
  } finally { reader.releaseLock(); }
}
function revision(n) { return Number.isSafeInteger(n) && n >= 0; }
function expected(n) { return revision(n) && n < Number.MAX_SAFE_INTEGER; }
function textFits(s,max) { return typeof s==='string' && s.length<=max*2 && [...s].length<=max; }
function title(s) { return textFits(s,120) && s.trim() !== ''; }
function bookId(s) {
  return typeof s === 'string' && s.length > 0 && s.length <= 128 && !/[^A-Za-z0-9_-]/.test(s)
    && !['__proto__','constructor','prototype'].includes(s);
}
function day(s) {
  if (typeof s !== 'string' || s.length !== 10 || !/^\d{4}-\d\d-\d\d$/.test(s) || s.startsWith('0000')) return false;
  const date = new Date(s+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === s;
}
function instant(s) {
  return typeof s === 'string' && s.length <= 32 && day(s.slice(0,10)) &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(s) && Number.isFinite(Date.parse(s));
}
function command(c) {
  if (!object(c) || !bookId(c.id)) return false;
  if (c.kind === 'subtask') return keys(c,['kind','id','sub_id']) && bookId(c.sub_id);
  if (c.kind === 'routine') return keys(c,['kind','id','cycle']) && day(c.cycle);
  return (c.kind === 'task' || c.kind === 'goal') && keys(c,['kind','id']);
}
function hash64(s) { return typeof s === 'string' && s.length === 64 && !/[^0-9a-f]/.test(s); }
function backupEnvelope(v) {
  return keys(v,['format','version','payload','signature']) && v.format === 'entrequadros-pinturas' && v.version === 1 &&
    hash64(v.signature) && keys(v.payload,['owner','art_version','paintings','events','marks','receipts']) &&
    okUuid(v.payload.owner) && revision(v.payload.art_version) &&
    ['paintings','events','marks','receipts'].every(k=>Array.isArray(v.payload[k]));
}
function validArgs(action, a) {
  switch (action) {
    case 'eq_read': case 'eq_head': case 'eq_v7_export': return keys(a,[]);
    case 'eq_write': return keys(a,['expected_version','new_snapshot']) && expected(a.expected_version) && snapshotShape(a.new_snapshot);
    case 'eq_v7_state':
      return keys(a,[]) || (keys(a,['before']) && okUuid(a.before)) || (keys(a,['clock']) && a.clock === true) || (keys(a,['index']) && a.index === true);
    case 'eq_v7_art':
      return keys(a,['operation_id','expected_art_version','kind','title','palette']) &&
        okUuid(a.operation_id) && expected(a.expected_art_version) && ['start','rename'].includes(a.kind) &&
        title(a.title) && palettes.has(a.palette);
    case 'eq_v7_commit': case 'eq_v7_restore': {
      const isCommit = action === 'eq_v7_commit';
      const fields = ['operation_id','expected_version','new_snapshot'];
      if (isCommit) fields.push('commands');
      return keys(a,fields) && okUuid(a.operation_id) && expected(a.expected_version) && snapshotShape(a.new_snapshot) &&
        (!isCommit || (Array.isArray(a.commands) && a.commands.length > 0 && a.commands.length <= 32 && a.commands.every(command)));
    }
    case 'eq_v7_import':
      return keys(a,['operation_id','expected_art_version','backup']) && okUuid(a.operation_id) &&
        expected(a.expected_art_version) && backupEnvelope(a.backup);
    default: return false;
  }
}
function jsonSize(value) { return encode.encode(JSON.stringify(value)).length; }
function checkBody(body) {
  if (!keys(body, ['action','args']) || !actions.has(body.action) || !validArgs(body.action,body.args)) throw httpError(400,'invalid');
  const {action,args}=body;
  let serialized;
  try { serialized=JSON.stringify(args); } catch { throw httpError(400,'invalid'); }
  if (Object.hasOwn(args,'new_snapshot') && jsonSize(args.new_snapshot)>snapshotLimit) throw httpError(413,'size');
  if (action === 'eq_v7_import') {
    if (jsonSize(args.backup)>backupLimit) throw httpError(413,'size');
    if (!publicBackupData(args.backup.payload)) throw httpError(400,'invalid');
  }
  return {action,args,serialized};
}
function okUuid(value) { return typeof value === 'string' && value.length === 36 && uuid.test(value) && value !== nilUuid; }
function sessionFor(token, user, now) {
  // /user autenticou este mesmo token. As claims somente vinculam a prova a essa identidade e sessão.
  let claims;
  try {
    const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const raw = bytes(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '='));
    claims = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  } catch { throw httpError(401, 'expired'); }
  if (!object(user) || !okUuid(user.id) || !object(claims) || !okUuid(claims.sub) ||
      user.id.toLowerCase() !== claims.sub.toLowerCase() || !okUuid(claims.session_id) ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= now || claims.iss !== upstream + '/auth/v1')
    throw httpError(401, 'expired');
  const audience = claims.aud;
  if (user.is_anonymous === true || claims.is_anonymous === true || claims.role !== 'authenticated' ||
      !(audience === 'authenticated' || (Array.isArray(audience) && audience.includes('authenticated'))))
    throw httpError(403, 'denied');
  return {uid:user.id.toLowerCase(), session:claims.session_id.toLowerCase()};
}
const hex = buffer => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2,'0')).join('');
async function signedArgs(secret, identity, action, args, expiry) {
  const digest = hex(await crypto.subtle.digest('SHA-256', encode.encode(args)));
  const domain = action.startsWith('eq_v7_') ? 'eq-pilot-v3' : 'eq-pilot-v2';
  const message = [domain, project, identity.uid, identity.session, action, String(expiry), digest].join('\n');
  const key = await crypto.subtle.importKey('raw', encode.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  const signature = hex(await crypto.subtle.sign('HMAC', key, encode.encode(message)));
  return {p_uid:identity.uid, p_session:identity.session, p_action:action, p_args:args, p_exp:expiry, p_sig:signature};
}
async function upstreamError(response) {
  let detail;
  try { detail = await boundedJson(response, 32768, null, null); } catch { /* Use o status público do serviço. */ }
  const status = response.status, code = detail?.code || detail?.error_code;
  if (status === 401 || ['bad_jwt','session_not_found','PGRST301'].includes(code)) return httpError(401,'expired');
  if (status === 403 || code === '42501') return httpError(403,'denied');
  if (status === 409 || code === '40001' || code === '23505') return httpError(409,'40001');
  if (status === 413 || code === '54000') return httpError(413,'size');
  if (code === '55000') return httpError(503,'network');
  if (status === 400 || status === 422 || code === '22023') return httpError(400,'invalid');
  if (status === 429) return httpError(429,'network');
  return httpError(503,'network');
}
async function service(path, env, token, body, limit, oversizedStatus=502) {
  const headers = {apikey:env.SUPABASE_PUBLISHABLE_KEY, Authorization:'Bearer ' + token, Accept:'application/json'};
  headers['Cache-Control'] = 'no-store, no-cache';
  headers.Pragma = 'no-cache';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(upstream + path, {method:body === undefined ? 'GET':'POST', headers, body,
      credentials:'omit', redirect:'manual', cf:{cacheTtlByStatus:{'100-599':-1}}, signal:controller.signal});
    if (response.status >= 300 && response.status < 400) throw httpError(503,'network');
    if (!response.ok) throw await upstreamError(response);
    const invalid = httpError(502,'network');
    return await boundedJson(response,limit,invalid,oversizedStatus===413?httpError(413,'size'):invalid);
  } finally { clearTimeout(timer); }
}
const nullable = validator => v => v === null || validator(v);
const eventFields = {id:okUuid, painting_id:okUuid, day, at:instant, kind:s=>['task','routine','goal'].includes(s),
  source_id:bookId, sub_id:nullable(bookId), cycle:nullable(day), board_id:nullable(bookId)};
const paintingFields = {id:okUuid, title, palette:s=>palettes.has(s), points:n=>revision(n) && n<=16,
  started_at:instant, completed_at:nullable(instant)};
function validFields(v, fields) {
  return object(v) && Object.entries(fields).every(([k,check])=>Object.hasOwn(v,k) && check(v[k]));
}
function selectFields(v,fields) {
  if (!validFields(v,fields)) throw httpError(502,'network');
  return Object.fromEntries(Object.keys(fields).map(k=>[k,v[k]]));
}
// O índice do ateliê atravessa a barreira somente com os metadados previstos.
// Um retorno inesperado do banco é recusado antes de alcançar o navegador.
const exactFields = spec => v => keys(v,Object.keys(spec)) && validFields(v,spec);
const listOf = (max,check) => list => Array.isArray(list) && list.length<=max && list.every(check);
const indexTitle = s => textFits(s,2048);
const indexDate = s => s==='' || day(s);
const isBoolean = value => typeof value==='boolean';
const indexItem = {id:bookId,boardId:bookId,title:indexTitle};
const indexTask = exactFields({...indexItem,type:t=>t==='task',date:indexDate,done:isBoolean,
  subtasks:listOf(200,exactFields({id:bookId,title:indexTitle,done:isBoolean}))});
const indexGoal = exactFields({...indexItem,type:t=>t==='goal',current:revision,target:n=>revision(n)&&n>0});
const navigationSnapshot = exactFields({
  boards:listOf(128,exactFields({id:bookId,name:s=>textFits(s,256)})),
  items:listOf(5000,v=>v?.type==='task'?indexTask(v):indexGoal(v)),
  routines:listOf(1000,exactFields({id:bookId,boardId:bookId,title:indexTitle,frequency:s=>['daily','weekly','monthly'].includes(s),
    createdDay:day,changes:listOf(512,exactFields({day,state:s=>['active','paused','archived'].includes(s)}))})),
  routineChecks:listOf(20000,exactFields({routineId:bookId,cycle:day}))
});
function artState(args,v) {
  if (args.index) {
    if (!keys(v,['version','snapshot']) || !revision(v.version) ||
        (v.version===0 ? v.snapshot!==null : !navigationSnapshot(v.snapshot))) throw httpError(502,'network');
    return v;
  }
  const state=selectFields(v,{art_version:revision,today:day});
  if (args.clock) return state;
  if (!Array.isArray(v.paintings) || !Array.isArray(v.events) || v.events.length>32) throw httpError(502,'network');
  return {...state,...selectFields(v,{today_count:n=>revision(n)&&n<=2,next_before:nullable(okUuid)}),
    paintings:v.paintings.map(row=>selectFields(row,paintingFields)),events:v.events.map(row=>selectFields(row,
      row && Object.hasOwn(row,'origin_board_id')?{...eventFields,origin_board_id:nullable(bookId)}:eventFields))};
}
function v7Result(action,args,value,identity) {
  const invalid = httpError(502,'network');
  if (action === 'eq_v7_state') return artState(args,value);
  if (action === 'eq_v7_export') {
    if (!backupEnvelope(value) || value.payload.owner !== identity.uid || !publicBackupData(value.payload)) throw invalid;
    if (jsonSize(value)>backupLimit) throw httpError(413,'size');
    // Não projetar nem alterar o documento assinado: todos os campos permitidos foram verificados.
    return value;
  }
  const art=selectFields(value,{art_version:revision});
  if (action === 'eq_v7_import') return art;
  if (action === 'eq_v7_art') return {...art,...selectFields(value,{painting_id:okUuid})};
  if (value.version!==args.expected_version+1 || value.operation_id!==args.operation_id ||
      !Array.isArray(value.credited) || value.credited.length>(action === 'eq_v7_restore'?0:2)) throw invalid;
  return {...art,version:value.version,operation_id:value.operation_id,credited:value.credited.map(row=>selectFields(row,eventFields))};
}
function publicBackupData(payload) {
  const exact=(v,spec)=>keys(v,Object.keys(spec))&&validFields(v,spec);
  if (!payload.paintings.every(v=>exact(v,paintingFields)) || !payload.events.every(v=>exact(v,eventFields))) return false;
  for (const v of payload.marks) {
    if (!keys(v,['kind','src','sub','high','unit','retired']) || !['task','subtask','goal','routine','check'].includes(v.kind) ||
        !bookId(v.src) || typeof v.sub!=='string' || (v.sub!=='' && !bookId(v.sub)) ||
        !revision(v.high) || !textFits(v.unit,512) || typeof v.retired!=='boolean') return false;
  }
  return payload.receipts.every(v=>{
    if (!keys(v,['id','action','hash','result']) || !okUuid(v.id) || !mutations.has(v.action) || !hash64(v.hash)) return false;
    const r=v.result;
    if (v.action==='eq_v7_art') return exact(r,{art_version:revision,painting_id:okUuid});
    if (v.action==='eq_v7_import') return exact(r,{art_version:revision});
    return keys(r,['version','art_version','operation_id','credited']) && revision(r.version) && revision(r.art_version) &&
      r.operation_id===v.id && Array.isArray(r.credited) && r.credited.length<=(v.action==='eq_v7_restore'?0:2) &&
      r.credited.every(e=>exact(e,eventFields));
  });
}
function publicResult(action, args, value, identity) {
  if (action.startsWith('eq_v7_')) return v7Result(action,args,value,identity);
  const invalid = httpError(502, 'network');
  if (!object(value) || !Number.isSafeInteger(value.version) || value.version < 0) throw invalid;
  if (action === 'eq_write' && value.version !== args.expected_version + 1) throw invalid;
  if (action !== 'eq_read') return {version:value.version};
  if (value.version === 0 ? value.snapshot !== null : !snapshotShape(value.snapshot)) throw invalid;
  return {version:value.version, snapshot:value.snapshot};
}
async function serveApi(request, env, url) {
  if (BUNDLE.kind !== 'pilot' || url.pathname !== '/api/caderno') return apiError(request,404,'not_found');
  if (request.method !== 'POST') return apiError(request,405,'method',{Allow:'POST'});
  if (url.search || url.username || url.password || url.hash) return apiError(request,400,'invalid');
  if (request.headers.get('Origin') !== 'https://' + pilotHost) return apiError(request,403,'denied');
  const type = request.headers.get('Content-Type') || '';
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(type.trim())) return apiError(request,415,'invalid');
  const token = request.headers.get('X-EQ-Session');
  if (!token || token.length > 16384 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return apiError(request,401,'expired');
  try {
    const body = await boundedJson(request, bodyLimit, httpError(400,'invalid'), httpError(413,'size'));
    const {action, args, serialized} = checkBody(body);
    const user = await service('/auth/v1/user', env, token, undefined, 262144);
    const now = Math.floor(Date.now()/1000);
    const identity = sessionFor(token, user, now);
    if (action==='eq_v7_import' && args.backup.payload.owner!==identity.uid) throw httpError(403,'denied');
    const rpc = await signedArgs(env.EQ_ADMISSION_KEY, identity, action, serialized, now + 20);
    const value = await service('/rest/v1/rpc/eq_pilot_request', env, token, JSON.stringify(rpc), action==='eq_v7_export'?backupLimit:bodyLimit, action==='eq_v7_export'?413:502);
    return reply(request,200,JSON.stringify(publicResult(action, args, value, identity)),jsonType);
  } catch (err) {
    // Não exponha erros de rede, mensagens SQL, claims, conteúdo da solicitação ou prova.
    if (err instanceof ApiError)
      return apiError(request,err.status,err.code);
    return apiError(request,503,'network');
  }
}

async function authorized(request, secret) {
  const header = request.headers.get('Authorization');
  if (!header || header.length > 128) return false;
  // "piloto:" e os 43 caracteres ASCII da senha ocupam 50 bytes.
  const match = /^Basic +([A-Za-z0-9+/]{67}=)$/i.exec(header);
  if (!match) return false;
  const decoded = atob(match[1]);
  if (btoa(decoded) !== match[1]) return false;
  const supplied = Uint8Array.from(decoded, ch => ch.charCodeAt(0));
  const expected = encode.encode('piloto:' + secret);
  // A comparação das assinaturas SHA-256 de comprimento fixo ocorre em WebCrypto.
  const key = await crypto.subtle.importKey('raw', encode.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
  const signature = await crypto.subtle.sign('HMAC', key, expected);
  return crypto.subtle.verify('HMAC', key, signature, supplied);
}

function canonicalPath(pathname, kind) {
  const route = pathname.replace(/\/+$/, '') || '/';
  if (entryRoutes.has(route) || (kind === 'canary' && route === '/canario')) return '/index.html';
  if (route === '/quadro') return '/quadro.html';
  return pathname;
}

function bytes(base64) {
  if (typeof base64 !== 'string') throw new Error('bundle');
  return Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
}

async function assetBody(bundle, asset, path, secret) {
  if (bundle.kind === 'canary') {
    if (typeof asset.body !== 'string') throw new Error('bundle');
    return asset.body;
  }
  const salt = bytes(bundle.salt);
  const iv = bytes(asset.iv);
  if (salt.length !== 16 || iv.length !== 12) throw new Error('bundle');
  const material = await crypto.subtle.importKey('raw', encode.encode(secret), 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({
    name:'HKDF', hash:'SHA-256', salt, info:encode.encode('entrequadros/pages/pilot/v1')
  }, material, {name:'AES-GCM', length:256}, false, ['decrypt']);
  return crypto.subtle.decrypt({
    name:'AES-GCM', iv, tagLength:128, additionalData:encode.encode(path)
  }, key, bytes(asset.encrypted));
}

async function serve(request, env) {
  if (!configured(env)) return reply(request, 503, 'Acesso indisponível.');
  const url = new URL(request.url);
  if (url.host !== env.PILOT_HOST.toLowerCase()) return reply(request, 404, 'Página não encontrada.');
  if (url.protocol !== 'https:') return reply(request, 403, 'HTTPS obrigatório.');
  if (!await authorized(request, env.PILOT_SECRET)) {
    return reply(request, 401, 'Autenticação necessária.', undefined, {
      'WWW-Authenticate':'Basic realm="Piloto privado", charset="UTF-8"'
    });
  }
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return serveApi(request, env, url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return reply(request, 405, 'Método indisponível.', undefined, {Allow:'GET, HEAD'});
  }
  if (!['canary','pilot'].includes(BUNDLE.kind) || !BUNDLE.assets) throw new Error('bundle');
  let path = canonicalPath(url.pathname, BUNDLE.kind);
  const found = Object.hasOwn(BUNDLE.assets, path);
  if (!found) path = '/404.html';
  const asset = BUNDLE.assets[path];
  if (!asset || typeof asset.type !== 'string' || !asset.type || /[\r\n]/.test(asset.type)) throw new Error('bundle');
  const body = await assetBody(BUNDLE, asset, path, env.PILOT_SECRET);
  return reply(request, path === '/404.html' ? 404 : 200, body, asset.type);
}

export default {
  async fetch(request, env) {
    try {
      return await serve(request, env);
    } catch {
      return reply(request, 503, 'Acesso indisponível.');
    }
  }
};
