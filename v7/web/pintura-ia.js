// Pinturas por IA: estado, chamadas e o painel "Personalizar pintura".
// Usado pelo caderno (capa de cada quadro) e pelo Meu Quadrinho (obra atual). Só envia escolhas estruturadas.
// Nada é trocado sozinho: aplicar, descartar e restaurar são sempre ações explícitas.
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const PAINT_CHOICES = {
  motif: [['paisagem','Paisagem atmosférica','Serras e névoa sob um céu amplo'],
          ['botanico','Estudo botânico','Ramos, folhas e frondes com espaço ao redor'],
          ['formas','Estudo de formas','Planos orgânicos simplificados, como pedras e folhas']],
  palette: [['musgo','Musgo',['#d8dfcd','#859775','#304e40']],['argila','Argila',['#e5c9b5','#be947f','#643e39']],
            ['ardosia','Ardósia',['#c0d0d4','#879ca5','#334e5a']]],
  intensity: [['suave','Suave','Pouco contraste'],['equilibrada','Equilibrada','Luz, meio-tom e sombra'],['marcante','Marcante','Primeiro plano mais escuro']]
};
const failures = {
  refused:'O serviço de imagens recusou esta combinação. Tente outro motivo ou outra paleta.',
  no_image:'O serviço respondeu sem imagem. Nada foi aplicado.',
  invalid_image:'A imagem recebida não passou na verificação e foi descartada.',
  network:'A conexão com o serviço de imagens caiu antes da resposta. Nada foi aplicado.',
  unavailable:'O serviço de imagens está indisponível agora. Tente mais tarde.',
  limit:'O serviço de imagens atingiu o limite de uso. Tente mais tarde.',
  config:'A geração de prévias está indisponível no momento.',
  timeout:'O serviço não respondeu a tempo. Nada foi aplicado.'
};
const refusals = {
  disabled:'A geração de novas prévias está pausada. Você ainda pode aplicar, descartar ou voltar à pintura original.',
  unavailable:'A geração de novas prévias está indisponível no momento.',
  target:'Este destino não está mais disponível para personalizar.',
  busy:'Já existe uma prévia sendo gerada. Aguarde ou confira o estado.',
  uncertain:'Uma tentativa anterior ficou sem resposta. Confira o estado antes de pedir outra.'
};
const uuid = () => crypto.randomUUID();
// Uma cópia menor evita repetir megabytes em cada miniatura. Em caso de falha, usa a original validada.
async function shrink(src, width) {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    if (img.naturalWidth <= width) return src;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(img.naturalHeight * width / img.naturalWidth);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .86);
  } catch { return src; }
}

