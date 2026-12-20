// Página inicial pública (/). Funciona sem sessão e sem rede: todo o conteúdo é sintético e constante.
// Os ouvintes ficam presos ao <main id="principal"> desta tela e somem com ele quando a rota troca.
import './arte.js';
import './icones.js';

const icon = (name, size=20) => window.qIcon(name, size);
// Lupa no mesmo traço da Lucide (ISC); icones.js não traz esta forma.
const searchIcon = '<svg class="q-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
const arrow = '<span class="arrow" aria-hidden="true">→</span>';
const seal = (key, cls='') => '<span class="hpSeal plate-'+key+(cls?' '+cls:'')+'"><img src="/assets/'+key+'.svg" alt="" width="180" height="100"></span>';
const bar = (n, of) => '<span class="hpBar" aria-hidden="true"><span style="width:'+Math.round(n/of*100)+'%"></span></span>';
const done = '<span class="hpSr">Concluída: </span>';
const check = on => '<span class="hpCheck'+(on?' on':'')+'" aria-hidden="true">'+(on?icon('check',14):'')+'</span>';

const cycles = {Diária:['hoje','hoje'],Semanal:['nesta semana','nesta semana'],Mensal:['neste mês','neste mês']};
// Uma única medida em centímetros para cada eixo do bilhete fictício.
const janela = {titulo:'Medidas da janela', larguraCm:140, alturaCm:160};
function medidasEmMetros(m) {
  if (!m || ![m.larguraCm,m.alturaCm].every(cm=>Number.isSafeInteger(cm) && cm>0)) return [];
  const metros = cm=>(cm/100).toFixed(2).replace('.',',')+' m';
  return [metros(m.larguraCm)+' de largura', metros(m.alturaCm)+' de altura'];
}
export const quadros = [
  {key:'house', name:'Casa', intro:'Consertos, compras e o que mantém a casa em ordem.',
    tasks:[{t:'Organizar a despensa', due:'Prazo · sáb.', subs:[['Separar o que venceu',true],['Comprar potes de vidro',false]]},
      {t:'Trocar o filtro da torneira', due:'Prazo hoje', today:true}],
    goal:['Montar a estante da sala',3,5,'prateleiras'],
    routines:[['Regar as plantas','Semanal',true],['Conferir as contas da casa','Mensal',false]],
    note:['Ideias para a varanda','Um banco baixo, vasos de barro e uma luz quente para o fim da tarde.'],
    pin:'Lista do mercado', link:'Montar a estante da sala'},
  {key:'lamp', name:'Trabalho', intro:'Projetos, reuniões e o que você quer aprender no ofício.',
    tasks:[{t:'Preparar a apresentação de quinta', due:'Prazo · qui.', subs:[['Reunir os números do trimestre',true],['Ensaiar em voz alta',false]]},
      {t:'Responder à proposta do fornecedor', due:'Prazo hoje', today:true}],
    goal:['Curso de planilhas',6,12,'aulas'],
    routines:[['Revisar a caixa de entrada','Diária',true],['Planejar a semana','Semanal',false]],
    note:['Pauta da reunião de segunda','Abrir com os resultados, depois os prazos do próximo ciclo e as dúvidas da equipe.'],
    pin:'Pauta da reunião', link:'Preparar a apresentação de quinta'},
  {key:'leaf', name:'Vida pessoal', intro:'Saúde, leituras e os planos que são só seus.',
    tasks:[{t:'Renovar o passaporte', due:'Prazo · 12 jan.', subs:[['Separar os documentos',true],['Agendar o atendimento',false]]},
      {t:'Marcar a consulta de rotina', due:'Sem prazo'}],
    goal:['Leitura do ano',214,320,'páginas'],
    routines:[['Caminhar meia hora','Diária',true],['Ligar para a família','Semanal',false,true]],
    note:['O que aprendi este mês','Dormir mais cedo mudou as manhãs. Quero manter as caminhadas curtas.'],
    pin:'Documentos da viagem', link:'Renovar o passaporte'},
  {key:'bed', name:'Quarto', intro:'Pequenas mudanças que deixam o descanso mais leve.',
    tasks:[{t:'Doar as roupas que não uso', due:'Prazo · dom.', subs:[['Separar os casacos',true],['Levar ao bazar do bairro',false]]},
      {t:'Trocar as cortinas', due:'Sem prazo'}],
    goal:['Esvaziar o armário',4,6,'gavetas'],
    routines:[['Arrumar a cama','Diária',true],['Trocar a roupa de cama','Semanal',false]],
    note:[janela.titulo,[medidasEmMetros(janela).join(' por '),'Trilho simples, tecido claro.'].filter(Boolean).join('. ')],
    pin:janela.titulo, pinMeasures:janela, link:'Trocar as cortinas'},
  {key:'cups', name:'Amigos', intro:'Encontros, cartas e as pessoas que fazem falta.',
    tasks:[{t:'Organizar o jantar de sábado', due:'Prazo · sáb.', subs:[['Confirmar quem vem',true],['Escolher o cardápio',false]]},
      {t:'Devolver o livro emprestado', due:'Prazo hoje', today:true}],
    goal:['Cartas de fim de ano',5,8,'cartas'],
    routines:[['Mandar notícias a quem está longe','Mensal',true],['Café com alguém querido','Semanal',false]],
    note:['Ideias de presente','Um caderno de receitas, sementes de manjericão e um vinil usado.'],
    pin:'Aniversários', link:'Organizar o jantar de sábado'}
];
const tabOrder = ['house','lamp','leaf','bed','cups'];
// Mesmos limiares e textos do Meu Quadrinho (quadrinho.js e arte.js).
const fases = [
  ['Tela em branco',0,'O papel sem pintura aparece entre o arco e o peitoril da janela.'],
  ['Primeiras pinceladas',1,'Linhas de tinta esboçam os cumes de uma serra e os primeiros bancos de nuvens.'],
  ['A forma aparece',4,'Encostas gravadas se sobrepõem. Uma curva de água atravessa o campo claro no fundo do vale.'],
  ['Camadas de cor',9,'Morros ganham massa, lavouras e sombras. Araucárias desenham sua copa sobre a encosta esquerda.'],
  ['Pintura completa',16,'Surge o sol baixo sobre as serras. A luz risca o rio, aves passam no céu e folhas de samambaia entram pela direita.']
];
const paletas = [['musgo','Musgo'],['argila','Argila'],['ardosia','Ardósia']];

