// Apenas no servidor.py sintético. Uso direto: node v7/tests/laboratorio/pagina-inicial.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const boards = ['Casa', 'Trabalho', 'Vida pessoal', 'Quarto', 'Amigos'];
const pillars = ['Tarefas e subtarefas', 'Metas', 'Rotinas', 'Notas, Fixados e Vínculos'];
const phases = ['Tela em branco', 'Primeiras pinceladas', 'A forma aparece', 'Camadas de cor', 'Pintura completa'];
const strokes = [0, 1, 4, 9, 16];
const palettes = {musgo:'Musgo', argila:'Argila', ardosia:'Ardósia'};
const sections = ['#caderno', '#vistas', '#atelie', '#privacidade'];

// Executada no navegador. As superfícies da página são opacas e as cores computadas, sRGB.
function measureHome() {
  const style = e => getComputedStyle(e);
  function background(e) {
    const color = style(e).backgroundColor;
    return color === 'rgba(0, 0, 0, 0)' ? background(e.parentElement) : color;
  }
  function luminance(color) {
    const [r,g,b] = color.match(/\d+/g).map(n=>n/255).map(v=>v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
    return .2126*r + .7152*g + .0722*b;
  }
  const contrast = (a,b) => {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  };
  const visible = selector => [...document.querySelectorAll(selector)].filter(e=>e.offsetWidth && e.offsetHeight);
  const texts = visible('#app *').filter(e=>!e.matches('.hpSr') &&
    [...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE && n.textContent.trim()));
  const controls = visible('.hpChoice span, .hpTab, .btn, .hpDemoDo');
  const targets = visible('#app a, .hpTab, .hpChoice, .hpDemoDo');
  const seals = visible('.hpSeal img');
  return {
    overflow:document.documentElement.scrollWidth - innerWidth,
    text:Math.min(...texts.map(e=>contrast(style(e).color,background(e)))),
    border:Math.min(...controls.map(e=>contrast(e.matches('.strong') ? background(e) : style(e).borderTopColor,background(e.parentElement)))),
    target:Math.min(...targets.map(e=>Math.min(e.offsetHeight,e.offsetWidth))),
    // Traço comum das cinco gravuras em assets/*.svg.
    seal:Math.min(...seals.map(e=>e.naturalWidth ? contrast('rgb(47,78,60)',background(e)) : 0))
  };
}

// O primeiro gesto precisa mudar a arte, não apenas a legenda; uma segunda ativação é inerte.
async function exerciseDemo(page) {
  const demo=page.getByRole('article',{name:'Trocar o filtro da torneira',exact:true});
  const button=demo.getByRole('button'), art=demo.locator('svg'), status=demo.getByRole('status');
  const parts=demo.locator('.hpDemoLabel');
  assert.deepEqual(await parts.allInnerTexts(),['Casa · Tarefa','Meu Quadrinho']);
  assert.equal(await demo.locator('.hpDemoSeal').innerText(),'Exemplo fictício · Sem conta. Nada é salvo.');
  assert.equal(await status.textContent(),'');
  assert.ok(await art.isVisible());
  assert.equal(await demo.locator('#hp-demo-count').innerText(),'3 de 16 pinceladas');
  assert.equal(await demo.locator('#hp-demo-phase').innerText(),'Fase 2 de 5');
  assert.match(await art.locator('title').textContent(),/Primeiras pinceladas/);
  const stamp=()=>art.locator('path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d')).join('|'));
  const geometry=async()=>page.evaluate(()=>{
    const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.right,r.bottom];};
    return [rect('.hpDemoDo'),rect('.hpDemoNote'),rect('.hpOpening .actions a')];
  });
  const initial=await stamp(), boxes=await geometry();
  for(const r of boxes.slice(0,2)) assert.ok(r[0]>=0 && r[1]>=0 && r[2]<=page.viewportSize().width &&
    r[3]<=page.viewportSize().height,'gesto e consequência cabem sem rolar');
  const writes=()=>page.evaluate(()=>window.__demoSpy);
  await status.evaluate(el=>{
    const spy=window.__demoSpy={announcements:[],storage:0};
    new MutationObserver(()=>spy.announcements.push(el.textContent))
      .observe(el,{childList:true,subtree:true,characterData:true});
    for(const key of ['setItem','removeItem','clear']){
      const original=Storage.prototype[key];
      Storage.prototype[key]=function(...args){spy.storage++;return original.apply(this,args);};
    }
  });
  const urls=[],listen=req=>urls.push(req.url());
  page.on('request',listen);
  try {
    assert.equal(await demo.getByRole('button',{name:'Concluir tarefa',exact:true}).count(),1);
    await button.focus();await page.keyboard.press('Space');
    const sentence='Neste exemplo, a tarefa trouxe a quarta pincelada e revelou o rio.';
    assert.equal(await status.innerText(),sentence);
    assert.equal(await demo.locator('#hp-demo-count').innerText(),'4 de 16 pinceladas');
    assert.equal(await demo.locator('#hp-demo-phase').innerText(),'Fase 3 de 5');
    assert.match(await art.locator('title').textContent(),/A forma aparece/);
    assert.match(await art.locator('desc').textContent(),/água/);
    assert.notEqual(await stamp(),initial,'geometria da gravura precisa mudar');
    assert.equal(await demo.getByRole('button',{name:'Tarefa concluída',exact:true}).count(),1);
    assert.equal(await button.getAttribute('aria-disabled'),'true');
    assert.ok(await button.evaluate(el=>el===document.activeElement && el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth)>0));
    assert.deepEqual(await geometry(),boxes,'resultado e atalhos não devem saltar após o gesto');
    const complete=await art.evaluate(e=>e.outerHTML);
    await page.keyboard.press('Enter');await page.keyboard.press('Space');
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await art.evaluate(e=>e.outerHTML),complete);
    assert.equal(await demo.locator('#hp-demo-count').innerText(),'4 de 16 pinceladas');
    assert.deepEqual(await writes(),{announcements:[sentence],storage:0});
    assert.deepEqual(urls,[],'a demonstração não pede rede');
  } finally {page.off('request',listen);}
}

