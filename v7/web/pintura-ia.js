// Pinturas por IA: estado, chamadas e o painel "Personalizar pintura".
// Usado pelo caderno (capa de cada quadro) e pelo Meu Quadrinho (obra atual).
// Nada é trocado sozinho: aplicar, descartar e restaurar são sempre ações explícitas.
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const PAINT_CHOICES = {
  palette: [['musgo','Musgo',['#d8dfcd','#859775','#304e40']],['argila','Argila',['#e5c9b5','#be947f','#643e39']],
            ['ardosia','Ardósia',['#c0d0d4','#879ca5','#334e5a']]],
  intensity: [['suave','Suave','Pouco contraste'],['equilibrada','Equilibrada','Luz, meio-tom e sombra'],['marcante','Marcante','Primeiro plano mais escuro']]
};
// A capa mantém os identificadores dos pedidos antigos, mas usa repertório de gravura.
const coverChoices = {
  palette: [['musgo','Musgo',['#e9eadb','#526345']],['argila','Argila',['#f1e3d6','#79583f']],['ardosia','Ardósia',['#e4e9ec','#50656c']]],
  intensity: [['suave','Suave','Traço quase sem hachuras'],['equilibrada','Equilibrada','Poucas hachuras'],['marcante','Marcante','Hachuras mais próximas']]
};
// Mesma filtragem do Worker antes de descartar uma prévia. Paridade coberta em pinturas.test.mjs.
function visualTheme(value) {
  // [[:alnum:]] no banco não aceita números isolados como ½ ou ².
  // Verifique antes do NFKC, que os transformaria em dígitos comuns.
  if (typeof value !== 'string' || !/[\p{L}\p{Nl}\p{Nd}]/u.test(value)) return '';
  const words = [...value.normalize('NFKC')].slice(0,80).join('')
    .replace(/\p{Cf}/gu,'').replace(/[^\p{L}\p{M}\p{N}, :-]/gu,' ').replace(/\s+/g,' ').trim();
  // "sistema solar" é um tema. "Sistema:" identifica uma instrução.
  const role = /^(?:system|assistant|assistente|developer|jailbreak|prompt\w*|instruc\w*|diretriz(?:es)?|guidelines?|regra\w*|rules?|previous|anteriores|instead|output)$/;
  const bypass = /^(?:ignor\w*|desconsider\w*|forget|disregard|override|bypass|esquec\w*|contorne|burle|viole|desobedec\w*|nao|never|dont)$/;
  const command = /^(?:return|respond\w*|reveal|revele|mostre|escrev\w*|write|print|draw|desenhe|generate|gere|crie|make|create|include|inclua|follow|siga|act|aja|obey|obedeca|substitua|altere|replace|execute)$/;
  const tokens = words.split(/([ ,:-]+)/);
  const folded = tokens.map(token => token.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase());
  const theme = [];
  for (const [i, token] of folded.entries()) {
    if (role.test(token) || bypass.test(token) || command.test(token)) break;
    if (token === 'sistema' && tokens[i+1]?.includes(':')) break;
    const next = folded[i+2]; // As palavras alternam com os separadores.
    if (token === 'do' && next === 'not') break;
    // Preserve o objeto "faca", mas corte "faça" e pedidos comuns sem cedilha.
    if (token === 'faca' && (/ç/i.test(tokens[i]) || /^(?:um|uma|o|a|foto|imagem|texto)$/.test(next))) break;
    theme.push(tokens[i].replace(/:/g,' '));
  }
  const label = theme.join('').replace(/ +/g,' ').replace(/^[, -]+|[, -]+$/g,'');
  return /[\p{L}\p{N}]/u.test(label) ? label : '';
}

