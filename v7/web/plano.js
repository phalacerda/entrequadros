// Hipóteses editoriais; esta projeção não concede ou limita acesso.
export function usage(snapshot,day){
  const s=snapshot||{boards:[],items:[],routines:[]};
  const boards=new Set(s.boards.filter(b=>!s.arquivo?.quadros.includes(b.id)).map(b=>b.id));
  const items=s.items.filter(i=>boards.has(i.boardId));
  const routines=s.routines.filter(r=>boards.has(r.boardId));
  const activeRoutineCount=day?routines.filter(r=>{
    if(r.createdDay>day)return false;
    return r.changes.filter(c=>c.day<=day).at(-1)?.state==='active';
  }).length:routines.length?null:0;
  return [['quadros','Quadros ativos',boards.size,3],['tarefas','Tarefas abertas',items.filter(i=>i.type==='task'&&!i.done).length,20],
    ['metas','Metas ativas',items.filter(i=>i.type==='goal'&&i.current<i.target).length,5],
    ['rotinas','Rotinas ativas',activeRoutineCount,5],['notas','Notas em uso',items.filter(i=>i.type==='note'&&!s.arquivo?.notas.includes(i.id)).length,30]];
}

export function mountPlan(panel,snapshot,day){
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
  const page=el('section');page.className='accountPage';const back=el('a','Minha conta');back.href='/conta';
  const h=el('h1','Plano e uso');h.tabIndex=-1;
  page.append(back,h,el('p','Você está no piloto. Seu acesso continua como está, sem cobrança e sem limites de organização ativos.'));
  const section=el('section');section.className='accountSection';section.append(el('h2','Uso do caderno'),el('p','Contagem desta leitura, somada entre os quadros em uso. As referências ao lado são propostas para um futuro plano gratuito.'));
  const list=el('table');list.className='planUsage';list.setAttribute('aria-label','Uso atual e referências propostas');
  const head=list.createTHead().insertRow();
  for(const label of ['Categoria','Em uso','Proposta']){const h=el('th',label);h.scope='col';head.append(h)}
  const body=list.createTBody();
  for(const [key,label,amount,reference] of usage(snapshot,day)){
    const row=body.insertRow(),name=el('th',label);name.scope='row';
    const value=el('td',amount===null?'Data indisponível':String(amount));value.id='usage-'+key;
    row.append(name,value,el('td',String(reference)));
  }
  section.append(list,el('p','Itens de quadros guardados ficam fora da contagem. Uma nota guardada individualmente também fica de fora. Mover entre quadros em uso mantém o total. Subtarefas não ocupam vaga de tarefa.'));
  const price=el('section');price.className='accountSection';price.append(el('h2','Uma proposta de plano'),el('p','Completo · hipótese de R$ 9,90 por mês, com organização sem os limites propostos. Não há assinatura disponível neste piloto.'));
  page.append(section,price);panel.replaceChildren(page);
}