export function homeNav(entrar) {
  return [['#caderno','Quadros'],['#vistas','Dia a dia'],['#atelie','Ateliê'],['#privacidade','Privacidade e dados']]
    .map(([href,label])=>'<a class="hpNavLink" href="'+href+'">'+label+'</a>').join('')+entrar;
}

function sectionLead(n, label, id, title, copy) {
  return '<header class="hpLead"><p class="hpKicker"><span>'+n+'</span>'+label+'</p><h2 id="'+id+'">'+title+'</h2><p>'+copy+'</p></header>';
}

// Ensaio local e descartável: o rio aparece no limiar de quatro pinceladas, não a cada tarefa.
const demoResult = 'Neste exemplo, a tarefa trouxe a quarta pincelada e revelou o rio.';
function demoSheet() {
  return '<article class="hpPlate hpDemo" aria-labelledby="hp-demo-task">'+
    '<p class="hpDemoSeal">Exemplo fictício · Sem conta. Nada é salvo.</p>'+
    '<div class="hpDemoPair"><div class="hpDemoTask"><p class="hpDemoLabel">Casa · Tarefa</p>'+
      '<h2 id="hp-demo-task">Trocar o filtro da torneira</h2>'+
      '<button type="button" class="hpDemoDo"><span>Concluir tarefa</span><span class="hpReserve" aria-hidden="true">Tarefa concluída</span></button></div>'+
      '<figure><div class="hpFrame" id="hp-demo-art">'+window.quadrinhoArt(1,'musgo')+'</div>'+
        '<figcaption><span class="hpDemoLabel">Meu Quadrinho</span>'+
        '<span id="hp-demo-phase">Fase 2 de 5</span><span id="hp-demo-count">3 de 16 pinceladas</span></figcaption></figure></div>'+
    '<p class="hpDemoNote"><span class="hpDemoHint">Conclua a tarefa para ver o que muda na pintura.</span>'+
      '<span class="hpReserve" aria-hidden="true">'+demoResult+'</span><span id="hp-demo-status" role="status" aria-atomic="true"></span></p>'+
  '</article>';
}

