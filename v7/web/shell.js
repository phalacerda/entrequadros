import {mountPlan} from './plano.js';
import {mountCadernoShell} from "./caderno-shell.js";
import {mountQuadrinho} from "./quadrinho.js";
import { safeDestination, privatePath, editorPath, rememberDestination, takeDestination, forgetDestination } from './destino.js';
import { connectPaintingBackup } from './conta-pinturas.js';
import {mountOnboarding} from './primeiro-acesso.js';
import { auth, bindSelectionSession } from './auth.js';
import { homeMarkup, homeNav, mountHome } from './pagina-inicial.js';
import { validateBackup } from './validation.js';

const app = document.querySelector('#app');
const path = location.pathname.replace(/\/+$/, '') || '/';
const onProtectedPage = privatePath(path);
const text = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let user = null;
let requestEpoch = 0;
let proposal = null;
let pendingWrite = false;
let chrome=null, activeHref='', historyIndex=0, navigation=0, frameReady=false, frameFailed=false, artGuard=null;
let eraseHistoryMove=null;
let queuedFrameRoute=null;
const routePath=href=>new URL(href,location.origin).pathname;
let selection = 0;
let artController = null;
// Each browser entry has its own reading position. Only the opaque key enters history.
const diaryVisits=new Map();
function currentDiaryVisit(){
  let key=history.state?.eqDiaryVisit;
  if(!key||!diaryVisits.has(key)){
    key=crypto.randomUUID();
    history.replaceState({...history.state,eqDiaryVisit:key},'');
    diaryVisits.set(key,{count:0,anchor:null,top:0,scroll:0});
  }
  return diaryVisits.get(key);
}

const brand = '<a class="brand" href="/" aria-label="Entrequadros, início"><img src="/assets/emblema.svg" width="33" height="33" alt="">Entrequadros</a>';
const link = (label, href, variant='quiet', attrs='') => '<a class="btn '+variant+'" href="'+href+'" '+attrs+'>'+label+'</a>';
const button = (label, action, variant='subtle', attrs='') => '<button type="button" class="btn '+variant+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';

