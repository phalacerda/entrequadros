import './arte.js';
import './icones.js';
import {validateBackup} from './validation.js';

const defaults=[
  ['Casa','house',1],['Trabalho','lamp',4],['Vida pessoal','leaf',3],['Quarto','bed',0],['Amigos','cups',2]
];
const suggestions=['Estudos','Finanças','Viagens','Saúde','Projetos','Família'];
const titles=['Paisagem Imaginária de Minas','A Lua','A Noite Estrelada','Impressão, nascer do sol'];
const ideas=new Map([
  ['casa',['Fazer a lista de compras','Organizar a casa',3,'cômodos']],
  ['trabalho',['Revisar a agenda','Concluir o relatório',4,'seções']],
  ['vida pessoal',['Separar um livro','Ler mais',30,'páginas']],
  ['quarto',['Trocar a roupa de cama','Arrumar o armário',4,'gavetas']],
  ['amigos',['Marcar um café','Rever amigos',2,'encontros']],
  ['estudos',['Escolher um curso','Estudar',5,'aulas']],
  ['financas',['Conferir o extrato','Guardar dinheiro',100,'reais']],
  ['viagens',['Pesquisar destinos','Planejar o roteiro',3,'passeios']],
  ['saude',['Agendar consulta','Caminhar',4,'dias']],
  ['projetos',['Definir prioridades','Terminar o projeto',3,'etapas']],
  ['familia',['Combinar um almoço','Organizar o álbum',20,'fotos']]
]);
const normal=s=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const board=(name,order,description='')=>({id:crypto.randomUUID(),name,order,description,rev:1});
const headings=['Quais quadros combinam com sua vida?','Quer criar outros quadros?','Por onde quer começar?','Seu primeiro Quadrinho'];
const leads=[
  'Todos começam marcados. Deixe só os que combinam com você. No próximo passo, dá para criar outros.',
  'Use uma sugestão ou dê nome a um quadro seu. Se os quadros escolhidos bastarem, é só continuar.',
  'Escolha um quadro e deixe uma tarefa ou uma meta para começar. Se preferir, deixe para depois.',
  'A pintura se revela aos poucos, conforme você conclui tarefas e avança metas. Escolha a paleta e o nome.'
];
const stages=['Quadros','Outros quadros','Tarefas e metas','Quadrinho'];
const about=['Compras, contas e consertos','Prazos, reuniões e entregas','Leituras, saúde e planos seus','Arrumação e descanso','Encontros e pessoas queridas'];
// Ícones decorativos (aria-hidden): não entram no nome acessível dos botões.
const icon=(name,size=16)=>window.qIcon(name,size);
const button=(label,action,style='subtle',before='',after='')=>`<button type="button" class="btn ${style}" data-step-action="${action}">${before}${esc(label)}${after}</button>`;
const chips=(names,action,mark='')=>names.map((name,i)=>button(name,action+i,'paChip',mark)).join('');
const radios=(legend,name,entries,value,swatch=false)=>`<fieldset class="paChoices"><legend>${legend}</legend><div class="paPills">${entries.map(([key,label])=>
  `<label class="paPill"><input type="radio" name="${name}" value="${key}" ${value===key?'checked':''}><span>${swatch?`<i class="paSwatch sw-${key}" aria-hidden="true"></i>`:''}${label}</span></label>`).join('')}</div></fieldset>`;