export function createPaintStore({rpc, onChange = () => {}}) {
  let state = null, epoch = 0, pollTimer = 0, reading = null;
  const images = new Map();
  const listeners = new Set([onChange]);
  const changed = () => { for (const fn of [...listeners]) fn(); };
  function schedule() {
    clearTimeout(pollTimer);
    if (state?.requests?.some(r => r.status === 'generating') && !document.hidden) pollTimer = setTimeout(() => { void load().catch(() => {}); }, 3000);
  }
  async function load() {
    const my = epoch;
    if (reading) return reading;
    reading = (async () => {
      try {
        const next = await rpc('eq_v7_paint_state', {});
        if (my !== epoch) return state;
        state = next && next.enabled ? next : {enabled:false};
        for (const a of state.applied || []) ensureImage(a.request_id);
        schedule(); changed();
        return state;
      } finally { if (my === epoch) reading = null; }
    })();
    return reading;
  }
  function ensureImage(id) {
    if (!id || images.has(id)) return;
    const my = epoch;
    images.set(id, {loading:true});
    rpc('eq_v7_paint_image', {request_id:id}).then(async r => {
      if (my !== epoch) return;
      const original = 'data:' + r.mime + ';base64,' + r.data;
      const [url, thumb] = await Promise.all([shrink(original, 1280), shrink(original, 360)]);
      if (my !== epoch) return;
      images.set(id, {url, thumb, width:r.width, height:r.height});
      changed();
    }).catch(() => { if (my === epoch) { images.set(id, {error:true}); changed(); } });
  }
  const appliedId = (kind, id) => state?.applied?.find(a => a.target_kind === kind && a.target_id === id)?.request_id || null;
  function imageFor(kind, id, size = 'url') { const r = appliedId(kind, id); return r ? images.get(r)?.[size] || null : null; }
  function pendingFor(kind, id) {
    return state?.requests?.find(r => r.target_kind === kind && r.target_id === id && !r.applied &&
      ['generating','uncertain','ready','refused','failed'].includes(r.status)) || null;
  }
  function merge(request) {
    if (!state?.enabled || !request) return;
    const list = state.requests.filter(r => r.id !== request.id);
    state = {...state, requests:[request, ...list]};
  }
  async function generate(kind, id, choice, requestId) {
    const my = epoch;
    const result = await rpc('eq_v7_paint_generate', {request_id:requestId, target_kind:kind, target_id:id, choice});
    if (my !== epoch) return null;
    if (result.request) { merge(result.request); if (result.request.status === 'ready') ensureImage(result.request.id); }
    changed();
    await load().catch(() => {});
    return result;
  }
  async function apply(requestId) {
    const my = epoch;
    const r = await rpc('eq_v7_paint_apply', {operation_id:uuid(), request_id:requestId, expected_paint_version:state.paint_version});
    if (my === epoch) await load();
    return r;
  }
  async function restore(kind, id) {
    const my = epoch;
    const r = await rpc('eq_v7_paint_restore', {operation_id:uuid(), target_kind:kind, target_id:id, expected_paint_version:state.paint_version});
    if (my === epoch) await load();
    return r;
  }
  async function discard(requestId) {
    const my = epoch;
    const r = await rpc('eq_v7_paint_discard', {request_id:requestId});
    if (my === epoch) await load();
    return r;
  }
  function reset() { epoch++; reading = null; clearTimeout(pollTimer); state = null; images.clear(); changed(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state?.requests?.some(r => r.status === 'generating')) void load().catch(() => {}); });
  return {
    get state() { return state; }, get enabled() { return !!state?.enabled; },
    load, reset, ensureImage, imageFor, appliedId, pendingFor, generate, apply, restore, discard,
    image: id => images.get(id) || null, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  };
}