function mountDemo(root) {
  const sheet=root.querySelector('.hpDemo'), button=sheet.querySelector('.hpDemoDo');
  button.addEventListener('click',()=>{
    // Não desmonte nem desabilite nativamente o botão sob o foco do teclado.
    button.setAttribute('aria-disabled','true');
    button.firstElementChild.textContent='Tarefa concluída';
    sheet.querySelector('#hp-demo-art').innerHTML=window.quadrinhoArt(2,'musgo');
    sheet.querySelector('#hp-demo-phase').textContent='Fase 3 de 5';
    sheet.querySelector('#hp-demo-count').textContent='4 de 16 pinceladas';
    sheet.querySelector('.hpDemoHint').classList.add('hpReserve');
    sheet.querySelector('#hp-demo-status').textContent=demoResult;
  },{once:true});
}

function boardPanel(b) {
  const tasks = b.tasks.map(t=>'<li>'+check(false)+'<div><span class="hpTaskTitle">'+t.t+'</span><span class="hpDue'+(t.today?' today':'')+'">'+t.due+'</span>'+
    (t.subs?'<ul class="hpSubs">'+t.subs.map(([s,on])=>'<li>'+check(on)+(on?'<s>'+done+s+'</s>':s)+'</li>').join('')+'</ul>':'')+'</div></li>').join('');
  const [gt,gn,gof,unit] = b.goal;
  const routines = b.routines.map(([t,cycle,on,paused])=>'<li>'+check(on)+'<span>'+(on?'<span class="hpSr">Concluída: </span>':'')+t+
    '<small>'+cycle+' · '+(paused?'pausada, histórico guardado':on?'feita '+cycles[cycle][0]:'em aberto '+cycles[cycle][1])+'</small></span></li>').join('');
  const medidas = medidasEmMetros(b.pinMeasures);
  const pin = medidas.length
    ? '<p class="hpPinPreview"><span class="hpPinLabel">Fixado · '+b.pin+'</span><span class="hpPinValue">'+
        medidas.map(m=>'<span>'+m+'</span>').join(' · ')+'</span></p>'
    : '<p class="hpPinRow"><span class="hpTag">Fixado</span> '+b.pin+'</p>';
  return '<header class="hpAnatomyHead">'+seal(b.key)+'<div><h3>'+b.name+'</h3><p>'+b.intro+'</p></div>'+
      pin+'</header>'+
    '<div class="hpPillars">'+
      '<section class="hpPillar" aria-label="Tarefas e subtarefas"><h4>'+icon('list-todo')+'<span>Tarefas e subtarefas</span><span class="hpModes" aria-hidden="true"><span class="on">Lista</span><span>Colunas</span></span></h4>'+
        '<ul class="hpTasks">'+tasks+'</ul>'+
        '<p class="hpNote">Veja em Lista ou em Colunas, com prazos, filtros e ordenação. Mova uma tarefa para outro quadro ou escolha-a para hoje.</p></section>'+
      '<section class="hpPillar" aria-label="Metas"><h4>'+icon('target')+'<span>Metas</span></h4>'+
        '<div class="hpGoal"><p>'+gt+'</p>'+bar(gn,gof)+'<p class="hpMeasure">'+gn+' de '+gof+' '+unit+'</p></div>'+
        '<p class="hpNote">Cada meta conta na unidade que faz sentido para ela: páginas, aulas, gavetas, cartas.</p></section>'+
      '<section class="hpPillar" aria-label="Rotinas"><h4>'+icon('repeat-2')+'<span>Rotinas</span></h4><ul class="hpRoutines">'+routines+'</ul>'+
        '<p class="hpNote">Ciclos do calendário: dia, semana ou mês. Pause e retome quando precisar; o histórico continua lá.</p></section>'+
      '<section class="hpPillar" aria-label="Notas, Fixados e Vínculos"><h4>'+icon('pen-line')+'<span>Notas, Fixados e Vínculos</span></h4>'+
        '<blockquote class="hpNoteCard"><strong>'+b.note[0]+'</strong><p>'+b.note[1]+'</p><span class="hpTag">Vinculada a · '+b.link+'</span></blockquote>'+
        '<p class="hpNote">Escreva em notas com rascunho guardado na aba, fixe atalhos no topo do quadro e ligue notas, tarefas e metas entre si.</p></section>'+
    '</div>';
}