async function publicPage(page, width) {
  assert.equal(await page.title(),'Entrequadros');
  assert.ok(await page.locator('#principal.hpPage').isVisible());
  assert.equal(await page.locator('.desk,.volume,script:not([src])').count(),0);
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('*')].some(e=>
    e.getAttributeNames().some(name=>name.startsWith('on')))),false);
  const nav = page.locator('.headerNav');
  assert.deepEqual(await nav.locator('a[href^="#"]').evaluateAll(links=>links.map(a=>a.hash)),sections);
  assert.equal(await nav.locator('a[href^="#"]:visible').count(),width>=880 ? 4 : 0);
  const enter = nav.getByRole('link',{name:'Entrar',exact:true});
  assert.equal(await enter.getAttribute('href'),'/entrar');
  assert.ok(await enter.isVisible() && (await enter.boundingBox()).height>=44);
  await exerciseDemo(page);
  assert.deepEqual(await page.locator('#vistas h3').allInnerTexts(),['Foco','Calendário','Buscar','Revisão']);
  assert.equal(await page.locator('#privacidade .hpCard:visible').count(),4);
  const invite = page.locator('#privacidade .hpInvite');
  assert.equal(await invite.locator('.hpMedal img:visible').count(),5);
  assert.deepEqual(await invite.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['/quadros','/entrar']);
  assert.doesNotMatch(await page.locator('body').innerText(),/R\$|assinaturas?|cobranças?|arquivo de (quadros|notas)|planos? pagos?|preços?/i);
  const m = await page.evaluate(measureHome);
  assert.ok(Object.values(m).every(Number.isFinite) && m.overflow<=0 && m.target>=44 &&
    m.text>=4.5 && m.border>=3 && m.seal>=3,JSON.stringify(m));
  return m;
}