export function mountOnboarding(root,{save,complete}){
  const standard=defaults.map(([name,,order])=>board(name,order));
  const selected=new Set(standard);
  const extras=[],items=[];
  const boards=()=>[...standard.filter(b=>selected.has(b)),...extras];
  function currentItems(){
    const ids=new Set(boards().map(b=>b.id));
    return items.filter(item=>ids.has(item.boardId));
  }
  let step=1,active=0,phase=0,palette='musgo',title=titles[0],pending=null,saving=false;
  const get=selector=>root.querySelector(selector);
  function error(message,field){
    const alert=get('[role=alert]');
    alert.textContent=message;
    (field||alert).focus();
  }
  function first(){
    // A placa inteira é o rótulo; o nome acessível fica exatamente o nome do quadro (aria-label)
    // e a frase de apoio entra só como descrição.
    return `<div class="paBoards">${standard.map((b,i)=>`<label class="paTile plate-${defaults[i][1]}">
        <span class="paSeal"><img src="/assets/${defaults[i][1]}.svg" alt=""></span>
        <span class="paTileName"><input type="checkbox" value="${i}" aria-label="${b.name}" aria-describedby="pa-about-${i}" ${selected.has(b)?'checked':''}>${b.name}</span>
        <span class="paAbout" id="pa-about-${i}">${about[i]}</span>
      </label>`).join('')}</div>`;
  }
  function extra(){
    return `<div class="paSplit">
      <div class="paCompose">
        <p class="paKicker" id="pa-suggest">Sugestões rápidas</p>
        <div class="paChips" role="group" aria-labelledby="pa-suggest">${chips(suggestions,'extra-',`<span class="paChipMark" aria-hidden="true">${icon('plus')}${icon('check')}</span>`)}</div>
        <form class="paCard" id="pa-extra">
          <h2 class="paCardTitle">Criar um quadro</h2>
          <label>Nome do quadro<input name="name" required maxlength="256"></label>
          <label>Descrição <span class="paOpt">(opcional)</span><textarea name="description" maxlength="8192" rows="2"></textarea></label>
          <button class="btn subtle">Adicionar quadro</button>
        </form>
      </div>
      <section class="paShelf" aria-labelledby="pa-shelf">
        <h2 id="pa-shelf" class="paCardTitle">Seus quadros</h2>
        <div id="pa-list"></div>
      </section></div>`;
  }
  function list(){
    const entries=step===2?boards():items.filter(item=>item.boardId===boards()[active].id);
    get('#pa-list').innerHTML=entries.map(row=>{
      const label=row.name||row.title;
      const detail=row.type==='goal'?`Alvo: ${row.target} ${row.unit}`:row.type==='task'?
        (row.date?'Prazo: '+row.date.split('-').reverse().join('/'):'Sem prazo'):row.description;
      const kind=row.type==='goal'?'Meta':row.type==='task'?'Tarefa':standard.includes(row)?'Padrão':'Novo';
      const mark=row.type?`<span class="paKind" aria-hidden="true">${icon(row.type==='goal'?'target':'list-todo',18)}</span>`:'';
      return `<div class="paRow paRow-${row.type||(standard.includes(row)?'padrao':'novo')}">${mark}<span class="paRowText"><strong>${esc(label)}</strong>
        <span class="paRowDetail">${row.type?`<span class="paTag">${kind}</span> `:''}${esc(detail)}</span></span>
        ${row.type?'':`<span class="paTag">${kind}</span>`}${standard.includes(row)?'':button('Remover','remove-'+row.id,'quiet paRemove')}</div>`;
    }).join('') || `<p class="paEmpty">${step===2?'Nenhum quadro escolhido. Volte e marque um quadro ou crie um aqui.':
      'Ainda sem tarefas ou metas neste quadro. Use uma sugestão ou escreva a sua.'}</p>`;
    if(step===2)root.querySelectorAll('.paChip').forEach((chip,i)=>
      chip.classList.toggle('isAdded',boards().some(b=>normal(b.name)===normal(suggestions[i]))));
    for(const btn of root.querySelectorAll('.paRow button')){
      btn.setAttribute('aria-label','Remover '+btn.closest('.paRow').querySelector('strong').textContent);
    }
  }
  function tasks(){
    const quick=(label,action)=>`<div class="paQuick"><p class="paKicker">Sugestão em 1 clique</p>
      ${button(label,action,'subtle paQuickBtn',icon('plus'))}</div><p class="paOr"><span>ou escreva a sua</span></p>`;
    return `<div role="tablist" aria-label="Quadros" class="paTabs">${boards().map((b,i)=>
        `<button class="btn paTab" role="tab" id="pa-tab-${i}" aria-controls="pa-panel" data-step-action="tab-${i}"
          aria-selected="${i===active}" tabindex="${i===active?0:-1}">${esc(b.name)}</button>`).join('')}</div>
      <section role="tabpanel" id="pa-panel" class="paPanel" aria-labelledby="pa-tab-${active}">
        <div class="paPanelHead"><p class="paKicker">No quadro</p><h2 class="paPanelTitle">${esc(boards()[active].name)}</h2></div>
        <div id="pa-list"></div>
        <div class="paForms">
          <form class="paCard" id="pa-task">
            <h3 class="paFormTitle">${icon('list-todo',20)}Tarefa</h3>${quick('Adicionar “'+idea()[0]+'”','task')}
            <label>Título da tarefa<input name="title" required maxlength="2048"></label>
            <label>Prazo <span class="paOpt">(opcional)</span><input name="date" type="date" min="0001-01-01" max="9999-12-31"></label>
            <button class="btn subtle">Adicionar tarefa</button>
          </form>
          <form class="paCard" id="pa-goal">
            <h3 class="paFormTitle">${icon('target',20)}Meta</h3>${quick('Adicionar “'+idea()[1]+' · '+idea()[2]+' '+idea()[3]+'”','goal')}
            <label>Título da meta<input name="title" required maxlength="2048"></label>
            <div class="paPair">
              <label>Alvo<input name="target" type="number" min="1" max="9007199254740991" required></label>
              <label>Unidade<input name="unit" placeholder="Ex.: páginas" required maxlength="256"></label>
            </div>
            <button class="btn subtle">Adicionar meta</button>
          </form>
        </div>
      </section>`;
  }
  function idea(){
    return ideas.get(normal(boards()[active].name))||['Definir o próximo passo','Avançar no plano',3,'etapas'];
  }
  function last(){
    const rows=currentItems();
    const stat=(label,n)=>`<div><dt>${label}</dt><dd>${n}</dd></div>`;
    return `<div class="paStudio">
      <section class="paCard paArtCard" aria-labelledby="pa-art-title">
        <h2 id="pa-art-title" class="paCardTitle">Como ela vai se revelar</h2>
        <figure class="paFrame"><div id="pa-art"></div><figcaption id="pa-art-cap" class="paArtCap"></figcaption></figure>
        ${radios('Prévia das fases','phase',[0,1,2,3,4].map(i=>[i,'Fase '+(i+1)]),phase)}
        <p class="paTruth">${icon('info',18)}<span><strong>Começa assim:</strong> sua pintura começa na Fase 1, com 0 de 16 pinceladas. A prévia só mostra como ela vai se revelar.</span></p>
      </section>
      <div class="paSide">
        <form id="pa-paint" class="paCard">
          <h2 class="paCardTitle">Sua pintura</h2>
          ${radios('Paleta','palette',[['musgo','Musgo'],['argila','Argila'],['ardosia','Ardósia']],palette,true)}
          <label>Nome da pintura<input name="title" required maxlength="120" value="${esc(title)}"></label>
          <div class="paChips" role="group" aria-label="Sugestões de nome">${chips(titles,'title-')}</div>
        </form>
        <section class="paCard paSummary" aria-labelledby="pa-summary">
          <h2 id="pa-summary" class="paCardTitle">Seu caderno</h2>
          <ul class="paBoardList">${boards().map(b=>`<li>${esc(b.name)}</li>`).join('')}</ul>
          <dl class="paStats">${stat('Quadros',boards().length)}${stat('Tarefas',rows.filter(r=>r.type==='task').length)}${stat('Metas',rows.filter(r=>r.type==='goal').length)}</dl>
        </section>
      </div></div>`;
  }
  function preview(){
    get('#pa-art').innerHTML=window.quadrinhoArt(phase,palette);
    const name=(get('#pa-art svg title')?.textContent||'').replace(/^[^.]*\.\s*/,'').replace(/\.$/,'');
    get('#pa-art-cap').textContent='Prévia · Fase '+(phase+1)+' de 5'+(name?' · '+name:'');
  }
  function render(tab=false){
    root.innerHTML=`<div class="paHead"><p class="paStep">Passo ${step} de 4</p>
      <ol class="paTrail" aria-label="Etapas do primeiro acesso">${stages.map((name,i)=>
        `<li class="${i+1<step?'isDone':i+1===step?'isNow':''}"${i+1===step?' aria-current="step"':''}><span>${name}</span></li>`).join('')}</ol>
      <h1 tabindex="-1">${headings[step-1]}</h1><p class="paLead">${leads[step-1]}</p></div>
      <div class="paBody paBody-${step}">${[first,extra,tasks,last][step-1]()}</div>
      <p role="alert" tabindex="-1"></p><p role="status"></p>
      <div class="actions paNav">${step>1?button('Voltar','back','quiet paBack',icon('chevron-left',18)):''}
        ${step===4?`<button class="btn strong" form="pa-paint">Criar meu caderno${icon('check',18)}</button>`:button('Continuar','next','strong',
          '',icon('arrow-right',18))}</div>`;
    if(step===2||step===3)list();
    if(step===4)preview();
    if(!tab)window.scrollTo(0,0);
    get(tab?'[aria-selected=true]':'h1').focus({preventScroll:!tab});
  }
  function addBoard(name,description=''){
    if(!name)return error('Escreva o nome do quadro.',get('[name=name]'));
    if(boards().some(b=>normal(b.name)===normal(name)))return error('Já existe um quadro com esse nome.',get('[name=name]'));
    if(boards().length>=128)return error('O caderno comporta até 128 quadros.');
    extras.push(board(name,5+extras.length,description));
    added(name);
    return true;
  }
  function addItem(type,title,fields){
    const form=get('#pa-'+type);
    if(!title)return error('Escreva um título.',form.elements.title);
    if(type==='goal'){
      if(!fields.unit)return error('Informe uma unidade.',form.elements.unit);
      if(!Number.isSafeInteger(fields.target)||fields.target<1)return error('Use um número inteiro positivo.',form.elements.target);
    }
    if(currentItems().length>=5000)return error('O caderno comporta até 5.000 itens.');
    const stamp=new Date().toISOString();
    items.push({id:crypto.randomUUID(),boardId:boards()[active].id,type,title,createdAt:stamp,updatedAt:stamp,...fields});
    added(title);
    return true;
  }
  function added(name){
    list();
    get('[role=status]').textContent='Adicionado ao caderno. '+name;
    get('[role=alert]').textContent='';
  }
  function draft(){
    const field=[...root.querySelectorAll('form input,textarea')].find(el=>el.value.trim()||el.validity.badInput);
    if(!field||step===4)return false;
    error('Adicione o que escreveu ou limpe os campos antes de continuar.',field);
    return true;
  }
  function switchTab(i){
    if(!draft()){active=i;render(true);}
  }
  root.addEventListener('keydown',e=>{
    if(e.target.role!=='tab')return;
    const n=boards().length;
    const target={ArrowRight:(active+1)%n,ArrowLeft:(active+n-1)%n,Home:0,End:n-1}[e.key];
    if(Number.isInteger(target)){e.preventDefault();switchTab(target);}
  });
  root.addEventListener('change',({target:el})=>{
    if(el.type==='checkbox'){
      const b=standard[Number(el.value)];
      if(el.checked && (boards().length>=128||extras.some(x=>normal(x.name)===normal(b.name)))){
        el.checked=false;
        return error('Remova o quadro extra de mesmo nome ou libere espaço no passo 2.',el);
      }
      if(el.checked)selected.add(b);else selected.delete(b);
      get('[role=alert]').textContent='';
    }
    if(el.name==='phase'){phase=Number(el.value);preview();}
    if(el.name==='palette'){palette=el.value;preview();}
  });
  root.addEventListener('input',e=>{if(step===4&&e.target.name==='title')title=e.target.value;});
  root.addEventListener('click',e=>{
    const ctl=e.target.closest('[data-step-action]');
    if(!ctl||saving)return;
    const [action,...parts]=ctl.dataset.stepAction.split('-');
    const key=parts.join('-');
    const i=Number(key);
    if(action==='next'||action==='back'){
      if(draft())return;
      if(action==='next'&&!boards().length&&step===2)return error('Adicione pelo menos um quadro.',get('[name=name]'));
      step+=action==='next'?1:-1;
      active=Math.min(active,Math.max(0,boards().length-1));
      render();
    }else if(action==='extra')addBoard(suggestions[i]);
    else if(action==='remove'){
      const collection=step===2?extras:items;
      const pos=collection.findIndex(x=>x.id===key);
      if(pos<0)return;
      collection.splice(pos,1);
      if(step===2){
        extras.forEach((x,i)=>{x.order=i+5;});
        for(let n=items.length-1;n>=0;n--)if(items[n].boardId===key)items.splice(n,1);
      }
      list();
      get('[role=status]').textContent='Removido do caderno.';
      (get('.paRow button')||get('form input')).focus();
    }else if(action==='tab')switchTab(i);
    else if(action==='task')addItem('task',idea()[0],{done:false,date:''});
    else if(action==='goal')addItem('goal',idea()[1],{current:0,target:idea()[2],unit:idea()[3]});
    else if(action==='title'){title=titles[i];get('[name=title]').value=title;}
  });
  root.addEventListener('submit',async e=>{
    e.preventDefault();
    if(saving)return;
    const form=e.target;
    const f=Object.fromEntries([...new FormData(form)].map(([key,v])=>[key,v.trim()]));
    if(step===2){if(addBoard(f.name,f.description))form.reset();return;}
    if(step===3){
      const ok=form.id==='pa-task'?addItem('task',f.title,{date:f.date,done:false}):
        addItem('goal',f.title,{current:0,target:Number(f.target),unit:f.unit});
      if(ok)form.reset();
      return;
    }
    if(!f.title)return error('Dê um nome à sua pintura.',form.elements.title);
    const snapshot={format:'entrequadros',version:4,boards:boards(),items:currentItems(),routines:[],routineChecks:[]};
    try{Object.assign(snapshot,validateBackup(snapshot));}
    catch(err){return error(err.message);}
    if(new Blob([JSON.stringify(snapshot)]).size>8*1024*1024)return error('O caderno ultrapassou 8 MB. Reduza o conteúdo.');
    const data={new_snapshot:snapshot,painting:{title:f.title,palette}};
    const signature=JSON.stringify(data);
    if(pending?.signature!==signature)pending={signature,id:crypto.randomUUID()};
    saving=true;
    get('[role=alert]').textContent='';
    get('[role=status]').textContent='Criando seu caderno…';
    const controls=root.querySelectorAll('button,input');
    controls.forEach(el=>el.disabled=true);
    try{
      await save({...data,operation_id:pending.id});
    }catch(err){
      saving=false;
      if(!root.isConnected)return;
      controls.forEach(el=>el.disabled=false);
      get('[role=status]').textContent='';
      error(err.code==='conflict'?'Esta conta já mudou. Recarregue a página para conferir o caderno.':
        err.code==='size'?'Reduza o conteúdo do caderno e tente novamente.':'Não foi possível confirmar a criação. Confira a conexão e tente novamente.');
      return;
    }
    if(root.isConnected)complete();
  });
  render();
}
