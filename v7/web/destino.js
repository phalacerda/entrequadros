// Somente rotas desta aplicação podem ser retomadas no callback. Não persistir códigos OAuth.
const known = new Set(['/quadrinho','/diario','/galeria','/quadros','/foco','/conta']);
const slot = 'eq.v7.destino.login';
const id = /^[a-zA-Z0-9_-]{1,128}$/;
export function calendarMonthLength(year,month) {
  if(month===2)return year%4===0 && (year%100!==0 || year%400===0)?29:28;
  return [4,6,9,11].includes(month)?30:31;
}
function calendarDateParam(params) {
  const values=params.getAll('dia');
  if(values.length!==1 || !/^\d{4}-\d{2}-\d{2}$/.test(values[0]))return null;
  const [year,month,day]=values[0].split('-').map(Number);
  return year>=1 && month>=1 && month<=12 && day>=1 && day<=calendarMonthLength(year,month)?values[0]:null;
}
export function editorPath(path) { return path==='/quadros'||path==='/foco'; }
export function focusHref(period) { return period==='proximos'?'/foco?periodo=proximos':'/foco'; }
export function privatePath(path) { return known.has(path.replace(/\/+$/, '')); }
export function safeDestination(value) {
  if(typeof value!=='string'||value.length>1000)return '/quadros';
  let url;
  try{url=new URL(value,location.origin);}catch{return '/quadros';}
  const path=url.pathname.replace(/\/+$/, '');
  if(url.origin!==location.origin||url.username||url.password||!known.has(path))return '/quadros';
  if(path==='/foco'||(path==='/quadros'&&url.searchParams.get('visao')==='foco')){
    const periods=url.searchParams.getAll('periodo');
    return focusHref(periods.length===1?periods[0]:null);
  }
  const clean=new URLSearchParams();
  if(path==='/quadros'){
    const view=url.searchParams.get('visao');
    if(view==='revisao'){
      const boards=url.searchParams.getAll('quadro');
      if(boards.length===1&&id.test(boards[0])){clean.set('visao','revisao');clean.set('quadro',boards[0]);}
    }else if(['calendario','busca'].includes(view)){
      clean.set('visao',view);
      if(view==='calendario'){
        const day=calendarDateParam(url.searchParams);
        if(day)clean.set('dia',day);
      }
      const board=url.searchParams.get('quadro');
      if(view==='busca'&&board&&id.test(board))clean.set('quadro',board);
    }
    else for(const name of ['quadro','item','subtarefa']){
      const v=url.searchParams.get(name);
      if(v&&id.test(v)&&(name==='quadro'||clean.has(name==='subtarefa'?'item':'quadro')))clean.set(name,v);
    }
  }
  if(path==='/conta'&&url.searchParams.get('secao')==='plano')clean.set('secao','plano');
  if(path==='/quadrinho'&&url.searchParams.get('renomear')==='1')clean.set('renomear','1');
  return path+(clean.size?'?'+clean:'');
}
export function rememberDestination(identity) {
  try {
    const path=safeDestination(location.pathname+location.search);
    const previous=JSON.parse(sessionStorage.getItem(slot)||'null');
    const same=previous?.path===path||(typeof previous?.path==='string'&&previous.path.startsWith('/quadros?visao=foco')&&safeDestination(previous.path)===path);
    const owner=identity||(same?previous.identity:null)||null;
    sessionStorage.setItem(slot,JSON.stringify({path,identity:owner}));
  }catch{}
}
export function takeDestination(identity) {
  try {
    const raw=sessionStorage.getItem(slot);
    sessionStorage.removeItem(slot);
    const stored=raw&&JSON.parse(raw);
    if(stored&&(!stored.identity||stored.identity===identity))return safeDestination(stored.path);
  }catch{}
  return '/quadros';
}
export function forgetDestination(){try{sessionStorage.removeItem(slot);}catch{}}