function header(nav='') {
  return '<header class="siteHeader"><div class="frame headerRow">'+brand+'<nav class="headerNav" aria-label="Navegação principal">'+nav+'</nav></div></header>';
}
function footer() {
  return '<footer class="siteFooter"><div class="frame"><span class="wordmark">Entrequadros</span><a href="/">Início</a></div></footer>';
}
function screen(title, content, nav='', workspace=false) {
  artController?.abort();artController=null;
  diaryVisits.clear();
  chrome?.destroy();chrome=null;frameReady=false;frameFailed=false;queuedFrameRoute=null;artGuard=null;navigation++;
  document.body.classList.remove('atelierMode');
  document.title = title === 'Entrequadros' ? title : title+' · Entrequadros';
  document.body.classList.toggle('appMode', workspace);
  app.innerHTML = header(nav)+content+(workspace?'':footer());
}
function home() {
  screen('Entrequadros',homeMarkup(),homeNav(link('Entrar','/entrar','subtle')));
  mountHome(document.querySelector('#principal'));
}
function login() {
  screen('Entrar','<main id="principal" tabindex="-1" class="frame entry"><div class="entryArt" aria-hidden="true"><img src="/assets/leaf.svg" width="180" height="100" alt=""></div><section class="entryCopy"><h1>Abra seu caderno.</h1><p>Use sua conta Google para abrir seus próprios quadros.</p>'+button('<img src="/assets/google-g.svg" width="20" height="20" alt="">Continuar com Google','google','googleButton')+'<p class="fine">O Google confirma sua identidade. O piloto usa seu nome e e-mail e não solicita acesso ao Gmail ou ao Drive.</p><p id="login-status" class="notice" role="status"></p></section></main>');
}
const problems = {
  cancelled: ['Entrada cancelada','Você pode tentar novamente quando quiser.'],
  forbidden: ['Acesso indisponível para esta conta','A entrada foi recusada ou o acesso da conta está pausado.'],
  pilot_password: ['Confirme a senha do piloto','Reabra esta página e informe a senha quando o navegador pedir.'],
  network: ['Não foi possível conectar','Confira a conexão e tente novamente.'],
  expired: ['Sua sessão terminou','Entre novamente com a mesma conta para voltar aos seus quadros.'],
  config: ['A entrada ainda não está disponível','A configuração de acesso deste piloto precisa ser concluída.'],
  conflict: ['Os dados mudaram em outra janela','Reabra a conta para consultar a versão mais recente.'],
  invalid: ['A cópia da conta precisa de revisão','O servidor retornou dados que este piloto não conseguiu ler. O conteúdo existente foi preservado.']
};
function problem(error) {return Object.hasOwn(problems,error?.code) ? error.code : 'network';}
function errorPage(code) {
  if(onProtectedPage&&['expired','forbidden','pilot_password'].includes(code))rememberDestination(user?.id);
  const iframe=document.getElementById('workspace');
  if(iframe&&user&&['expired','forbidden','pilot_password'].includes(code)){
    const child=iframe.contentWindow;
    child?.dispatchEvent(new child.Event('eq-session-expired'));
  }
  requestEpoch++;user=null;proposal=null;
  const [heading,copy]=problems[code] || problems.network;
  let actions = link('Ir para o início','/','quiet');
  if(['expired','cancelled','forbidden'].includes(code))actions=link(code==='forbidden'?'Usar outra conta':'Entrar com Google','/entrar','strong')+actions;
  else if(!['config','invalid'].includes(code))actions=button('Tentar novamente','retry','strong')+actions;
  screen(heading,'<main class="frame messagePage" id="principal" tabindex="-1"><section id="route-error" data-error="'+code+'"><h1>'+heading+'</h1><p class="messageCopy">'+copy+'</p><div class="actions">'+actions+'</div></section></main>');
  document.querySelector('#principal')?.focus({preventScroll:true});
}
function waiting(label) {
  screen(label,'<main class="frame messagePage" id="principal" tabindex="-1"><h1>'+label+'</h1><p role="status">Aguarde um instante.</p></main>');
}
function notFound() {
  screen('Página não encontrada','<main id="principal" tabindex="-1" class="frame messagePage"><h1>Página não encontrada.</h1><p>Este endereço não leva a uma página do Entrequadros.</p>'+link('Voltar ao início','/','strong')+'</main>');
}
function envelope(payload) {
  let lists;
  try { lists=validateBackup(payload); }
  catch {throw Object.assign(new Error('Arquivo de backup incompatível ou com registros inválidos.'),{code:'invalid'});}
  return {format:'entrequadros',version:4,boards:lists.boards,items:lists.items,routines:lists.routines,routineChecks:lists.routineChecks};
}
function ensureCurrent(identity) {
  if (!user || user.id!==identity) throw Object.assign(new Error('A sessão mudou.'),{code:'expired'});
}
async function readSnapshot(identity) {
  const raw=await auth.rpc('eq_read',{}, {expectedUserId:identity});
  ensureCurrent(identity);
  if (!raw || !Number.isSafeInteger(raw.version) || raw.version<0 || !Object.hasOwn(raw,'snapshot')) {
    throw Object.assign(new Error('Resposta de leitura inválida.'),{code:'invalid'});
  }
  return {version:raw.version,snapshot:raw.snapshot===null?null:envelope(raw.snapshot)};
}
function counts(snapshot) {
  if (!snapshot) return 'Nenhuma cópia salva.';
  const n=(x,one,many)=>x+' '+(x===1?one:many);
  return [n(snapshot.boards.length,'quadro','quadros'),n(snapshot.items.length,'item','itens'),n(snapshot.routines.length,'rotina','rotinas'),n(snapshot.routineChecks.length,'realização','realizações')].join(' · ');
}
const logoutDialog='<dialog id="logout-dialog" aria-labelledby="logout-title"><h2 id="logout-title">Sair da conta?</h2><p>Os quadros salvos ficam na conta. Sair limpa as escolhas de hoje deste navegador e descarta os rascunhos de quadros, notas e reflexões desta conta nesta aba.</p><p id="logout-error" role="alert" class="notice error"></p><div class="actions">'+button('Cancelar','cancel-logout','quiet')+button('Sair da conta','confirm-logout','strong')+'</div></dialog>';
function account(snapshot) {
  const meta=user.user_metadata||{};
  const name=String(meta.full_name||meta.name||user.email||'Conta Google');
  const email=String(user.email||'');
  const initials=Array.from(name.trim())[0]?.toLocaleUpperCase('pt-BR')||'G';
  const exportState=snapshot?'':'disabled aria-describedby="saved-summary"';
  chrome.panel.innerHTML='<section class="accountPage"><h1 tabindex="-1">Sua conta</h1><p class="accountIntro">Consulte sua identidade e cuide dos seus quadros e pinturas.</p>'+
    '<section class="accountSection"><h2>Identidade</h2><div class="identity"><span class="avatar" aria-hidden="true">'+text(initials)+'</span><span><strong>'+text(name)+'</strong>'+(name!==email&&email?'<small>'+text(email)+'</small>':'')+'</span></div></section>'+
    '<section class="accountSection"><h2>Cópia do caderno</h2><p id="saved-summary">'+(snapshot?text(counts(snapshot)):'Sua conta ainda não tem uma cópia salva. Abra os quadros para começar ou importe um arquivo JSON.')+'</p><div class="backupButtons">'+button('Exportar JSON','export','subtle',exportState)+'<input class="fileInput" type="file" id="backup-file" accept=".json,application/json"><label class="btn subtle fileChoose" for="backup-file">Escolher arquivo para restaurar</label></div><p class="fine">Este JSON guarda quadros, tarefas, metas, rotinas e notas. Não guarda o Diário da pintura nem os arquivos de imagem. Restaurar substitui o caderno atual.</p><p id="account-status" class="notice" role="status" aria-live="polite"></p></section>'+
    '<section class="accountSection"><h2>Pintura e diário</h2><p>Este segundo JSON guarda as obras do Quadrinho e as contribuições do Diário. É assinado e só pode ser restaurado nesta conta. Nenhum dos dois arquivos guarda as imagens de IA, aplicadas ou em prévia.</p><div class="actions">'+link('Abrir meu Quadrinho','/quadrinho','subtle')+link('Nome da pintura','/quadrinho?renomear=1','quiet')+'</div><div class="backupButtons">'+button('Exportar pinturas e diário','export-art','subtle')+'<input type="file" class="fileInput" id="art-file" accept=".json,application/json"><label class="btn subtle fileChoose" for="art-file">Restaurar cópia de pinturas</label></div><p id="art-status" class="notice" role="status"></p></section>'+
    '<section class="accountSection"><h2>Plano e uso</h2><p>No piloto não há cobrança nem bloqueio pelo plano. Consulte seu uso e a proposta de limites futuros.</p>'+link('Consultar plano e uso','/conta?secao=plano','subtle')+'</section>'+
    '<dialog id="art-restore-dialog" aria-labelledby="art-restore-title"><h2 id="art-restore-title">Restaurar pinturas e diário?</h2><p id="art-restore-summary"></p><p>Uma galeria vazia pode receber a cópia desta conta. Se existir uma história diferente, a operação será interrompida. Os quadros ficam preservados.</p><p class="error" role="alert"></p><div class="actions">'+button('Cancelar','cancel-art-restore','quiet')+button('Confirmar restauração','confirm-art-restore','strong')+'</div></dialog>'+
    '<section class="accountSection"><h2>Reiniciar dados da conta</h2><p>Apague o conteúdo atual e monte um novo caderno nesta conta.</p><div class="actions">'+button('Reiniciar caderno e recomeçar','reset','subtle')+'</div></section>'+
    '<dialog id="reset-dialog" aria-labelledby="reset-title">'+
    '<h2 id="reset-title">Reiniciar dados da conta?</h2><p id="reset-summary" role="status"></p>'+
    '<p>Você vai apagar permanentemente os quadros, tarefas, metas, rotinas, notas, pinturas do Quadrinho, Diário da pintura, prévias e capas aplicadas com IA.</p>'+
    '<p>Os limites diários de geração e as tentativas já usadas serão preservados.</p>'+
    '<p>Antes de reiniciar, cancele e use “Exportar JSON” e “Exportar pinturas e diário”. Restaure a cópia de pinturas no Passo 4, antes de criar o novo caderno. As imagens geradas não fazem parte da cópia.</p>'+
    '<label><input type="checkbox" id="reset-confirm-check" required disabled> Entendo que os dados atuais desta conta serão apagados permanentemente.</label>'+
    '<p role="alert" class="notice error"></p><div class="actions">'+button('Cancelar','reset-cancel','quiet')+button('Apagar tudo e recomeçar','reset-confirm','danger','disabled')+'</div></dialog>'+
    '<section class="accountSection"><h2>Dados e sessão</h2><p>Os quadros ficam na nuvem, vinculados à sua conta. Uma edição de quadro ou nota pode deixar um rascunho temporário nesta aba, disponível só na interface da mesma conta.</p><p>As tarefas que você escolhe para hoje ficam neste navegador. Em outro dispositivo, você pode fazer uma seleção diferente. As escolhas do dia ficam fora das cópias do caderno e da pintura.</p><div class="actions">'+button('Sair da conta','logout','subtle')+'</div></section></section>'+
    '<dialog id="restore-dialog" aria-labelledby="restore-title"><h2 id="restore-title">Substituir os quadros da conta?</h2><p>O arquivo <strong id="restore-name"></strong> substituirá os quadros, itens e rotinas desta conta. As pinturas e o diário serão preservados.</p><dl class="compare"><div><dt>Na conta</dt><dd id="restore-current"></dd></div><div><dt>No arquivo</dt><dd id="restore-next"></dd></div></dl><p id="restore-error" class="notice error" role="alert"></p><div class="actions">'+button('Cancelar','cancel-restore','quiet')+button('Substituir e restaurar','confirm-restore','danger')+'</div></dialog>'+
    logoutDialog;
  const identity=user.id;
  connectReset(identity);
  connectPaintingBackup({identity,rpc:(name,args)=>auth.rpc(name,args,{expectedUserId:identity}),ensure:ensureCurrent,onAuthError:localError});
}
function accountStatus(message,code='') {
  const status=document.querySelector('#account-status');
  if (!status) return;
  status.textContent=message;status.classList.toggle('error',Boolean(code));
  if (code)status.dataset.error=code;
  else delete status.dataset.error;
}
function localError(err) {
  if (['expired','forbidden','pilot_password'].includes(err?.code)) {errorPage(err.code);return true;}
  return false;
}
async function exportBackup(control) {
  const identity=user.id;control.disabled=true;
  try {
    const current=await readSnapshot(identity);
    if (!current.snapshot) {accountStatus('A conta ainda não tem conteúdo para exportar.');return;}
    const file=new Blob([JSON.stringify(current.snapshot,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(file);const a=document.createElement('a');
    a.href=url;a.download='entrequadros-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    accountStatus('Download do arquivo JSON solicitado.');
  } catch(e) {if(!localError(e))accountStatus('Não foi possível exportar a cópia. Confira a conexão e tente novamente.',problem(e));}
  finally {if(control.isConnected)control.disabled=false;}
}
function clearProposal() {
  proposal=null;selection++;
  const dlg=document.querySelector('#restore-dialog');if(dlg?.open)dlg.close();
  const file=document.querySelector('#backup-file');if(file){file.value='';file.focus({preventScroll:true});}
}
async function chooseFile(file) {
  if (!file || pendingWrite || !user)return;
  const token=++selection,identity=user.id;
  proposal=null;accountStatus('Conferindo o arquivo…');
  try {
    if (file.size>32*1024*1024)throw Object.assign(new Error(),{code:'size'});
    let json;try{json=JSON.parse(await file.text());}catch{throw Object.assign(new Error(),{code:'json'});}
    const incoming=envelope(json);
    const current=await readSnapshot(identity);
    if(token!==selection)return;
    proposal={identity,operation:crypto.randomUUID(),expected:current.version,incoming,current:current.snapshot};
    document.querySelector('#restore-name').textContent=file.name;
    document.querySelector('#restore-current').textContent=counts(current.snapshot);
    document.querySelector('#restore-next').textContent=counts(incoming);
    document.querySelector('#restore-error').textContent='';
    const dlg=document.querySelector('#restore-dialog');
    const cancel=dlg.querySelector('[data-action="cancel-restore"]');
    cancel.disabled=false;
    dlg.querySelector('[data-action="confirm-restore"]').disabled=false;
    dlg.showModal();
    cancel.focus();
    accountStatus('');
  } catch(e) {
    if(token!==selection||localError(e))return;
    const msg={size:'O arquivo ultrapassa 32 MiB.',json:'O arquivo não contém JSON válido.',invalid:'O arquivo ou os dados recebidos não têm um formato de backup válido.'}[e.code]||'Não foi possível conferir a cópia da conta. Verifique a conexão.';
    accountStatus(msg+' O conteúdo existente foi preservado.',e.code||'network');
    const input=document.querySelector('#backup-file');if(input)input.value='';
  }
}
function withFreshRevisions(incoming,current) {
  const result={...incoming};
  for (const key of ['boards','items','routines','routineChecks']) {
    const existing=new Map((current?.[key]||[]).map(row=>[row.id,row.rev]));
    result[key]=incoming[key].map(row=>existing.has(row.id)?{...row,rev:Math.max(existing.get(row.id),row.rev)+1}:row);
  }
  return envelope(result);
}
async function confirmRestore() {
  const p=proposal,dlg=document.querySelector('#restore-dialog');
  if (!p||!dlg?.open||pendingWrite)return;
  pendingWrite=true;
  const confirm=dlg.querySelector('[data-action="confirm-restore"]'),cancel=dlg.querySelector('[data-action="cancel-restore"]');
  confirm.disabled=true;cancel.disabled=true;let needPreview=false;
  try {
    ensureCurrent(p.identity);
    const snapshot=withFreshRevisions(p.incoming,p.current);
    if(new Blob([JSON.stringify(snapshot)]).size>8*1024*1024)throw Object.assign(new Error(),{code:'size'});
    const result=await auth.rpc('eq_v7_restore',{operation_id:p.operation,expected_version:p.expected,new_snapshot:snapshot},{expectedUserId:p.identity});
    ensureCurrent(p.identity);
    if(!result||!Number.isSafeInteger(result.version)||result.version!==p.expected+1)throw Object.assign(new Error(),{code:'network'});
    clearProposal();document.querySelector('#saved-summary').textContent=counts(snapshot);document.querySelector('[data-action="export"]').disabled=false;
    chrome?.updateBoards(snapshot.boards);
    document.querySelector('#workspace')?.contentWindow?.postMessage({type:'eq-refresh'},location.origin);
    accountStatus('Cópia restaurada na sua conta.');
  } catch(e) {
    if (localError(e))return;
    needPreview=e.code!=='network';
    const msg=e.code==='conflict'?'A conta mudou desde a prévia. Cancele e escolha o arquivo novamente para conferir a versão atual.':
      ['size','invalid'].includes(e.code)?'A cópia excede os limites do piloto ou contém dados incompatíveis. A conta foi preservada.':
      'Não foi possível confirmar a restauração. Tente novamente para conferir o mesmo pedido.';
    const box=dlg.querySelector('#restore-error');box.textContent=msg;box.dataset.error=problem(e);
    accountStatus(msg,problem(e));
  } finally {pendingWrite=false;if(dlg.isConnected&&dlg.open){cancel.disabled=false;confirm.disabled=needPreview;if(needPreview)cancel.focus();}}
}
function clearDrafts(identity){
  try{
    sessionStorage.removeItem('eq:note-draft:v1:'+identity);
    sessionStorage.removeItem('eq:board-drafts:v1:'+identity);
    sessionStorage.removeItem('eq:link-check:v1:'+identity);
    sessionStorage.removeItem('eq:pin-check:v1:'+identity);
    const prefix='eq:review-reflection:v1:'+identity+':';
    for(const key of Object.keys(sessionStorage))if(key.startsWith(prefix))sessionStorage.removeItem(key);
    return true;
  }catch{return false;}
}

function connectReset(identity){
  const dialog=document.querySelector('#reset-dialog');
  const check=dialog.querySelector('#reset-confirm-check');
  const confirm=dialog.querySelector('[data-action=reset-confirm]');
  const cancel=dialog.querySelector('[data-action=reset-cancel]');
  const summary=dialog.querySelector('#reset-summary');
  const alert=dialog.querySelector('[role=alert]');
  let args,attempt=0,sent=false;
  const read=(name,params)=>secureRpc(identity,name,params);
  document.querySelector('[data-action=reset]').addEventListener('click',async()=>{
    const ticket=++attempt;
    args=null;sent=false;
    check.checked=false;check.disabled=confirm.disabled=true;
    alert.textContent='';
    summary.textContent='Conferindo seu caderno e suas pinturas…';
    dialog.showModal();cancel.focus();
    try{
      const [book,art]=await Promise.all([readSnapshot(identity),read('eq_v7_state',{})]);
      if(!dialog.open||ticket!==attempt)return;
      summary.textContent=counts(book.snapshot)+' · Pinturas ('+art.paintings.length+') · Pinceladas hoje ('+art.today_count+')';
      args={operation_id:crypto.randomUUID(),expected_version:book.version,expected_art_version:art.art_version};
      check.disabled=false;
    }catch{
      if(ticket!==attempt)return;
      summary.textContent='';
      alert.textContent='Não foi possível conferir os dados. Cancele e tente de novo.';
    }
  });
  check.addEventListener('change',()=>{confirm.disabled=!check.checked||!args;});
  cancel.addEventListener('click',()=>{if(!pendingWrite)dialog.close();});
  dialog.addEventListener('cancel',e=>{if(pendingWrite)e.preventDefault();});
  confirm.addEventListener('click',async()=>{
    if(!args||!check.checked||pendingWrite)return;
    pendingWrite=cancel.disabled=check.disabled=confirm.disabled=true;
    alert.textContent='';
    try{
      // Nunca substituir as versões que a pessoa confirmou. Após resposta perdida,
      // repetir o pedido original permite ao banco devolver o recibo.
      if(!sent){
        const [book,art]=await Promise.all([read('eq_head',{}),read('eq_v7_state',{clock:true})]);
        if(book.version!==args.expected_version||art.art_version!==args.expected_art_version)
          throw Object.assign(new Error(),{code:'conflict'});
      }
      sent=true;
      const result=await read('eq_v7_reset',args);
      if(result.version!==0||result.operation_id!==args.operation_id)throw new Error();
      dialog.close();
      proposal=null;selection++;requestEpoch++;
      beginOnboarding();
      const cleared=clearDrafts(identity);
      const warning=document.querySelector('#pa-warning');
      try{
        const {epoch}=bindSelectionSession(identity);
        const {clearTodayChoices}=await import('./escolhas-hoje.js');
        await clearTodayChoices(identity,epoch);
        if(!cleared)throw new Error();
      }catch{warning.textContent='Dados reiniciados. Não foi possível confirmar a limpeza de todos os rascunhos e escolhas locais.';}
    }catch(err){
      if(!dialog.isConnected)return;
      if(err.code==='conflict'){
        args=null;check.checked=false;
        alert.textContent='Os dados mudaram. Cancele e abra o resumo de novo antes de decidir.';
      }else alert.textContent='Não foi possível confirmar o reinício. Confira a conexão e tente novamente.';
    }finally{
      pendingWrite=false;cancel.disabled=false;
      check.disabled=!args;confirm.disabled=!args||!check.checked;
    }
  });
}

async function confirmLogout(control) {
  const identity=user?.id;if(!identity)return;
  const dlg=control.closest('dialog');
  const cancel=dlg.querySelector('[data-action="cancel-logout"]');
  control.disabled=true;cancel.disabled=true;
  function finish(cleanup,remoteUnconfirmed=false){
    forgetDestination();
    const draftsCleared=clearDrafts(identity);
    requestEpoch++;user=null;proposal=null;
    const warnings=[];
    if(!draftsCleared)warnings.push('Não foi possível confirmar a limpeza dos rascunhos desta aba.');
    if(remoteUnconfirmed)warnings.push('A revogação no servidor não foi confirmada.');
    if(cleanup==='unconfirmed')warnings.push('Não foi possível confirmar a limpeza das escolhas neste navegador.');
    if(!warnings.length){location.replace('/');return;}
    screen('Sessão encerrada','<main id="principal" tabindex="-1" class="frame messagePage"><h1>Você saiu deste navegador.</h1><p>'+
      warnings.join(' ')+' Seus quadros continuam na conta.</p>'+link('Voltar ao início','/','subtle')+'</main>');
  }
  try {
    const result=await auth.signOut({expectedUserId:identity});
    finish(result?.selectionCleanup);
  }catch(e){
    if(e.localSignedOut)finish(e.selectionCleanup,true);
    else if(!localError(e))dlg.querySelector('#logout-error').textContent='Não foi possível confirmar a saída. Verifique a conexão e tente novamente.';
  }
  finally{if(dlg.isConnected){control.disabled=false;cancel.disabled=false;}}
}
document.addEventListener('click',async event=>{
  const nav=event.target.closest('a[href]');
  if(chrome&&user&&nav&&!event.defaultPrevented&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0&&
      !nav.hasAttribute('download')&&(!nav.target||nav.target==='_self')&&!nav.getAttribute('href').startsWith('#')){
    const dest=new URL(nav.href);
    if(dest.origin===location.origin&&privatePath(dest.pathname)){event.preventDefault();void navigate(dest.pathname+dest.search);return;}
  }
  const ctl=event.target.closest('[data-action]');if(!ctl||ctl.disabled)return;
  switch(ctl.dataset.action){
  case 'google':
    ctl.disabled=true;
    try{await auth.signIn();}catch(err){errorPage(problem(err));}
    finally{if(ctl.isConnected)ctl.disabled=false;}break;
  case 'retry': location.replace(path==='/auth/callback'?'/entrar':location.pathname+location.search);break;
  case 'export': await exportBackup(ctl);break;
  case 'cancel-restore': if(!pendingWrite)clearProposal();break;
  case 'confirm-restore': await confirmRestore();break;
  case 'logout': {
    const dialog=document.querySelector('#logout-dialog');dialog.showModal();dialog.querySelector('[data-action="cancel-logout"]').focus();break;
  }
  case 'cancel-logout': ctl.closest('dialog').close();break;
  case 'confirm-logout': await confirmLogout(ctl);break;
  }
});
document.addEventListener('change',event=>{if(event.target.id==='backup-file')void chooseFile(event.target.files?.[0]);});
document.addEventListener('cancel',event=>{
  if(event.target.id==='restore-dialog'){event.preventDefault();if(!pendingWrite)clearProposal();}
  if(event.target.id==='logout-dialog'&&event.target.querySelector('[data-action="confirm-logout"]').disabled)event.preventDefault();
},true);
window.addEventListener('eq-session-expired',()=>{if(onProtectedPage)errorPage('expired');});
function saveLocation(href,mode){
  const previous=activeHref;
  activeHref=href;
  if(mode==='push')history.pushState({eqIndex:++historyIndex,eqPrevious:previous},'',href);
  else if(mode==='replace')history.replaceState({...history.state,eqIndex:historyIndex},'',href);
}
function rejectMove(pop){
  if(pop&&Number.isInteger(pop.index)&&pop.index!==historyIndex){
    eraseHistoryMove=historyIndex;
    history.go(historyIndex-pop.index);
  }
  if(chrome)chrome.banner.textContent='Confira a edição em andamento antes de sair.';
}
function getFrame(identity){
  let frame=document.getElementById('workspace');
  if(!frame){
    frame=document.createElement('iframe');frame.id='workspace';frame.dataset.owner=identity;
    frame.title='Caderno de quadros';frame.src='/quadro.html';chrome.book.append(frame);
    frame.addEventListener('load',()=>chrome?.theme());
  }
  return frame;
}
function rememberSearchVisit(place){
  if(history.state?.eqIndex!==historyIndex || place.href!==activeHref || location.pathname+location.search!==activeHref)return;
  if(typeof place.searchVisit==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(place.searchVisit) && history.state?.eqSearchVisit!==place.searchVisit)
    history.replaceState({...history.state,eqSearchVisit:place.searchVisit},'',activeHref);
}
function showEditorLocation(){
  const child=document.getElementById('workspace')?.contentWindow;
  const place=child?.pilotLocation?.();
  if(place&&safeDestination(place.href)===place.href&&editorPath(routePath(place.href))){
    if(place.href!==activeHref)saveLocation(place.href,'replace');
    rememberSearchVisit(place);chrome.setRoute(activeHref,place.title);
  }
  child?.pilotPresented?.();
}
function isAuthFailure(e){return ['expired','forbidden','pilot_password'].includes(e?.code);}
async function secureRpc(identity,name,args={}){
  ensureCurrent(identity);
  try{const result=await auth.rpc(name,args,{expectedUserId:identity});ensureCurrent(identity);return result;}
  catch(e){if(user?.id===identity&&isAuthFailure(e))errorPage(e.code);throw e;}
}
let frameNav=Promise.resolve();
function applyEditorRoute(href,ticket,pop=null){
  const work=async()=>{
    if(ticket!==navigation||!frameReady||!user)return false;
    const frame=document.getElementById('workspace');
    return await frame?.contentWindow?.pilotNavigate?.(href,{historyTraversal:Boolean(pop),searchVisit:pop?.searchVisit})===true;
  };
  frameNav=frameNav.then(work,work);
  return frameNav;
}
async function navigate(value,options={}){
  if(!chrome||!user)return;
  const href=safeDestination(value),dest=routePath(href),old=activeHref;
  if(!options.initial&&!options.retry&&href===old&&!options.pop)return;
  const ticket=++navigation,identity=user.id;
  const live=()=>ticket===navigation&&chrome&&user?.id===identity;
  let accountEntryFocus;
  try{
    if(!options.initial){
      const frame=document.getElementById('workspace');
      if((old&&editorPath(routePath(old))&&!editorPath(dest)&&frameReady&&!(await frame.contentWindow.pilotCanLeave()))||
          pendingWrite||document.querySelector('#route-panel dialog[open]')||artGuard&&!artGuard()){
        if(live())rejectMove(options.pop);return;
      }
      if(!live())return;
      if(editorPath(dest)&&frameReady){
        if(!await applyEditorRoute(href,ticket,options.pop)){if(live())rejectMove(options.pop);return;}
        if(!live())return;
      }
    }
    if(options.pop){
      historyIndex=options.pop.index;
      // Um favorito antigo pode reaparecer pelo histórico. Corrija esta entrada só depois das guardas.
      saveLocation(href,location.pathname+location.search+location.hash===href?'none':'replace');
    }else saveLocation(href,options.initial||options.retry?'none':options.replace?'replace':'push');
    const token=++requestEpoch;
    artController?.abort();artController=null;artGuard=null;proposal=null;selection++;
    chrome.banner.textContent='';chrome.panel.replaceChildren();chrome.showBook(editorPath(dest));
    chrome.setRoute(href);
    window.scrollTo(0,0);
    if(editorPath(dest)){
      getFrame(identity);
      if(!frameReady){queuedFrameRoute={href,ticket};if(!frameFailed)chrome.banner.textContent='Abrindo o caderno…';}
      else showEditorLocation();
      return;
    }
    if(dest==='/conta'){
      chrome.panel.innerHTML='<p class="routeLoading" role="status">Abrindo os dados da conta…</p>';
      accountEntryFocus=document.activeElement;
      const current=await readSnapshot(identity);
      if(!live()||token!==requestEpoch)return;
      chrome.updateBoards(current.snapshot?.boards||[]);
      if(href==='/conta?secao=plano'){
        let day=null;
        if(current.snapshot?.routines.length){
          try{const stamp=await secureRpc(identity,'eq_v7_state',{clock:true});day=/^\d{4}-\d{2}-\d{2}$/.test(stamp?.today)?stamp.today:null}
          catch(e){if(!live()||localError(e))return}
        }
        if(!live())return;
        chrome.setRoute(href,'Plano e uso');mountPlan(chrome.panel,current.snapshot,day);
        if(!options.initial&&document.activeElement===accountEntryFocus)chrome.panel.querySelector('h1')?.focus({preventScroll:true});
        return;
      }
      account(current.snapshot);
      if(!options.initial&&document.activeElement===accountEntryFocus)chrome.panel.querySelector('h1')?.focus({preventScroll:true});
      return;
    }
    const controller=new AbortController();artController=controller;
    const openBoard=(quadro,item,subtarefa)=>navigate('/quadros?'+new URLSearchParams({quadro,...(item?{item}:{}),...(subtarefa?{subtarefa}:{})}));
    const diaryVisit=dest==='/diario'?currentDiaryVisit():null;
    const diaryKey=diaryVisit&&history.state.eqDiaryVisit;
    await mountQuadrinho({root:chrome.panel,page:dest.slice(1),user,signal:controller.signal,go:navigate,openBoard,
      diaryVisit,diaryCurrent:()=>!controller.signal.aborted&&user?.id===identity&&
        location.pathname==='/diario'&&history.state?.eqDiaryVisit===diaryKey,
      focusOnEntry:!options.initial,onFrame:s=>{if(!controller.signal.aborted&&chrome)chrome.atelierState(s);},
      consumeRename:()=>{
        if(!controller.signal.aborted&&chrome&&activeHref==='/quadrinho?renomear=1'){
          saveLocation('/quadrinho','replace');chrome.setRoute(activeHref);
        }
      },
      guard:f=>{if(live())artGuard=f;},rpc:(action,args)=>secureRpc(identity,action,args),
      onAuthError:e=>{if(live())localError(e);return isAuthFailure(e);}});
  }catch(e){
    if(!live())return;
    if(localError(e))return;
    if(dest==='/conta')chrome.panel.querySelector('.routeLoading')?.remove();
    chrome.banner.textContent='Não foi possível abrir esta página agora.';
    const retry=document.createElement('button');retry.type='button';retry.className='b';retry.textContent='Tentar novamente';
    retry.onclick=()=>{void navigate(href,{retry:true});};chrome.banner.append(' ',retry);
    if(dest==='/conta'&&options.retry&&document.activeElement===accountEntryFocus)retry.focus({preventScroll:true});
  }
}
window.addEventListener('popstate',e=>{
  if(!chrome||!user)return;
  if(eraseHistoryMove!==null&&e.state?.eqIndex===eraseHistoryMove){eraseHistoryMove=null;return;}
  eraseHistoryMove=null;
  void navigate(location.pathname+location.search,{pop:{index:e.state?.eqIndex??0,searchVisit:e.state?.eqSearchVisit}});
});
window.addEventListener('message',async event=>{
  const frame=document.querySelector('#workspace'),m=event.data;
  if(!user||!chrome||!frame||event.origin!==location.origin||event.source!==frame.contentWindow||!m)return;
  if(m.type==='eq-pilot-password'||m.type==='eq-session-expired'){
    if(m.type==='eq-pilot-password')frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('eq-session-expired'));
    errorPage(m.type==='eq-pilot-password'?'pilot_password':m.reason==='forbidden'?'forbidden':'expired');return;
  }
  if(m.type==='eq-account'||m.type==='eq-quadrinho'){void navigate(m.type==='eq-account'?'/conta':'/quadrinho');return;}
  if(m.owner!==user.id)return;
  if(m.type==='eq-editor-back'&&editorPath(routePath(activeHref))){
    const previous=history.state?.eqPrevious;
    const legacyFocus=previous==='/quadros?visao=foco'||previous==='/quadros?visao=foco&periodo=proximos';
    if(legacyFocus||typeof previous==='string'&&safeDestination(previous)===previous&&editorPath(routePath(previous)))history.back();
    else if(typeof m.fallback==='string'&&safeDestination(m.fallback)===m.fallback&&editorPath(routePath(m.fallback)))
      void navigate(m.fallback,{replace:true});
    return;
  }
  if(m.type==='eq-editor-error'){
    // O frame já mostra o motivo e o botão de nova tentativa. Preserve o destino aguardado.
    if(!frameReady){frameFailed=true;if(queuedFrameRoute?.ticket===navigation)chrome.banner.textContent='';}
    return;
  }
  if(m.type==='eq-editor-ready'){
    frameFailed=false;frameReady=true;chrome.theme();
    const pending=queuedFrameRoute;queuedFrameRoute=null;
    if(pending&&pending.ticket===navigation){
      try{
        if(await applyEditorRoute(pending.href,pending.ticket)&&chrome&&pending.ticket===navigation){
          chrome.banner.textContent='';showEditorLocation();
        }
      }catch(e){if(chrome&&pending.ticket===navigation&&!localError(e))chrome.banner.textContent='Não foi possível abrir o destino solicitado.';}

    }
    return;
  }
  if(m.type==='eq-editor-state'){
    chrome.updateBoards(m.boards);
    if(!activeHref||!editorPath(routePath(activeHref))||typeof m.href!=='string'||safeDestination(m.href)!==m.href||!editorPath(routePath(m.href)))return;
    if(m.href!==activeHref&&m.mode!=='sync')saveLocation(m.href,m.mode==='push'?'push':'replace');
    if(m.href===activeHref){
      const current=frame.contentWindow.pilotLocation?.();
      if(current?.searchVisit && current.searchVisit===m.searchVisit)rememberSearchVisit(current);
      chrome.setRoute(activeHref,m.title);
    }
  }
});
let checking=false;
async function checkReturn(){
  if(!chrome||!user||checking||document.hidden)return;
  checking=true;
  try{await secureRpc(user.id,'eq_head');}
  catch(e){if(chrome&&!isAuthFailure(e))chrome.banner.textContent='Não foi possível atualizar a conexão com a conta.';}
  finally{checking=false;}
}
window.addEventListener('focus',checkReturn);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkReturn();});
window.addEventListener('pageshow',event=>{if(event.persisted&&onProtectedPage){user=null;chrome?.destroy();chrome=null;app.replaceChildren();location.reload();}});