function cadernoSection() {
  const tabs = tabOrder.map((key,i)=>{const b=quadros.find(q=>q.key===key);
    return '<button type="button" role="tab" class="hpTab" id="hp-aba-'+key+'" data-quadro="'+key+'" aria-controls="hp-painel-quadro" aria-selected="'+(i===0)+'" tabindex="'+(i===0?0:-1)+'"><span class="hpDot plate-'+key+'" aria-hidden="true"></span>'+b.name+'</button>';}).join('');
  return '<section class="hpSection" id="caderno" aria-labelledby="quadros-titulo"><div class="frame">'+
    sectionLead('01','Quadros','quadros-titulo','Um quadro para cada parte da vida, com tudo no mesmo lugar.',
      'Há cinco sugestões de quadros. Escolha quais usar ou crie os seus, do zero ou a partir de um modelo. Escolha um abaixo e veja tarefas, metas, rotinas e notas convivendo na mesma página.')+
    '<div class="hpTabs" role="tablist" aria-label="Quadros de exemplo">'+tabs+'</div>'+
    '<div class="hpPlate hpAnatomy" id="hp-painel-quadro" role="tabpanel" tabindex="0" aria-labelledby="hp-aba-house">'+boardPanel(quadros[0])+'</div>'+
    '<p class="hpFootnote">Os dados desta demonstração são fictícios. Você decide quais quadros levar para o seu caderno.</p>'+
  '</div></section>';
}