// Botão discreto junto à pintura. Sinaliza uma prévia pronta sem abrir nada nem mover o foco.
export function paintButton(store, kind, id, cls = 'paintOpen') {
  if (!store.enabled) return '';
  const pending = store.pendingFor(kind, id);
  const ready = pending?.status === 'ready', waiting = pending?.status === 'generating';
  const label = ready ? 'Prévia pronta' : waiting ? 'Gerando prévia' : 'Personalizar';
  const name = 'Personalizar pintura' + (ready ? ', prévia pronta para conferir' : waiting ? ', prévia em andamento' : '');
  return '<button type="button" class="' + cls + '" data-paint-open="' + esc(kind) + '" data-paint-id="' + esc(id) + '" aria-label="' + esc(name) +
    '" title="Personalizar pintura"' + (ready ? ' data-ready="true"' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L12 14.8 9 15l.2-3z"/><path d="M9 15c-2.5 0-4 1.8-4 4 0 1-.8 2-2 2 4.5 1 9-.7 9-4.6"/></svg><span>' + esc(label) + '</span></button>';
}

// Painel acessível: diálogo modal próprio, foco no título, Esc fecha, foco volta ao botão de origem.
export function openPaintDialog({store, host, kind, id, place, applyLabel, current, preview, defaults, opener, onDone = () => {}}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'paintDialog';
  dialog.setAttribute('aria-labelledby', 'paintTitle');
  dialog.setAttribute('aria-describedby', 'paintPrivacy');
  const pending = store.pendingFor(kind, id);
  const choice = {...defaults, ...(pending?.choice || {})};
  let requestId = pending?.id || null, lost = false, busy = false, message = '', closed = false;
  const radios = (name, legend) => '<fieldset class="paintChoice" data-name="' + name + '"><legend>' + legend + '</legend><div class="paintOptions">' +
    PAINT_CHOICES[name].map(([value, label, extra]) => '<label class="paintOption"><input type="radio" name="' + name + '" value="' + value + '"' +
      (choice[name] === value ? ' checked' : '') + '><span>' + (name === 'palette' ? '<i class="paintSwatch" aria-hidden="true">' + extra.map(c => '<b style="background:' + c + '"></b>').join('') + '</i>' : '') +
      '<strong>' + esc(label) + '</strong>' + (name !== 'palette' ? '<small>' + esc(extra) + '</small>' : '') + '</span></label>').join('') + '</div></fieldset>';
  dialog.innerHTML = '<form method="dialog" class="paintSheet"><div class="paintHead"><div><p class="paintPlace">' + esc(place) + '</p>' +
    '<h2 id="paintTitle" tabindex="-1">Personalizar pintura</h2></div><button type="button" class="paintClose" data-paint="close" aria-label="Fechar">×</button></div>' +
    '<div class="paintCompare"><figure><div class="paintFrame" data-role="current"></div><figcaption>Pintura atual</figcaption></figure>' +
    '<figure><div class="paintFrame" data-role="preview"></div><figcaption data-role="previewCaption">Prévia</figcaption></figure></div>' +
    radios('motif', 'Motivo') + radios('palette', 'Paleta') + radios('intensity', 'Intensidade') +
    '<p class="paintStatus" role="status" aria-live="polite" aria-atomic="true"></p>' +
    '<p class="paintPrivacy" id="paintPrivacy"></p><div class="paintActions"></div></form>';
  host.append(dialog);
  const $ = s => dialog.querySelector(s);
  const req = () => store.state?.requests?.find(r => r.id === requestId) || null;
  const selected = () => Object.fromEntries(['motif','palette','intensity'].map(n => [n, dialog.querySelector('input[name=' + n + ']:checked')?.value]));
  const button = (act, text, primary = false) => '<button type="button" class="' + (primary ? 'paintPrimary' : 'paintSecondary') + '" data-paint="' + act + '"' + (busy ? ' disabled' : '') + '>' + esc(text) + '</button>';
  function view() {
    // Um pedido iniciado em outra aba (ou antes de recarregar) passa a ser o deste painel.
    if (!requestId && !lost && !busy) requestId = store.pendingFor(kind, id)?.id || null;
    const r = req(), applied = store.appliedId(kind, id);
    const status = lost ? 'lost' : r?.status || 'idle';
    let text = message, actions = '';
    if (status === 'generating') { text = text || 'Gerando a prévia. Pode levar alguns segundos; você pode fechar e voltar depois.'; actions = button('check', 'Conferir estado'); }
    else if (status === 'uncertain' || status === 'lost') {
      text = text || (status === 'lost' ? 'A resposta não chegou. A prévia pode ter sido gerada: confira o estado antes de pedir outra.'
        : 'Não sabemos se esta prévia foi concluída. Confira o estado antes de pedir outra.');
      actions = button('check', 'Conferir estado', true) + (r ? button('discard', 'Descartar tentativa') : '');
    } else if (status === 'ready') {
      text = text || 'A prévia está pronta. Compare com a pintura atual antes de aplicar.';
      actions = button('apply', applyLabel, true) + button('discard', 'Descartar prévia');
    } else {
      if (r && (status === 'refused' || status === 'failed')) text = text || failures[r.error_code] || failures.unavailable;
      actions = store.state?.generation_enabled ? button('generate', 'Gerar prévia', true) : '';
      if (!store.state?.generation_enabled && !text) text = refusals.disabled;
    }
    if (applied && status !== 'ready') actions += button('restore', 'Voltar à pintura original');
    return {status, text, actions, r};
  }
  function paint(keepFocus = true) {
    if (closed) return;
    const {status, text, actions, r} = view();
    const focused = dialog.contains(document.activeElement) ? document.activeElement.dataset.paint : null;
    $('[data-role=current]').innerHTML = current(store.imageFor(kind, id));
    const shown = status === 'ready' && r ? store.image(r.id) : null;
    if (status === 'ready' && r) store.ensureImage(r.id);
    $('[data-role=preview]').innerHTML = shown?.url ? preview(shown.url) :
      '<div class="paintEmpty" data-state="' + esc(status) + '"><span>' + esc(status === 'generating' ? 'Gerando…' : status === 'ready' ? 'Abrindo a prévia…' :
        shown?.error ? 'Não foi possível abrir a imagem.' : 'A prévia aparece aqui') + '</span></div>';
    $('[data-role=previewCaption]').textContent = status === 'ready' ? 'Prévia · ' + (r ? PAINT_CHOICES.palette.find(p => p[0] === r.choice.palette)[1] : '') : 'Prévia';
    const limits = store.state?.limits;
    $('.paintPrivacy').textContent = 'Só estas três escolhas são enviadas. Títulos, tarefas, notas e o Diário não saem do caderno.' +
      (limits ? ' Prévias hoje: ' + limits.used_today + ' de ' + limits.account_day + '.' : '');
    const statusEl = $('.paintStatus');
    if (statusEl.textContent !== text) statusEl.textContent = text;
    $('.paintActions').innerHTML = actions;
    dialog.querySelectorAll('.paintChoice input').forEach(i => { i.disabled = busy || status === 'generating'; });
    if (keepFocus && focused) (dialog.querySelector('[data-paint="' + focused + '"]') || dialog.querySelector('.paintActions button'))?.focus({preventScroll:true});
  }
  const unsubscribe = store.subscribe(() => paint());
  async function run(work, done) {
    busy = true; message = ''; paint();
    try { await work(); if (done) message = done; }
    catch (err) {
      if (err?.code === 'conflict') { message = 'A pintura mudou em outra aba. Confira e tente de novo.'; await store.load().catch(() => {}); }
      else if (['expired','forbidden','pilot_password'].includes(err?.code)) { message = 'O acesso precisa ser confirmado novamente.'; }
      else if (err?.code === 'invalid') { message = 'Esta prévia não pode mais ser usada aqui. Confira o estado.'; await store.load().catch(() => {}); }
      else { message = 'A resposta não chegou. Conferimos o estado: veja abaixo o que ficou gravado.'; await store.load().catch(() => { message = 'A resposta não chegou e não foi possível conferir o estado agora. Tente "Conferir estado" em instantes.'; lost = true; }); }
    } finally { busy = false; paint(); }
  }
  dialog.addEventListener('change', e => {
    if (!e.target.matches('.paintChoice input')) return;
    const r = req();
    if (!r || r.status === 'refused' || r.status === 'failed') { if (!lost) requestId = r && (r.status === 'refused' || r.status === 'failed') ? requestId : null; }
  });
  dialog.addEventListener('click', async e => {
    const act = e.target.closest('[data-paint]')?.dataset.paint;
    if (!act || busy) return;
    if (act === 'close') { dialog.close(); return; }
    if (act === 'check') { await run(async () => { await store.load(); lost = lost && !req(); if (lost) { lost = false; message = 'Nenhuma prévia foi iniciada. Você pode pedir de novo.'; } }); return; }
    if (act === 'generate') {
      const c = selected(), prior = req();
      if (!lost || !requestId) {
        if (prior && (prior.status === 'refused' || prior.status === 'failed')) await store.discard(prior.id).catch(() => {});
        requestId = uuid();
      }
      const myId = requestId;
      busy = true; message = ''; paint();
      try {
        const result = await store.generate(kind, id, c, myId);
        lost = false;
        if (result?.refused) { message = result.refused === 'limit' ? 'Você chegou ao limite de prévias de hoje. Amanhã há novas.' : refusals[result.refused] || refusals.unavailable; if (result.refused !== 'uncertain' && result.refused !== 'busy') requestId = null; }
        if (result?.refused === 'uncertain' || result?.refused === 'busy') { const p = store.pendingFor(kind, id); if (p) requestId = p.id; }
      } catch (err) {
        if (['expired','forbidden','pilot_password'].includes(err?.code)) message = 'O acesso precisa ser confirmado novamente.';
        else if (err?.code === 'conflict') { message = 'Este pedido mudou. Confira o estado.'; requestId = null; }
        else if (err?.code === 'invalid') { message = 'O pedido não foi aceito. Nada foi gerado.'; requestId = null; }
        else lost = myId === requestId;
      } finally { busy = false; paint(); }
      return;
    }
    if (act === 'apply') { const r = req(); if (r) await run(() => store.apply(r.id), kind === 'board' ? 'Capa aplicada ao quadro.' : 'Pintura aplicada à obra. As pinceladas e a fase continuam as mesmas.'); requestId = null; paint(); return; }
    if (act === 'discard') { const r = req(); if (r) await run(() => store.discard(r.id), 'Prévia descartada.'); requestId = null; lost = false; paint(); return; }
    if (act === 'restore') { await run(() => store.restore(kind, id), 'A pintura original voltou.'); return; }
  });
  dialog.addEventListener('close', () => {
    closed = true; unsubscribe(); dialog.remove();
    // O botão pode ter sido redesenhado enquanto o painel estava aberto: devolve o foco ao equivalente.
    const back = opener?.isConnected ? opener : document.querySelector('[data-paint-open="' + kind + '"][data-paint-id="' + CSS.escape(id) + '"]');
    back?.focus({preventScroll:true});
    onDone();
  });
  paint(false);
  dialog.showModal();
  $('#paintTitle').focus({preventScroll:true});
  // Outra aba pode ter pedido, aplicado ou restaurado algo: o painel confere ao abrir.
  void store.load().catch(() => {});
  return dialog;
}
