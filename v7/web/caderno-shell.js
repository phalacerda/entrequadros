import {mark,railArt} from './quadrinho.js';

const home=['/quadros','Visão geral','Início','layout-grid'];
const focus=['/foco','Foco','Foco','target'];
const calendar=['/quadros?visao=calendario','Calendário','Calendário','calendar-days'];
const atelier=['/quadrinho','Meu Quadrinho','Quadrinho','palette'];
const diary=['/diario','Diário da pintura','Diário','book-open'];
const gallery=['/galeria','Galeria','Galeria','images'];
const account=['/conta','Minha conta','Conta','circle-user-round'];
const search=['/quadros?visao=busca','Buscar no caderno','Buscar','search'];
const destinations=[home,focus,calendar,atelier,diary,gallery,account];
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hrefBoard=id=>'/quadros?'+new URLSearchParams({quadro:id});
const icon=(id,size=18)=>window.qIcon(id,size);
const navLink=([href,title,,symbol])=>'<a class="navLink" href="'+href+'">'+icon(symbol)+esc(title)+'</a>';

// A moldura e os três pontos de montagem pertencem à sessão admitida nesta aba.
export function mountCadernoShell(host){
  const root=document.createElement('div');root.className='q7App';
  const brand=mark()+'Entrequadros';
  const group=(name,rows,extra='')=>'<nav aria-label="'+name+'" class="navGroup"><div class="navLabel">'+name+'</div>'+rows.map(navLink).join('')+extra+'</nav>';
  const mobileLinks=[home,focus,calendar,atelier].map(([href,title,short,symbol])=>
    '<a class="mobileDest" href="'+href+'"'+(short==='Início'?' aria-label="Início · Visão geral"':'')+'>'+icon(symbol)+short+'</a>').join('');
  root.innerHTML='<div id="layout"><aside id="rail" aria-label="Barra lateral"><a class="brand railBrand" href="/quadros" aria-label="Entrequadros, Visão geral">'+brand+
    '</a><nav class="homeNavGroup" aria-label="Início">'+navLink(home)+'</nav>'+
    group('Caderno',[focus,calendar,search],'<div class="boardsNav"></div>')+'<div class="navBreak"></div>'+group('Ateliê',[atelier,diary,gallery])+
    '<div class="railBottom">'+railArt()+'<div class="railProfile">'+navLink(account)+'</div></div></aside>'+
    '<div id="shell"><header id="toolbar"><a class="brand mobileBrand" href="/quadros" aria-label="Entrequadros, Visão geral">'+mark()+
    '</a><nav class="toolbarLeft" aria-label="Caminho atual"></nav><div class="toolActions"><span class="date"></span><a class="iconbtn" id="rename-painting" href="/quadrinho?renomear=1" aria-label="Renomear pintura" title="Renomear pintura" hidden>'+icon('pen-line',16)+
    '</a><button type="button" class="iconbtn" data-act="tema" aria-label="Alternar tema claro ou escuro" title="Alternar tema"></button></div></header>'+
    '<main id="principal" tabindex="-1"><p id="workspace-status" role="status"></p><div id="route-panel"></div><div id="book-panel" hidden></div></main></div></div>'+
    '<nav id="mobileNav" aria-label="Destinos">'+mobileLinks+
    '<button class="mobileDest" type="button" id="moreDest" aria-haspopup="dialog" aria-expanded="false" aria-controls="mobileMenu">'+icon('menu')+'Mais</button>'+
    '<dialog id="mobileMenu" aria-labelledby="mobileMenuTitle"><div class="moreHeader"><h2 id="mobileMenuTitle">Mais destinos</h2><button type="button" class="iconbtn" id="closeMobileMenu" aria-label="Fechar menu">'+icon('x')+'</button></div>'+
    '<div class="moreLinks">'+[search,diary,gallery,account].map(navLink).join('')+'</div>'+
    '<section class="moreBoards" hidden><h3>Meus quadros</h3><div class="mobileBoards"></div></section></dialog></nav>';
  host.replaceChildren(root);
  const el=s=>root.querySelector(s);
  const panel=el('#route-panel'),book=el('#book-panel'),banner=el('#workspace-status'),crumb=el('.toolbarLeft'),list=el('.boardsNav');
  const more=el('#moreDest'),menu=el('#mobileMenu'),mobileList=el('.mobileBoards');
  const phone=window.matchMedia('(max-width:820px)');
  function closeMenu(){if(menu.open)menu.close();}
  more.onclick=()=>{menu.showModal();more.setAttribute('aria-expanded','true');el('#closeMobileMenu').focus();};
  el('#closeMobileMenu').onclick=closeMenu;
  menu.addEventListener('close',()=>more.setAttribute('aria-expanded',String(menu.open)));
  menu.addEventListener('click',e=>{if(e.target.closest('a[href]')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)closeMenu();});
  function resized(){
    if(phone.matches||!menu.open)return;
    const link=menu.contains(document.activeElement)?document.activeElement.closest('a[href]'):null;
    const destination=link?.getAttribute('href');
    closeMenu();
    const equivalent=[...root.querySelectorAll('#rail .navLink')].find(a=>a.getAttribute('href')===destination);
    (equivalent||el('#rail [aria-current]')||el('.homeNavGroup a')).focus({preventScroll:true});
  }
  phone.addEventListener('change',resized);
  let href='',detailTitle='',boards=[],rename=false,previousBoards=null;
  let preference='sistema';try{preference=localStorage.getItem('eq:v7:appearance')||preference;}catch{}
  const system=window.matchMedia('(prefers-color-scheme: dark)');
  function theme(){
    root.dataset.theme=['dark','light'].includes(preference)?preference:(system.matches?'dark':'light');
    const ctl=el('[data-act=tema]');ctl.innerHTML=icon(root.dataset.theme==='dark'?'sun':'moon',16);
    el('#workspace')?.contentWindow?.postMessage({type:'eq-theme',theme:root.dataset.theme},location.origin);
  }
  el('[data-act=tema]').onclick=()=>{preference=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('eq:v7:appearance',preference);}catch{}theme();};
  function storageTheme(e){if(e.key==='eq:v7:appearance'){preference=e.newValue||'sistema';theme();}}
  system.addEventListener('change',theme);window.addEventListener('storage',storageTheme);theme();
  function paintNav(){
    const url=new URL(href||home[0],location.origin),inBook=url.pathname===home[0];
    const id=inBook?url.searchParams.get('quadro'):null;
    const board=boards.find(b=>b.id===id);
    const view=inBook?url.searchParams.get('visao'):null;
    const isFocus=url.pathname===focus[0]||view==='foco';
    const section=isFocus?focus:view==='calendario'?calendar:destinations.find(r=>r[0]===url.pathname)||home;
    const title=isFocus?'Foco':detailTitle||(view==='revisao'?'Revisão do quadro':view==='busca'?'Buscar':id?(board?.name||'Quadro'):section[1]);
    const parts=[['Entrequadros',home[0]]];
    if(board && (view==='revisao'||view==='busca'||url.searchParams.has('item')))parts.push([board.name,hrefBoard(board.id)]);
    const html=parts.map(([n,h])=>'<a href="'+esc(h)+'">'+esc(n)+'</a><span class="sep" aria-hidden="true">/</span>').join('')+
      '<strong aria-current="page">'+esc(title)+'</strong>';
    if(crumb.innerHTML!==html)crumb.innerHTML=html;
    let inMore=false;
    for(const a of root.querySelectorAll('#rail .navLink,#mobileNav a')){
      const dest=a.getAttribute('href'),isBoardLink=Boolean(a.closest('.boardsNav,.mobileBoards'));
      const parentHome=!!board&&a.classList.contains('mobileDest')&&dest===home[0];
      if(a.classList.contains('mobileDest')&&dest===home[0]){
        a.lastChild.textContent=parentHome?'Quadros':'Início';
        a.setAttribute('aria-label',parentHome?'Quadros · '+board.name:'Início · Visão geral');
      }
      const active=parentHome|| (isBoardLink?Boolean(board&&dest===hrefBoard(id)):dest===search[0]?view==='busca'&&!board:!id&&dest===section[0]&&view!=='busca');
      const parentBoard=active&&isBoardLink&&(view||url.searchParams.has('item'));
      if(active){a.setAttribute('aria-current',parentBoard||parentHome?'location':'page');if(menu.contains(a)&&!board)inMore=true;}
      else a.removeAttribute('aria-current');
    }
    more.toggleAttribute('data-current-group',inMore);
    more.setAttribute('aria-label',inMore?'Mais destinos. Página atual: '+title:'Mais destinos');
    el('#rename-painting').hidden=!rename||url.pathname!=='/quadrinho';
    document.title=title+(view==='revisao'&&board?' · '+board.name:'')+' · Entrequadros';
  }
  function updateBoards(next){
    if(!Array.isArray(next))return;
    const valid=next.filter(b=>typeof b?.id==='string'&&typeof b?.name==='string').map(({id,name})=>({id,name}));
    const key=JSON.stringify(valid);if(key===previousBoards)return;previousBoards=key;boards=valid;
    const active=document.activeElement,container=mobileList.contains(active)?mobileList:list.contains(active)?list:null;
    const ref=container?active.getAttribute('href'):null;
    const links=boards.map((b,i)=>'<a class="navLink" href="'+esc(hrefBoard(b.id))+'"><i class="dot qDot'+i%5+'" aria-hidden="true"></i>'+esc(b.name)+'</a>').join('');
    list.innerHTML=links;mobileList.innerHTML=links;el('.moreBoards').hidden=!boards.length;
    if(ref){const replacement=[...container.children].find(a=>a.getAttribute('href')===ref);(replacement||(container===mobileList?el('#closeMobileMenu'):el('.homeNavGroup a'))).focus({preventScroll:true});}

    paintNav();
  }
  return {root,panel,book,banner,theme,updateBoards,
    setRoute(next,title=''){if(next!==href)closeMenu();href=next;detailTitle=title;paintNav();},
    showBook(on){root.classList.toggle('bookMode',on);book.hidden=!on;panel.hidden=on;},
    atelierState({boards,today,canRename}){updateBoards(boards);rename=canRename;
      el('.date').innerHTML=today?icon('calendar-days',15)+esc(today):'';paintNav();},
    destroy(){closeMenu();phone.removeEventListener('change',resized);system.removeEventListener('change',theme);window.removeEventListener('storage',storageTheme);root.remove();}
  };
}