function openWorkspace(href){
  document.body.classList.add('atelierMode');
  chrome=mountCadernoShell(app);
  historyIndex=Number.isSafeInteger(history.state?.eqIndex)?history.state.eqIndex:0;
  history.replaceState({...history.state,eqIndex:historyIndex},'',href);
  return navigate(href,{initial:true});
}

function beginOnboarding(){
  const identity=user.id;
  screen('Primeiro acesso','<p role="status" id="pa-warning"></p><main id="principal" class="frame paPage" tabindex="-1"></main>'+logoutDialog,button('Sair','logout','quiet'));
  mountOnboarding(app.querySelector('#principal'),{
    identity,rpc:(name,params)=>secureRpc(identity,name,params),
    save:async args=>{
      const exit=app.querySelector('[data-action=logout]');
      exit.disabled=true;
      try{
        const receipt=await secureRpc(identity,'eq_v7_onboard',args);
        if(receipt?.operation_id!==args.operation_id||!(receipt.version>0))throw new Error();
      }finally{exit.disabled=false;}
    },
    complete:()=>{
      const href=safeDestination(location.pathname+location.search);
      void openWorkspace(routePath(href)==='/conta'?'/quadros':href);
    }
  });
}

async function start() {
  if(path==='/'){
    home();
    try { const session=await auth.session();if(session?.user?.id)location.replace('/quadros'); }
    catch { /* A página inicial também atende a visita sem sessão. */ }
    return;
  }
  if(path==='/entrar'){login();return;}
  if(path==='/auth/callback'){
    waiting('Conferindo a entrada');
    try {const session=await auth.callback();if(!session?.user?.id)throw Object.assign(new Error(),{code:'expired'});
      history.replaceState({},'',path);location.replace(takeDestination(session.user.id));}
    catch(e){history.replaceState({},'',path);errorPage(problem(e));}return;
  }
  if(!onProtectedPage){notFound();return;}
  const token=++requestEpoch;waiting('Conferindo o acesso');
  try{
    const session=await auth.session();
    if(token!==requestEpoch)return;
    if(!session?.user?.id){rememberDestination(null);location.replace('/entrar');return;}
    const identity=session.user.id;
    const head=await auth.rpc('eq_head',{}, {expectedUserId:identity});
    if(token!==requestEpoch)return;
    user=session.user;
    if(head.version===0){beginOnboarding();return;}
    await openWorkspace(safeDestination(location.pathname+location.search));
  }catch(e){if(token===requestEpoch)errorPage(problem(e));}
}
void start();