const failures = {
  refused:'O serviço de imagens recusou esta combinação. Tente outro tema ou outra paleta.',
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
  // Cada leitura tem um número. Uma escrita marca como velhas todas as leituras já começadas:
  // a resposta delas é ignorada e a releitura depois da escrita nunca reaproveita uma delas.
  let seq = 0, floor = 0, newest = 0, readingSeq = 0;
  function load() {
    const my = epoch;
    if (reading && readingSeq > floor) return reading;
    const mine = readingSeq = ++seq;
    const p = (async () => {
      try {
        const next = await rpc('eq_v7_paint_state', {});
        if (my !== epoch || mine <= floor || mine < newest) return state;
        newest = mine;
        state = next && next.enabled ? next : {enabled:false};
        for (const a of state.applied || []) ensureImage(a.request_id);
        schedule(); changed();
        return state;
      } finally { if (reading === p) reading = null; }
    })();
    reading = p;
    return p;
  }
  const wrote = () => { floor = seq; };
  function ensureImage(id) {
    // Uma falha passageira não esconde a capa para sempre: a próxima leitura tenta de novo.
    const known = images.get(id);
    if (!id || (known && !known.error)) return;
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
    wrote();
    if (result.request) { merge(result.request); if (result.request.status === 'ready') ensureImage(result.request.id); }
    changed();
    await load().catch(() => {});
    return result;
  }
  async function apply(requestId) {
    const my = epoch;
    const r = await rpc('eq_v7_paint_apply', {operation_id:uuid(), request_id:requestId, expected_paint_version:state.paint_version});
    if (my === epoch) { wrote(); await load(); }
    return r;
  }
  async function restore(kind, id) {
    const my = epoch;
    const r = await rpc('eq_v7_paint_restore', {operation_id:uuid(), target_kind:kind, target_id:id, expected_paint_version:state.paint_version});
    if (my === epoch) { wrote(); await load(); }
    return r;
  }
  async function discard(requestId) {
    const my = epoch;
    const r = await rpc('eq_v7_paint_discard', {request_id:requestId});
    if (my === epoch) { wrote(); await load(); }
    return r;
  }
  function reset() { epoch++; reading = null; floor = newest = seq; clearTimeout(pollTimer); state = null; images.clear(); changed(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && state?.requests?.some(r => r.status === 'generating')) void load().catch(() => {}); });
  return {
    get state() { return state; }, get enabled() { return !!state?.enabled; },
    load, reset, wrote, ensureImage, imageFor, appliedId, pendingFor, generate, apply, restore, discard,
    image: id => images.get(id) || null, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  };
}