function vista(iconHtml, title, copy, specimen) {
  return '<article class="hpPlate hpVista"><h3>'+iconHtml+'<span>'+title+'</span></h3><div class="hpSpecimen" aria-hidden="true">'+specimen+'</div><p>'+copy+'</p></article>';
}
function month() {
  // Dezembro de 2026 começa numa terça-feira.
  const marks = {4:1,11:1,17:2,19:1,23:1,30:1};
  let cells = '<span></span><span></span>';
  for (let d=1; d<=31; d++) cells += '<span class="'+(d===17?'today':'')+'">'+d+(marks[d]?'<i></i>':'')+'</span>';
  return '<div class="hpMonth"><p>Dezembro</p><div class="hpWeek">'+['D','S','T','Q','Q','S','S'].map(x=>'<span>'+x+'</span>').join('')+'</div><div class="hpDays">'+cells+'</div></div>';
}
function vistasSection() {
  return '<section class="hpSection" id="vistas" aria-labelledby="diaadia-titulo"><div class="frame">'+
    sectionLead('02','Dia a dia','diaadia-titulo','Quatro vistas para conduzir o dia sem tirar nada do lugar.',
      'Foco, Calendário, Buscar e Revisão reúnem o que está espalhado pelos quadros. Cada item continua no quadro de origem.')+
    '<div class="hpVistas">'+
      vista(icon('sun'),'Foco',
        'Em Hoje ou nos Próximos 7 dias, escolha o que fazer. As Escolhidas para hoje ficam neste navegador, e cada dispositivo pode ter a sua seleção. O que vence hoje aparece junto; datas anteriores ficam recolhidas, sem alarme.',
        '<p class="hpSeg"><span class="on">Hoje</span><span>Próximos 7 dias</span></p>'+
        '<p class="hpSpecHead">Escolhidas para hoje</p><p class="hpLine">'+check(false)+'Organizar a despensa<em>Casa</em></p><p class="hpLine">'+check(true)+'<s>Caminhar meia hora</s><em>Vida pessoal</em></p>'+
        '<p class="hpSpecHead">Vencem hoje</p><p class="hpLine">'+check(false)+'Responder à proposta do fornecedor<em>Trabalho</em></p>'+
        '<p class="hpFold">'+icon('chevron-right',16)+'Datas anteriores · 2</p>')+
      vista(icon('calendar-days'),'Calendário',
        'Uma folha do mês e a agenda do dia reúnem os prazos de tarefas e metas de todos os quadros.',
        '<div class="hpCal">'+month()+'<div class="hpAgenda"><p class="hpSpecHead">Quinta, 17</p><p><b>Tarefa · Casa</b>Trocar o filtro da torneira</p><p><b>Tarefa · Amigos</b>Devolver o livro emprestado</p><p><b>Meta · Trabalho</b>Curso de planilhas</p></div></div>')+
      vista(searchIcon,'Buscar',
        'Resultados enquanto você digita, em quadros, tarefas, subtarefas, metas, rotinas e trechos de notas. Recorte por quadro e por tipo.',
        '<p class="hpField">'+searchIcon+'estante</p><p class="hpFilters"><span>Quadro · Todos</span><span>Tipo · Todos</span></p>'+
        '<p class="hpLine"><b>Meta</b><span>Montar a <mark>estante</mark> da sala</span><em>Casa</em></p><p class="hpLine"><b>Nota</b><span>“…e a <mark>estante</mark> baixa perto da janela.”</span><em>Casa</em></p><p class="hpLine"><b>Tarefa</b><span>Comprar suportes para a <mark>estante</mark></span><em>Casa</em></p>')+
      vista(icon('scroll-text'),'Revisão',
        'Um balanço calmo de cada quadro: prazos que passaram, próximos dias, itens sem data, metas e o histórico das rotinas. A reflexão que você escreve vira uma nota no próprio quadro.',
        '<p class="hpSpecHead">Revisão do quadro · Casa</p><p class="hpCounts"><span><b>1</b>prazo anterior</span><span><b>3</b>próximos dias</span><span><b>4</b>sem data</span></p>'+
        '<p class="hpLine">Regar as plantas<em class="hpHistory"><i class="on"></i><i class="on"></i><i></i><i class="on"></i></em></p>'+
        '<p class="hpReflect">'+icon('pen-line',16)+'Escrever reflexão</p>')+
    '</div></div></section>';
}

