import './arte.js';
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
const button=(label,action,style='subtle')=>`<button type="button" class="btn ${style}" data-step-action="${action}">${esc(label)}</button>`;
const chips=(names,action)=>names.map((name,i)=>button(name,action+i)).join('');
const radios=(legend,name,entries,value)=>`<fieldset><legend>${legend}</legend><div class="actions">${entries.map(([key,label])=>
  `<label><input type="radio" name="${name}" value="${key}" ${value===key?'checked':''}> ${label}</label>`).join('')}</div></fieldset>`;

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
    return `<p>Todos começam marcados. Deixe só os que quiser ou crie os seus no próximo passo.</p>
      <div class="paBoards">${standard.map((b,i)=>`<label class="plate-${defaults[i][1]}">
        <img src="/assets/${defaults[i][1]}.svg" alt=""><span><input type="checkbox" value="${i}" ${selected.has(b)?'checked':''}> ${b.name}</span>
      </label>`).join('')}</div>`;
  }
  function extra(){
    return `<p>Adicione uma sugestão ou dê um nome ao seu quadro.</p>
      <div class="actions">${chips(suggestions,'extra-')}</div>
      <form class="paCard" id="pa-extra">
        <label>Nome do quadro<input name="name" required maxlength="256"></label>
        <label>Descrição (opcional)<textarea name="description" maxlength="8192" rows="2"></textarea></label>
        <button class="btn subtle">Adicionar quadro</button>
      </form>
      <h2>Seus quadros</h2>
      <div id="pa-list"></div>`;
  }
  function list(){
    const entries=step===2?boards():items.filter(item=>item.boardId===boards()[active].id);
    get('#pa-list').innerHTML=entries.map(row=>{
      const label=row.name||row.title;
      const detail=row.type==='goal'?`Meta de ${row.target} ${row.unit}`:row.type==='task'?
        'Tarefa'+(row.date?' até '+row.date.split('-').reverse().join('/'):''):row.description;
      return `<div class="paRow"><span><strong>${esc(label)}</strong> ${esc(detail)}</span>
        ${standard.includes(row)?'':button('Remover','remove-'+row.id,'quiet')}</div>`;
    }).join('') || (step===2?'Escolha pelo menos um quadro para continuar.':'Ainda sem tarefas ou metas.');
    for(const btn of root.querySelectorAll('.paRow button')){
      btn.setAttribute('aria-label','Remover '+btn.closest('.paRow').querySelector('strong').textContent);
    }
  }
  function tasks(){
    return `<p>Escolha um quadro para adicionar tarefas e metas. Se preferir, deixe para depois.</p>
      <div role="tablist" aria-label="Quadros" class="actions">${boards().map((b,i)=>
        `<button class="btn subtle" role="tab" id="pa-tab-${i}" aria-controls="pa-panel" data-step-action="tab-${i}"
          aria-selected="${i===active}" tabindex="${i===active?0:-1}">${esc(b.name)}</button>`).join('')}</div>
      <section role="tabpanel" id="pa-panel" aria-labelledby="pa-tab-${active}">
        <div id="pa-list"></div>
        <div class="paForms">
          <form class="paCard" id="pa-task">
            <h2>Tarefa</h2>${button('Adicionar “'+idea()[0]+'”','task')}
            <label>Título da tarefa<input name="title" required maxlength="2048"></label>
            <label>Prazo (opcional)<input name="date" type="date" min="0001-01-01" max="9999-12-31"></label>
            <button class="btn subtle">Adicionar tarefa</button>
          </form>
          <form class="paCard" id="pa-goal">
            <h2>Meta</h2>${button('Adicionar “'+idea()[1]+' · '+idea()[2]+' '+idea()[3]+'”','goal')}
            <label>Título da meta<input name="title" required maxlength="2048"></label>
            <label>Alvo<input name="target" type="number" min="1" max="9007199254740991" required></label>
            <label>Unidade<input name="unit" placeholder="Ex.: páginas" required maxlength="256"></label>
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
    return `<div class="paForms">
      <div class="paCard">
        <div id="pa-art"></div>
        ${radios('Prévia das fases','phase',[0,1,2,3,4].map(i=>[i,'Fase '+(i+1)]),phase)}
        <p>Sua pintura começa na Fase 1, com 0 de 16 pinceladas. A prévia só mostra como ela vai se revelar.</p>
      </div>
      <form id="pa-paint" class="paCard">
        ${radios('Paleta','palette',[['musgo','Musgo'],['argila','Argila'],['ardosia','Ardósia']],palette)}
        <label>Nome da pintura<input name="title" required maxlength="120" value="${esc(title)}"></label>
        <div class="actions">${chips(titles,'title-')}</div>
      </form></div>
      <h2>Seu caderno</h2>
      <p>${boards().map(b=>esc(b.name)).join(' · ')}</p>
      <p>Quadros (${boards().length}) · Tarefas (${rows.filter(r=>r.type==='task').length}) · Metas (${rows.filter(r=>r.type==='goal').length})</p>`;
  }
  function preview(){get('#pa-art').innerHTML=window.quadrinhoArt(phase,palette);}
  function render(tab=false){
    root.innerHTML=`<p class="paStep">Passo ${step} de 4</p><h1 tabindex="-1">${headings[step-1]}</h1>
      ${[first,extra,tasks,last][step-1]()}
      <p role="alert" tabindex="-1"></p><p role="status"></p>
      <div class="actions">${step>1?button('Voltar','back','quiet'):''}
        ${step===4?'<button class="btn strong" form="pa-paint">Criar meu caderno</button>':button('Continuar','next','strong')}</div>`;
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