async function exploreBoards(page) {
  const tabs = page.getByRole('tablist').getByRole('tab');
  const panel = page.getByRole('tabpanel');
  assert.deepEqual(await tabs.allInnerTexts(),boards);
  const check = async index => {
    const selected = tabs.nth(index);
    assert.deepEqual(await tabs.evaluateAll(nodes=>nodes.map(t=>[t.tabIndex,t.getAttribute('aria-selected')])),
      boards.map((_,i)=>[i===index ? 0 : -1,String(i===index)]));
    assert.equal(await selected.getAttribute('aria-controls'),await panel.getAttribute('id'));
    assert.equal(await panel.getAttribute('aria-labelledby'),await selected.getAttribute('id'));
    assert.equal(await panel.locator('h3').innerText(),boards[index]);
    assert.deepEqual(await panel.locator('.hpPillar h4 > span:first-of-type').allInnerTexts(),pillars);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await check(0);
  const examples = pillars.map(()=>new Set());
  for (const i of boards.keys()) {
    await tabs.nth(i).click();
    await check(i);
    const contents = await panel.locator('.hpTasks,.hpGoal,.hpRoutines,.hpNoteCard').allInnerTexts();
    assert.equal(contents.length,4);
    contents.forEach((s,j)=>examples[j].add(s));
  }
  examples.forEach((set,i)=>assert.equal(set.size,boards.length,pillars[i]));
  for (const [key,i] of [['ArrowRight',0],['ArrowLeft',4],['Home',0],['ArrowRight',1],['ArrowRight',2],['ArrowRight',3],['End',4]]) {
    await page.keyboard.press(key);
    await check(i);
    assert.ok(await tabs.nth(i).evaluate(e=>e.matches(':focus-visible') && getComputedStyle(e).outlineWidth!=='0px'));
  }
  await page.keyboard.press('Tab');
  assert.ok(await panel.evaluate(e=>e===document.activeElement));
}

// Duas ativações a partir da abertura. Nenhum scroll nem foco programático na prévia.
async function pinnedWindowPreview(browser,base) {
  const values = ['1,40 m de largura','1,60 m de altura'];
  for (const [width,height] of [[320,568],[320,844],[390,844],[1280,900]]) {
    for (const colorScheme of ['light','dark']) {
      const page=await browser.newPage({viewport:{width,height},colorScheme,reducedMotion:'reduce'});
      try {
        await page.goto(base+'/');
        await page.getByRole('link',{name:'Explorar funcionalidades',exact:true}).click();
        const tabs=page.getByRole('tablist'), panel=page.getByRole('tabpanel');
        assert.equal(new URL(page.url()).hash,'#caderno');
        assert.equal(await panel.getAttribute('aria-labelledby'),'hp-aba-house');
        await tabs.getByRole('tab',{name:'Quarto',exact:true}).click();
        const preview=panel.locator('header .hpPinPreview'), full=panel.locator('.hpNoteCard p');
        assert.equal(await preview.count(),1,'falta a prévia no Fixado do Quarto');
        assert.equal(await preview.locator('.hpPinLabel').innerText(),'Fixado · Medidas da janela');
        assert.deepEqual(await preview.locator('.hpPinValue > span').allTextContents(),values);
        assert.equal(await full.textContent(),values.join(' por ')+'. Trilho simples, tecido claro.');
        assert.equal(await panel.locator('a,button,input,details,summary,[contenteditable="true"]').count(),0);
        const fits = e=>{
          const r=e.getBoundingClientRect();
          return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;
        };
        const line=preview.locator('.hpPinValue');
        if (height===568 && !(await line.evaluate(fits))) {
          await page.keyboard.press('PageDown');
          await page.waitForFunction(fits,await line.elementHandle());
        }
        assert.ok(await line.evaluate(fits),'prévia inteira após Quarto: '+width+'×'+height+' '+colorScheme);
        const m=await page.evaluate(measureHome);
        assert.ok(m.text>=4.5 && m.overflow<=0,JSON.stringify(m));
        for (const name of boards.filter(name=>name!=='Quarto')) {
          await tabs.getByRole('tab',{name,exact:true}).click();
          assert.equal(await panel.locator('.hpPinPreview').count(),0);
        }
        if (width===390 && colorScheme==='light') {
          // Apenas na fixture em memória deste teste: o bilhete original independe da prévia.
          await page.evaluate(async()=>{const {quadros}=await import('/pagina-inicial.js');
            quadros.find(q=>q.name==='Quarto').pinMeasures={larguraCm:140,alturaCm:0};});
          await tabs.getByRole('tab',{name:'Quarto',exact:true}).click();
          assert.equal(await panel.locator('.hpPinPreview').count(),0);
          assert.equal(await panel.locator('header .hpPinRow').textContent(),'Fixado Medidas da janela');
          assert.equal(await full.textContent(),values.join(' por ')+'. Trilho simples, tecido claro.');
        }
      } finally {await page.close();}
    }
  }
  console.log('ok      Página inicial · prévia de Quarto nas quatro janelas e nos dois temas; sem medida parcial');
}

async function exploreStudio(page) {
  const radio = (group,value)=>page.locator('input[type=radio][name="hp-'+group+'"][value="'+value+'"]');
  const art = page.locator('#hp-arte svg');
  const status = page.locator('#hp-anuncio[role=status]');
  const scenes = new Set();
  const check = async (i,key) => {
    const phase = 'Fase '+(i+1)+' de 5';
    const count = strokes[i]+' de 16 pinceladas';
    const palette = 'paleta '+palettes[key];
    assert.ok(await radio('fase',i).isChecked() && await radio('paleta',key).isChecked());
    assert.ok(await art.isVisible());
    assert.ok((await art.locator('title').textContent()).includes(phases[i]));
    assert.ok((await art.locator('desc').textContent()).toLowerCase().includes(palette.toLowerCase()));
    assert.equal(await page.locator('#hp-fase-nome').innerText(),phase+' · '+phases[i]);
    assert.equal(await page.locator('#hp-fase-pinceladas').innerText(),count+' · '+palette);
    const fill = await page.locator('#hp-fase-barra .hpBar').evaluate(bar=>bar.firstElementChild.getBoundingClientRect().width/bar.clientWidth);
    assert.ok(Math.abs(fill-strokes[i]/16)<.01,'progresso de '+phase);
    assert.equal(await status.textContent(),[phase,phases[i],palette,count].join(', ')+'.');
  };
  assert.equal(await page.locator('#atelie input[name=hp-fase]').count(),5);
  assert.equal(await page.locator('#atelie input[name=hp-paleta]').count(),3);
  for (const key of Object.keys(palettes)) {
    await radio('paleta',key).click();
    for (const i of phases.keys()) {
      await radio('fase',i).click();
      await check(i,key);
      // Compare a pintura, ignorando títulos, descrições e IDs que mudam a cada impressão.
      scenes.add(await art.evaluate(svg=>[...svg.querySelectorAll('path,rect,circle')]
        .map(e=>[e.getAttribute('d'),e.getAttribute('fill'),e.getAttribute('stroke')].join('|'))
        .join(';').replace(/url\(#[^)]+\)/g,'url')));
    }
  }
  assert.equal(scenes.size,15,'cada fase e paleta deve produzir uma gravura distinta');
  await page.keyboard.press('ArrowRight');
  await check(0,'ardosia');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowLeft');
  await check(0,'argila');
  assert.ok(await radio('paleta','argila').evaluate(e=>e.matches(':focus-visible') && getComputedStyle(e.nextElementSibling).outlineWidth!=='0px'));
}

async function navigation(page,base) {
  const atSection = hash=>page.waitForFunction(id=>location.hash===id &&
    Math.abs(document.querySelector(id).getBoundingClientRect().top)<24,hash);
  for (const hash of sections) {
    await page.locator('.headerNav a[href="'+hash+'"]').click();
    await atSection(hash);
  }
  // Documento novo, sem aproveitar a rolagem anterior.
  await page.goto('about:blank');
  await page.goto(base+'/#atelie');
  await atSection('#atelie');
  await page.getByRole('link',{name:'Abrir meu caderno'}).click();
  await page.waitForURL(base+'/entrar');
  await page.getByText('Continuar com Google').click();
  await page.getByText('Caderno sintético A').click();
  await page.waitForURL(base+'/quadros');
  await page.goto(base+'/');
  await page.waitForURL(base+'/quadros');
  await page.frameLocator('#workspace').locator('.tile').first().waitFor();
}

export async function testHome(browser,base) {
  const origin = new URL(base).origin;
  assert.ok((await fetch(base+'/__lab/reset')).ok,'reiniciar o laboratório');
  await pinnedWindowPreview(browser,base);
  const boundary = await browser.newPage({viewport:{width:820,height:844}});
  try {
    await boundary.goto(base+'/');
    for (const width of [820,821,879,880]) {
      await boundary.setViewportSize({width,height:844});
      for (const hash of ['#privacidade','#atelie']) {
        const desktop=boundary.locator('.headerNav a[href="'+hash+'"]');
        const compact=boundary.locator('.hpShortcuts a[href="'+hash+'"]');
        assert.equal(await desktop.isVisible(),width>=880,'atalho no cabeçalho em '+width);
        assert.equal(await compact.isVisible(),width<880,'atalho junto aos CTAs em '+width);
        const target=await (width<880?compact:desktop).boundingBox();
        assert.ok(target.height>=44 && target.x>=0 && target.x+target.width<=width,'âncora visível e com alvo de 44px em '+width);
        assert.equal(await boundary.locator(hash).count(),1);
      }
    }
    const privacy=await boundary.locator('#privacidade').innerText();
    assert.match(privacy,/cópia do caderno e do histórico das pinturas/);
    assert.match(privacy,/As imagens geradas com IA ficam fora das duas cópias/);
    assert.doesNotMatch(privacy,/tudo o que você guarda pode ir com você/);
    console.log('ok      Página inicial · atalhos em 820/821/879/880 e escopo das cópias');
  } finally { await boundary.close(); }
  for (const [width,height] of [[320,480],[320,568],[320,640],[390,844],[1280,800],[1440,900]]) {
    for (const colorScheme of ['light','dark']) {
      const label = 'Página inicial '+width+'×'+height+' '+colorScheme;
      const page = await browser.newPage({viewport:{width,height},colorScheme,hasTouch:width<600,reducedMotion:'reduce'});
      const errors = [];
      page.setDefaultTimeout(8000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text());});
      await page.route('**/*',(route,request)=>{
        if (new URL(request.url()).origin===origin) return route.continue();
        errors.push('Recurso externo: '+request.resourceType());
        return route.abort();
      });
      try {
        await page.goto(base+'/');
        const m = await publicPage(page,width);
        if ((width===320 && height===640) || width===1440) {
          await exploreBoards(page);
          await exploreStudio(page);
        }
        if (width===1440 && colorScheme==='light') await navigation(page,base);
        assert.deepEqual(errors,[]);
        console.log('ok      '+label+' (contraste mínimo de texto '+m.text.toFixed(2)+', controles '+m.border.toFixed(2)+')');
      } catch (error) {
        throw new Error(label+' — '+error.message,{cause:error});
      } finally {
        await page.close();
      }
    }
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const require = createRequire(import.meta.url);
  let playwright;
  try { playwright=require('playwright'); }
  catch { playwright=require(require('node:child_process').execSync('npm root -g').toString().trim()+'/playwright'); }
  const browser = await playwright.chromium.launch();
  try { await testHome(browser,process.env.EQ_LAB||'http://127.0.0.1:8420'); }
  finally { await browser.close(); }
}