function atelieSection() {
  const fase = (f,i)=>'<label class="hpChoice"><input type="radio" name="hp-fase" value="'+i+'"'+(i===4?' checked':'')+'><span>'+(i+1)+' · '+f[0]+'</span></label>';
  const paleta = ([key,label])=>'<label class="hpChoice"><input type="radio" name="hp-paleta" value="'+key+'"'+(key==='musgo'?' checked':'')+'><span><i class="hpSwatch sw-'+key+'" aria-hidden="true"></i>'+label+'</span></label>';
  return '<section class="hpSection hpWall" id="atelie" aria-labelledby="atelie-titulo"><div class="frame">'+
    sectionLead('03','Ateliê','atelie-titulo','O que você conclui vira, aos poucos, uma pintura.',
      'No Meu Quadrinho, uma janela para as serras ganha forma em cinco fases, com 16 pinceladas. Mude a fase e a paleta para ver como ela evolui.')+
    '<div class="hpStudio">'+
      '<figure class="hpEasel"><div class="hpFrame hpFrameLarge" id="hp-arte"></div>'+
        '<figcaption><p class="hpPhase" id="hp-fase-nome"></p><p class="hpPhaseText" id="hp-fase-texto"></p><span id="hp-fase-barra"></span><p class="hpMeasure" id="hp-fase-pinceladas"></p></figcaption></figure>'+
      '<div class="hpControls">'+
        '<fieldset><legend>Fase</legend><div class="hpChoices hpPhases">'+fases.map(fase).join('')+'</div></fieldset>'+
        '<fieldset><legend>Paleta</legend><div class="hpChoices">'+paletas.map(paleta).join('')+'</div></fieldset>'+
        '<p class="hpSr" id="hp-anuncio" role="status" aria-live="polite"></p>'+
      '</div>'+
    '</div>'+
    '<div class="hpTrio">'+
      '<article class="hpPlate hpCard"><h3>'+icon('leaf')+'<span>Sem sequências, sem perda</span></h3><p>Até duas pinceladas por dia, uma por tipo: concluir tarefas ou subtarefas, marcar uma rotina ou avançar numa meta. Se você ficar dias ou semanas fora, a pintura espera exatamente onde parou.</p></article>'+
      '<article class="hpPlate hpCard"><h3>'+icon('book-open')+'<span>Diário da pintura e Galeria</span></h3><p>O Diário da pintura registra cada pincelada: o gesto, a data e o quadro de origem. Obras completas vão para a Galeria particular, com um nome que você pode mudar e vista ampliada.</p></article>'+
      '<article class="hpPlate hpCard"><h3>'+icon('palette')+'<span>Pinturas por IA, se você quiser <span class="hpTag">Em teste</span></span></h3><p>Escolha um tema curto, a paleta e a intensidade. A capa de um quadro vira uma gravura de traço fino sobre fundo pastel; o Meu Quadrinho ganha uma pintura em guache e nanquim que se revela nas cinco fases, sem adiantar o final. Há um limite diário de prévias por conta, e a IA recebe só o tema (na capa, o nome do quadro se o campo ficar em branco), nunca tarefas, metas, rotinas, notas ou o Diário.</p></article>'+
    '</div></div></section>';
}

function privacidadeSection() {
  const card = (ic,title,copy)=>'<article class="hpPlate hpCard"><h3>'+icon(ic)+'<span>'+title+'</span></h3><p>'+copy+'</p></article>';
  const medal = q=>'<li>'+seal(q.key,'hpMedal')+'<span>'+q.name+'</span></li>';
  return '<section class="hpSection" id="privacidade" aria-labelledby="contaedados-titulo"><div class="frame">'+
    sectionLead('04','Conta e dados','contaedados-titulo','Entra pouco, sai quando você quiser.',
      'O Entrequadros pede só o que precisa para abrir seu caderno. Você pode levar uma cópia do caderno e do histórico das pinturas.')+
    '<div class="hpQuad">'+
      card('circle-user-round','Entrada com Google, só o necessário','Seu nome e seu e-mail abrem a conta. Nada de acesso ao Gmail ou ao Drive.')+
      card('download','Cópias em JSON','Exporte o caderno e, separadamente, uma cópia assinada do histórico das pinturas e do Diário. As imagens geradas com IA ficam fora das duas cópias.')+
      card('info','O que é pessoal fica com você','Tarefas, metas, rotinas, notas e o Diário da pintura nunca são enviados a modelos de IA.')+
      card('moon','Qualquer tela, claro ou escuro','Computador ou celular, com barra inferior no app. Teclado do começo ao fim, tema claro ou escuro, contraste confortável e respeito a quem prefere menos movimento.')+
    '</div>'+
    '<div class="hpPlate hpInvite"><ul class="hpMedals" aria-label="Cinco sugestões de quadros">'+['bed','house','cups','leaf','lamp'].map(k=>medal(quadros.find(q=>q.key===k))).join('')+'</ul>'+
      '<h2>Escolha os quadros que fazem sentido para você.</h2>'+
      '<div class="actions"><a class="btn strong" href="/quadros">Abrir meus quadros '+arrow+'</a><a class="btn subtle" href="/entrar">Entrar com Google</a></div></div>'+
  '</div></section>';
}