// Chave do que o botão mostra: só muda quando o rótulo ou o sinal mudam, para não refazer o botão à toa.
export function paintKey(store, kind, id) {
  if (!store.enabled) return 'off';
  return kind + '|' + id + '|' + (store.pendingFor(kind, id)?.status || 'none');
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
export function openPaintDialog({store, host, kind, id, place, applyLabel, current, preview, previewPhase = '', defaults, opener, titleInput, onApply, onDone = () => {}}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'paintDialog';
  dialog.setAttribute('aria-labelledby', 'paintTitle');
  dialog.setAttribute('aria-describedby', 'paintPrivacy');
  const pending = store.pendingFor(kind, id);
  const choice = {...defaults, ...(pending?.choice || {})};
  let requestId = pending?.id || null, lost = false, busy = false, message = '', messageKey = '', closed = false, focusWant = null, lastShown = null;
  // Uma mensagem vale para o estado em que foi dita; quando o estado muda, sai e o texto padrão volta.
  const stateKey = () => [requestId, req()?.status, lost, store.appliedId(kind, id), store.state?.requests?.some(r => r.status === 'generating'),
    store.state?.generation_enabled].join('|');
  const say = text => { message = text; messageKey = stateKey(); };
  const cover = kind === 'board';
  // Placeholder curto (cabe com folga em 320 px, mesmo com fonte de sistema mais larga); a regra do campo em branco fica numa linha de ajuda que não some ao digitar.
  const placeholder = cover ? 'Ex.: luminárias, livros…' : 'Ex.: árvores, natureza…';
  const hint = cover ? 'Se ficar em branco, usamos o nome do quadro.' : '';
  const choices = kind === 'board' ? coverChoices : PAINT_CHOICES;
  const radios = (name, legend) => '<fieldset class="paintChoice" data-name="' + name + '"><legend>' + legend + '</legend><div class="paintOptions">' +
    choices[name].map(([value, label, extra]) => '<label class="paintOption"><input type="radio" name="' + name + '" value="' + value + '"' +
      (choice[name] === value ? ' checked' : '') + '><span>' + (name === 'palette' ? '<i class="paintSwatch" aria-hidden="true">' + extra.map(c => '<b style="background:' + c + '"></b>').join('') + '</i>' : '') +
      '<strong>' + esc(label) + '</strong>' + (name !== 'palette' ? '<small>' + esc(extra) + '</small>' : '') + '</span></label>').join('') + '</div></fieldset>';
  dialog.innerHTML = '<form method="dialog" class="paintSheet"><div class="paintHead"><div><p class="paintPlace">' + esc(place) + '</p>' +
    '<h2 id="paintTitle" tabindex="-1">Personalizar pintura</h2></div><button type="button" class="paintClose" data-paint="close" aria-label="Fechar">×</button></div>' +
    '<div class="paintCompare"><figure><div class="paintFrame" data-role="current"></div><figcaption>Pintura atual</figcaption></figure>' +
    '<figure><div class="paintFrame" data-role="preview"></div><figcaption data-role="previewCaption">Prévia</figcaption></figure></div>' +
    '<div class="paintField"><label for="paintSubject">Tema da imagem' + (cover ? ' (opcional)' : '') + '</label>' +
    (hint ? '<span class="paintHint" id="paintSubjectHint">' + hint + '</span>' : '') +
    '<input id="paintSubject" type="text" name="subject" maxlength="80" autocomplete="off" placeholder="' + placeholder + '"' + (cover ? '' : ' required') +
    (hint ? ' aria-describedby="paintSubjectHint"' : '') + ' value="' + esc(choice.subject) + '">' +
    '<span id="paintSubjectError" hidden></span></div>' +
    radios('palette', 'Paleta') + radios('intensity', 'Intensidade') +
    (titleInput ? '<label class="paintField" data-role="paintName" hidden>Nome da pintura<input type="text" name="title" maxlength="120" autocomplete="off" value="' + esc(titleInput.value) + '"></label>' : '') +
    '<p class="paintStatus" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></p>' +
    '<p class="paintPrivacy" id="paintPrivacy"></p><div class="paintActions"></div></form>';
  host.append(dialog);
  const $ = s => dialog.querySelector(s);
  const req = () => store.state?.requests?.find(r => r.id === requestId) || null;
  // Mantemos os próprios campos no DOM durante leituras e trocas de estado.
  const subject = $('input[name=subject]'), title = $('input[name=title]');
  const selected = () => {
    const c = Object.fromEntries(Object.keys(choices).map(n => [n, $('input[name=' + n + ']:checked').value]));
    if (subject.value.trim()) c.subject = subject.value.trim();
    return c;
  };
  dialog.addEventListener('submit', e => e.preventDefault());
  const themeError = $('#paintSubjectError');
  const statusEl = $('.paintStatus'), actionsEl = $('.paintActions');
  let renderedActions;
  function paintControls({text, actions}) {
    // A região viva só muda quando a orientação muda; não relê a cada letra.
    if (statusEl.textContent !== text) statusEl.textContent = text;
    if (renderedActions === actions) return;
    if (actionsEl.contains(document.activeElement)) focusWant = document.activeElement.dataset.paint;
    actionsEl.innerHTML = actions;
    renderedActions = actions;
  }
  function subjectError() {
    const raw = subject.value;
    if ([...raw].length > 80 || /[\p{Cc}\p{Cs}\u2028\u2029]/u.test(raw))
      return 'Use até 80 caracteres no tema, em uma linha, sem tabulações nem caracteres de controle.';
    if ((cover && !raw.trim()) || (/[\p{L}\p{N}]/u.test(raw) && visualTheme(raw.trim()))) return '';
    return 'Escreva um tema curto para a pintura, como árvores, natureza ou prédios.';
  }
  function validateSubject() {
    const error = subjectError();
    themeError.textContent = error;
    themeError.hidden = !error;
    if (error) {
      subject.setAttribute('aria-invalid','true');
      subject.setAttribute('aria-describedby',themeError.id + (hint ? ' paintSubjectHint' : ''));
    } else {
      subject.removeAttribute('aria-invalid');
      if (hint) subject.setAttribute('aria-describedby','paintSubjectHint'); else subject.removeAttribute('aria-describedby');
    }
    return !error;
  }
  dialog.addEventListener('input', e => {
    if (e.target === subject && !themeError.hidden) validateSubject();
    if (e.target !== subject && !e.target.matches('.paintChoice input')) return;
    if (req()?.status !== 'ready' || busy) return;
    paintControls(view());
  });
  const button = (act, text, primary = false) => '<button type="button" class="' + (primary ? 'paintPrimary' : 'paintSecondary') + '" data-paint="' + act + '"' + (busy ? ' disabled' : '') + '>' + esc(text) + '</button>';
  function view() {
    // Uma prévia já aplicada (aqui, em outra aba ou com a resposta perdida) deixa de ser a prévia deste painel.
    if (req()?.applied) requestId = null;
    // Um pedido iniciado em outra aba (ou antes de recarregar) passa a ser o deste painel.
    if (!requestId && !lost && !busy) requestId = store.pendingFor(kind, id)?.id || null;
    if (message && !busy && messageKey !== stateKey()) message = '';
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
      const c = selected(), enabled = store.state?.generation_enabled;
      const changed = enabled && [...Object.keys(choices),'subject'].some(k => (c[k] || '') !== (r.choice[k] || ''));
      const apply = button('apply', applyLabel, true);
      const generate = enabled ? button('generate', changed ? 'Gerar nova prévia' : 'Gerar outra prévia', false) : '';
      if (enabled && !message) text += (changed?' Aplicar mantém a imagem já exibida. Para usar as novas escolhas, gere outra prévia.':'')+' Gerar outra usa uma geração do limite diário e descarta esta prévia.';
      actions = (apply + generate) + button('discard', 'Descartar prévia');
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
    const active = document.activeElement;
    $('[data-role=current]').innerHTML = current(store.imageFor(kind, id));
    const shown = status === 'ready' && r ? store.image(r.id) : null;
    // Quando a prévia chega, a comparação entra na área visível do painel (no celular ela fica acima das escolhas).
    const showCompare = status === 'ready' && shown?.url && lastShown !== r.id;
    if (shown?.url) lastShown = r.id;
    if (status === 'ready' && r) store.ensureImage(r.id);
    $('[data-role=preview]').innerHTML = shown?.url ? preview(shown.url, r) :
      '<div class="paintEmpty" data-state="' + esc(status) + '"><span>' + esc(status === 'generating' ? 'Gerando…' : status === 'ready' ? 'Abrindo a prévia…' :
        shown?.error ? 'Não foi possível abrir a imagem.' : 'A prévia aparece aqui') + '</span></div>';
    if (showCompare && active !== subject && active !== title) { const top = $('.paintCompare').getBoundingClientRect().top - dialog.getBoundingClientRect().top; if (top < 0) dialog.scrollTop += top - 12; }
    $('[data-role=previewCaption]').textContent = status === 'ready'
      ? ['Prévia', choices.palette.find(p => p[0] === r.choice.palette)[1], previewPhase].filter(Boolean).join(' · ') : 'Prévia';
    subject.readOnly = busy || status === 'generating';
    if (title) {
      title.parentElement.hidden = status !== 'ready';
      title.readOnly = busy;
    }
    const limits = store.state?.limits;
    $('.paintPrivacy').textContent = (kind === 'board'
      ? 'São enviados apenas o tema escrito (ou o nome deste quadro se o tema ficar em branco) e as duas escolhas visuais. Tarefas, metas, rotinas, notas e o Diário não saem do caderno.'
      : 'São enviados apenas o tema curto escrito e as duas escolhas visuais. Tarefas, notas e o Diário não saem do caderno.') +
      (limits ? ' Prévias hoje: ' + limits.used_today + ' de ' + limits.account_day + '.' : '');
    paintControls({text, actions});
    dialog.querySelectorAll('.paintChoice input').forEach(i => { i.disabled = busy || status === 'generating'; });
    // Se o estado substituir os botões, o foco do teclado volta ao comando correspondente.
    const lostFocus = !dialog.contains(document.activeElement) || document.activeElement === statusEl;
    if (keepFocus && focusWant && lostFocus) {
      if (busy) statusEl.focus({preventScroll:true});
      else {
        if (status === 'ready' && focusWant === 'generate') focusWant = $('.paintPrimary').dataset.paint;
        (dialog.querySelector('.paintActions [data-paint="' + focusWant + '"]:not(:disabled)') ||
          dialog.querySelector('.paintActions button:not(:disabled)') || $('#paintTitle')).focus({preventScroll:true});
        focusWant = null;
      }
    }
  }
  const unsubscribe = store.subscribe(() => paint());
  const reread = () => { store.wrote(); return store.load(); };
  async function run(work, done) {
    busy = true; message = ''; paint();
    try {
      const result = await work();
      busy = false;
      if (done) say(typeof result === 'string' ? result : done);
    }
    catch (err) {
      busy = false;
      if (['expired','forbidden','pilot_password'].includes(err?.code)) say('O acesso precisa ser confirmado novamente.');
      else {
        // Conflito, recusa ou resposta perdida: o que vale é o que ficou gravado. Relê antes de dizer.
        const reached = await reread().then(() => true, () => false);
        if (err?.code === 'conflict') say('A pintura mudou em outra aba. Confira e tente de novo.');
        else if (err?.code === 'invalid') say('Esta prévia não pode mais ser usada aqui. Confira o estado.');
        else if (reached) say('A resposta não chegou. Conferimos o estado: veja abaixo o que ficou gravado.');
        else { lost = true; say('A resposta não chegou e não foi possível conferir o estado agora. Tente "Conferir estado" em instantes.'); }
      }
    } finally { busy = false; paint(); }
  }
  async function generate() {
    if (!validateSubject()) { subject.focus(); return; }
    const c = selected(), prior = req();
    busy = true; message = 'Preparando a prévia…'; paint();
    let text = '', myId;
    try {
      if (prior && ['ready','refused','failed'].includes(prior.status)) {
        if (prior.status === 'ready') {
          // Não descarte a prévia se já sabemos que a próxima será recusada.
          const state = await reread();
          if (!state?.generation_enabled) { say(refusals.disabled); return; }
          if (state.limits.used_today >= state.limits.account_day) { say('Você chegou ao limite de prévias de hoje. Amanhã há novas.'); return; }
          const blocked = state.requests.find(r => ['generating','uncertain'].includes(r.status));
          if (blocked) { say(refusals[blocked.status === 'generating' ? 'busy' : 'uncertain']); return; }
          if (req()?.id !== prior.id || req().applied) { say('A prévia mudou em outra aba. Confira o estado.'); return; }
        }
        await store.discard(prior.id);
      }
      myId = requestId = uuid();
      const result = await store.generate(kind, id, c, myId);
      lost = false;
      if (result?.refused === 'uncertain' || result?.refused === 'busy') requestId = store.pendingFor(kind, id)?.id || null;
      else if (result?.refused) requestId = null;
      if (result?.refused) text = result.refused === 'limit' ? 'Você chegou ao limite de prévias de hoje. Amanhã há novas.' : refusals[result.refused] || refusals.unavailable;
    } catch (err) {
      if (!myId) text = 'Não foi possível confirmar o descarte. Nenhuma nova prévia foi pedida.';
      else if (['expired','forbidden','pilot_password'].includes(err?.code)) text = 'O acesso precisa ser confirmado novamente.';
      else if (err?.code === 'conflict') { text = 'Este pedido mudou. Confira o estado.'; requestId = null; }
      else if (err?.code === 'invalid') { text = 'O pedido não foi aceito. Nada foi gerado.'; requestId = null; }
      else lost = myId === requestId;
    } finally { busy = false; if (myId) message = ''; if (text) say(text); paint(); }
  }
  dialog.addEventListener('click', async e => {
    const act = e.target.closest('[data-paint]')?.dataset.paint;
    if (!act || busy) return;
    if (act === 'close') { dialog.close(); return; }
    if (act === 'generate') { await generate(); return; }
    if (act === 'check') {
      await run(async () => {
        await reread();
        if (lost && !req()) { lost = false; requestId = null; busy = false; say('Nenhuma prévia foi iniciada. Você pode pedir de novo.'); }
        else lost = false;
      });
      return;
    }
    if (act === 'apply') {
      const r = req(), name = title?.value.trim();
      if (title && !name) { say('Dê um nome à pintura antes de aplicar.'); paint(); title.focus(); return; }
      if (r) await run(async () => {
        await store.apply(r.id);
        requestId = null;
        const feedback = await onApply?.(name);
        if (title) title.value = titleInput.value;
        return feedback;
      }, kind === 'board' ? 'Capa aplicada ao quadro.' : 'Pintura aplicada à obra. As pinceladas e a fase continuam as mesmas.');
      return;
    }
    if (act === 'discard') { const r = req(); if (r) await run(async () => { await store.discard(r.id); requestId = null; lost = false; }, 'Prévia descartada.'); return; }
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