export function homeMarkup() {
  return '<main class="hpPage" id="principal" tabindex="-1">'+
    '<section class="hpOpening" aria-labelledby="hp-titulo"><div class="frame">'+
      '<div class="hpIntro"><p class="hpEyebrow">Caderno · Ateliê</p>'+
      '<h1 id="hp-titulo">Cada parte da vida num <em>quadro</em>.</h1>'+
      '<p class="hpLede">Organize seu dia em quadros. Veja a pintura ganhar forma.</p></div>'+
      demoSheet()+
      '<div class="actions"><a class="btn strong" href="/quadros">Abrir meu caderno '+arrow+'</a><a class="btn subtle" href="#caderno">Explorar funcionalidades</a></div>'+
      '<nav class="hpShortcuts" aria-label="Conheça o site"><a href="#atelie">Demonstração do Ateliê</a><a href="#privacidade">Privacidade e dados</a></nav>'+
    '</div></section>'+
    cadernoSection()+vistasSection()+atelieSection()+privacidadeSection()+
  '</main>';
}

function selectTab(root, tab, focus) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  if (!tab || tab.getAttribute('aria-selected')==='true') {if(focus)tab?.focus();return;}
  for (const t of tabs) {const on=t===tab;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;}
  const panel = root.querySelector('#hp-painel-quadro');
  const b = quadros.find(q=>q.key===tab.dataset.quadro);
  panel.innerHTML = boardPanel(b);
  panel.setAttribute('aria-labelledby',tab.id);
  if (focus) tab.focus();
}

function paintStudio(root, announce) {
  const stage = Number(root.querySelector('input[name="hp-fase"]:checked')?.value ?? 4);
  const key = root.querySelector('input[name="hp-paleta"]:checked')?.value || 'musgo';
  const [name,points,text] = fases[stage];
  const label = paletas.find(p=>p[0]===key)[1];
  root.querySelector('#hp-arte').innerHTML = window.quadrinhoArt(stage,key);
  root.querySelector('#hp-fase-nome').textContent = 'Fase '+(stage+1)+' de 5 · '+name;
  root.querySelector('#hp-fase-texto').textContent = text;
  root.querySelector('#hp-fase-barra').innerHTML = bar(points,16);
  root.querySelector('#hp-fase-pinceladas').textContent = points+' de 16 pinceladas · paleta '+label;
  if (announce) root.querySelector('#hp-anuncio').textContent = 'Fase '+(stage+1)+' de 5, '+name+', paleta '+label+', '+points+' de 16 pinceladas.';
}

export function mountHome(root) {
  if (!root) return;
  paintStudio(root,false);
  mountDemo(root);
  root.addEventListener('click', event=>{
    const tab = event.target.closest('[role="tab"]');
    if (tab && root.contains(tab)) selectTab(root,tab,false);
  });
  root.addEventListener('keydown', event=>{
    const tab = event.target.closest?.('[role="tab"]');
    if (!tab) return;
    const tabs = [...root.querySelectorAll('[role="tab"]')], i = tabs.indexOf(tab);
    const next = {ArrowRight:tabs[(i+1)%tabs.length],ArrowLeft:tabs[(i-1+tabs.length)%tabs.length],Home:tabs[0],End:tabs[tabs.length-1]}[event.key];
    if (!next) return;
    event.preventDefault();
    selectTab(root,next,true);
  });
  root.addEventListener('change', event=>{
    if (event.target.name==='hp-fase' || event.target.name==='hp-paleta') paintStudio(root,true);
  });
  // Um endereço com âncora (/#atelie) chega antes do conteúdo existir; leve a pessoa à seção pedida.
  const target = location.hash.length>1 && root.querySelector('#'+CSS.escape(location.hash.slice(1)));
  if (target) requestAnimationFrame(()=>target.scrollIntoView());
}
