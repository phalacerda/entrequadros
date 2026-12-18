// Exercitado por fluxo.mjs somente com o servidor de laboratório.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const worker=readFileSync(new URL('../../worker.mjs',import.meta.url),'utf8');
const policy=worker.match(/^const csp = "([^"]+)";/m)?.[1];
assert.match(policy,/script-src 'self';/);

// Aplicar a política do Worker inclusive ao documento do editor. O login é local.
async function guard(page,base,errors,aborted){
  const origin=new URL(base).origin;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{
    if(e.type()!=='error')return;
    // Somente nos testes que abortam as respostas de propósito, conferir os erros de transporte.
    if(aborted&&e.location().url===base+'/api/caderno'&&e.text()==='Failed to load resource: net::ERR_FAILED')
      aborted.push(e.text());
    else errors.push(e.text());
  });
  await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>
    console.error('CSP: '+e.violatedDirective)));
  await page.route('**/*',async(route,request)=>{
    if(new URL(request.url()).origin!==origin){
      errors.push('Requisição externa: '+request.resourceType());
      return route.abort();
    }
    if(request.resourceType()!=='document')return route.continue();
    const response=await route.fetch({maxRedirects:0});
    return route.fulfill({response,headers:{...response.headers(),'content-security-policy':policy}});
  });
}

// Superfícies opacas em sRGB. Medir o rótulo clicável inteiro de cada checkbox e rádio.
function measure(reset){
  const style=e=>getComputedStyle(e);
  const bg=e=>style(e).backgroundColor==='rgba(0, 0, 0, 0)'?bg(e.parentElement):style(e).backgroundColor;
  const lum=color=>{
    const [r,g,b]=color.match(/\d+/g).map(n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  };
  const roots=reset?['.accountSection:has([data-action=reset])','#reset-dialog[open]']:['#app'];
  const visible=roots.flatMap(root=>[...document.querySelectorAll(root+' *')])
    .filter(e=>e.offsetWidth&&e.offsetHeight&&style(e).visibility==='visible');
  const metrics={text:Infinity,border:Infinity,target:Infinity},issues=[];
  function check(e,key,n,min){
    metrics[key]=Math.min(metrics[key],n);
    if(!(n>=min))issues.push([e.id||e.className||e.tagName,key,n]);
  }
  function contrast(e,key,a,b){
    const x=lum(a),y=lum(b);
    check(e,key,(Math.max(x,y)+.05)/(Math.min(x,y)+.05),key==='text'?4.5:3);
  }
  for(const e of visible){
    if(e.matches('input:not([type=radio],[type=checkbox]),textarea')||
        [...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()))
      contrast(e,'text',style(e).color,bg(e));
    if(e.matches('input[placeholder]'))contrast(e,'text',getComputedStyle(e,'::placeholder').color,bg(e));
    if(e.matches('button,a,textarea,input')){
      const target=e.matches('[type=radio],[type=checkbox]')?e.closest('label'):e;
      check(target,'target',Math.min(target.offsetWidth,target.offsetHeight),44);
    }
    if(e.matches('.paPage button,.paTile,.paTag,.paPill span,input:not([type=radio],[type=checkbox]),textarea,#reset-dialog label,#reset-dialog button,[data-action=reset]')){
      const line=style(e).borderTopColor;
      contrast(e,'border',line==='rgba(0, 0, 0, 0)'?bg(e):line,bg(e.parentElement));
    }
    if(e.matches('.paTile:has(:checked)')&&!style(e).boxShadow.includes('inset'))
      issues.push('Sem borda interna: '+style(e).boxShadow);
    if(e.matches('.paSeal img')){
      // O traço dos cinco SVGs é #2f4e3c.
      contrast(e,'border','rgb(47,78,60)',bg(e));
      if(!e.naturalWidth)issues.push(e.src);
      const tick=getComputedStyle(e.parentElement,'::after');
      if(tick.content!=='none')contrast(e,'border',tick.color,tick.backgroundColor);
    }
    if(e.matches('.paTab,#reset-dialog,#pa-art-dialog')&&e.scrollWidth>e.clientWidth)issues.push('rolagem: '+e.id);
    if(e.hasAttribute('data-injetado')||e.getAttributeNames().some(n=>n.startsWith('on')))issues.push(e.tagName);
  }
  if(document.documentElement.scrollWidth>innerWidth)issues.push('rolagem horizontal');
  return {metrics,issues};
}

async function keyboard(browser,base,viewport,colorScheme){
  await fetch(base+'/__lab/reset');
  const page=await browser.newPage({viewport,colorScheme,hasTouch:viewport.width<600,reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  const errors=[],metrics=[];
  const label=viewport.width+'×'+viewport.height+' '+colorScheme;
  const button=name=>page.getByRole('button',{name,exact:true});
  const enter=name=>button(name).press('Enter');
  const field=name=>page.getByLabel(name);
  const rpc=(action,args={})=>page.evaluate(async([action,args])=>(await import('/auth.js')).auth.rpc(action,args),[action,args]);
  const audit=async n=>{
    if(n)await page.locator('.paBody-'+n).waitFor();
    const result=await page.evaluate(measure,!n);
    assert.deepEqual(result.issues,[],label+' '+(n||'reinício')+' '+JSON.stringify(result.issues));
    assert.ok(Object.values(result.metrics).every(Number.isFinite));
    metrics.push(result.metrics);
  };
  try{
    await guard(page,base,errors);
    const response=await page.goto(base+'/entrar');
    assert.equal(response.headers()['content-security-policy'],policy);
    await enter('Continuar com Google');await enter('Conta nova (vazia)');
    await page.waitForURL(/\/quadros$/);
    await page.locator('.paTile').first().waitFor();
    await page.waitForFunction(()=>[...document.images].every(i=>i.complete));
    await page.keyboard.press('Tab');
    const casa=page.getByRole('checkbox',{name:'Casa'});
    assert.ok(await casa.evaluate(e=>e===document.activeElement));
    await page.keyboard.press('Space');
    assert.ok(!await casa.isChecked());
    assert.equal(await page.locator('.paSeal img').count(),5);
    await audit(1);
    await enter('Continuar');await enter('Estudos');
    const tag='<b data-injetado>abc</b>';
    const long='X'.repeat(256-tag.length)+tag;
    await field('Nome do quadro').fill(long);
    await field('Descrição').fill(tag);
    await enter('Adicionar quadro');
    assert.ok((await page.locator('.paPage [role=status]').textContent()).includes(long));
    await audit(2);
    await enter('Continuar');
    const tab=page.locator('[role=tab][aria-selected=true]');
    for(const [key,name] of [['End',long],['ArrowRight','Trabalho'],['ArrowLeft',long],['Home','Trabalho']]){
      await tab.press(key);
      assert.equal(await tab.textContent(),name);
      assert.ok(await tab.evaluate(e=>e===document.activeElement&&e.tabIndex===0&&
        document.querySelector('#pa-panel').getAttribute('aria-labelledby')===e.id));
      if(name===long)await audit(3);
    }
    await page.locator('[data-step-action=task]').press('Enter');
    await page.locator('#pa-list button').press('Space');
    assert.equal(await page.locator('.paRow').count(),0);
    await field('Título da tarefa').fill('Organizar '+tag);await enter('Adicionar tarefa');
    await field('Título da meta').fill('Ler '+tag);await field('Alvo').fill('4');
    await field('Unidade').fill(tag);await enter('Adicionar meta');
    assert.equal(await page.locator('#pa-list [data-injetado]').count(),0);
    await audit(3);
    await enter('Continuar');
    await page.locator('[name=phase]:checked').press('ArrowRight');
    await page.locator('[name=palette]:checked').press('ArrowLeft');
    assert.match(await page.locator('#pa-art-cap').textContent(),/Fase 2 de 5/);
    assert.match(await page.locator('#pa-art desc').textContent(),/Paleta ardósia/);
    assert.deepEqual(await page.locator('.paSwatch').evaluateAll(nodes=>nodes.map(e=>getComputedStyle(e).backgroundColor)),
      ['rgb(120, 140, 98)','rgb(182, 138, 105)','rgb(125, 147, 150)']);
    const title='" data-injetado="x';
    await field('Nome da pintura').fill(title);
    await enter('Voltar');await enter('Continuar');
    assert.equal(await field('Nome da pintura').inputValue(),title);
    await audit(4);
    await enter('Criar meu caderno');
    const frame=page.frameLocator('#workspace');
    await frame.locator('.tile').filter({hasText:'Trabalho'}).press('Enter');
    const book=await rpc('eq_read'),pic=(await rpc('eq_v7_state')).paintings[0];
    assert.deepEqual([pic.points,pic.title,pic.palette],[0,title,'ardosia']);
    const task=book.snapshot.items[0];
    assert.equal(task.title,'Organizar '+tag);
    const saving=page.waitForResponse(r=>r.url()===base+'/api/caderno'&&r.request().postDataJSON().action==='eq_v7_commit');
    await frame.locator('input[data-a=toggleTask][data-id="'+task.id+'"]').press('Space');
    const result=await (await saving).json();
    assert.deepEqual(result.credited.map(e=>[e.kind,e.source_id,e.painting_id]),[['task',task.id,pic.id]]);
    assert.equal((await rpc('eq_read')).snapshot.items[0].done,true);
    let file,backup;

    for(const theme of [colorScheme,colorScheme==='dark'?'light':'dark']){
      await page.evaluate(t=>localStorage.setItem('eq:v7:appearance',t),theme);
      await page.goto(base+'/conta');
      await page.locator('.q7App[data-theme='+theme+'] [data-action=reset]').waitFor();
      if(!file){
        const [download]=await Promise.all([page.waitForEvent('download'),enter('Exportar pinturas e diário')]);
        file={name:download.suggestedFilename(),mimeType:'application/json',buffer:readFileSync(await download.path())};
        backup=JSON.parse(file.buffer);
        assert.equal(backup.payload.paintings[0].points,1);
        assert.equal(backup.payload.events.length,1);
      }
      await enter('Reiniciar caderno e recomeçar');
      assert.match(await page.locator('#reset-dialog').textContent(),/Passo 4/);
      const check=page.locator('#reset-confirm-check:enabled');
      await check.waitFor();
      assert.ok(await button('Apagar tudo e recomeçar').isDisabled());
      assert.equal(await page.locator('#reset-dialog').evaluate(e=>getComputedStyle(e).colorScheme),theme);
      await audit(0);
      await page.keyboard.press('Enter'); // Cancelar recebe o foco ao abrir.
      await page.locator('#reset-dialog').waitFor({state:'hidden'});
      await enter('Reiniciar caderno e recomeçar');
      await check.press('Space');
      await audit(0);
      if(theme===colorScheme){await page.keyboard.press('Escape');continue;}
      await page.keyboard.press('Tab');await page.keyboard.press('Tab');
      assert.ok(await button('Apagar tudo e recomeçar').evaluate(e=>e===document.activeElement));
      await page.keyboard.press('Enter');
    }
    await page.locator('.paBody-1').waitFor();
    const calls=[];
    page.on('request',r=>{if(r.url()===base+'/api/caderno')calls.push(r.postDataJSON());});
    const toStudio=async()=>{
      await enter('Continuar');await enter('Continuar');
      await page.locator('[data-step-action=goal]').press('Enter');
      assert.ok(!calls.some(c=>c.action==='eq_v7_state'));
      await enter('Continuar');await audit(4);
      assert.deepEqual(calls.filter(c=>c.action==='eq_v7_state').map(c=>c.args),[{}]);
    };
    await toStudio();
    const choose=async data=>{
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),enter('Restaurar cópia de pinturas')]);
      assert.equal(await chooser.element().getAttribute('id'),'pa-art-file');
      assert.ok(await page.locator('#pa-art-file').isHidden());
      await chooser.setFiles(data);
    };
    const modal=page.locator('#pa-art-dialog[open]');
    const wrong={...backup,payload:{...backup.payload,owner:'outra conta'}};
    await choose({...file,buffer:Buffer.from(JSON.stringify(wrong))});
    await page.getByText(/Escolha uma cópia de pinturas em JSON desta conta/).waitFor();
    assert.equal(await modal.count(),0);
    await choose(file);await modal.waitFor();
    assert.match(await modal.textContent(),/1 pintura · 1 pincelada/);
    await audit(4);
    await enter('Cancelar');
    assert.ok(await button('Restaurar cópia de pinturas').evaluate(e=>e===document.activeElement));
    assert.ok(!calls.some(c=>c.action==='eq_v7_import'));
    await choose(file);await modal.waitFor();
    await enter('Confirmar restauração');
    await page.getByRole('status').filter({hasText:'Cópia de pinturas e diário restaurada'}).waitFor();
    assert.equal(calls.filter(c=>c.action==='eq_v7_import').length,1);
    assert.ok(await page.locator('.paPage h1').evaluate(e=>e===document.activeElement));
    const resumed=async()=>{
      await audit(4);
      const truth=await page.locator('.paTruth').textContent();
      assert.match(truth,/1 de 16 pinceladas/);
      assert.ok(truth.includes(title)&&truth.includes('Ardósia')&&!truth.includes('0 de 16'));
      assert.match(await page.locator('#pa-art-cap').textContent(),/^Fase 2 de 5/);
      assert.match(await page.locator('#pa-art desc').textContent(),/Paleta ardósia/);
      assert.equal(await page.locator('.paPage input:not([type=hidden]),.paRestore,[data-injetado]').count(),0);
      assert.equal(await page.locator('#pa-paint [name=title]').inputValue(),title);
    };
    await resumed();
    if(viewport.width===320){
      // A coleção já pertence à conta mesmo se o caderno ainda não foi criado.
      calls.length=0;
      await page.reload();await toStudio();await resumed();
    }
    await enter('Criar meu caderno');
    await frame.locator('.tile').first().waitFor();
    assert.deepEqual(calls.find(c=>c.action==='eq_v7_onboard').args.painting,{title,palette:'ardosia'});
    const restored=(await rpc('eq_v7_export')).payload;
    assert.deepEqual(restored.paintings,backup.payload.paintings);
    assert.deepEqual(restored.events,backup.payload.events);
    const visit=async path=>{
      if(['/galeria','/diario'].includes(path)&&await page.locator('#moreDest').isVisible())await page.locator('#moreDest').press('Enter');
      await page.locator('a[href="'+path+'"]:visible').first().click();
      await page.waitForURL(base+path);
    };
    await visit('/quadrinho');
    assert.equal(await page.locator('.captionTitle h2').textContent(),title);
    assert.match(await page.locator('.progressBox span').textContent(),/^1 de 16/);
    await visit('/galeria');
    await page.getByText('Sua primeira obra vem aí').waitFor();
    await visit('/diario');
    await page.locator('.dayLabel').waitFor();
    await visit('/quadros');
    await frame.locator('.tile').filter({hasText:'Casa'}).press('Enter');
    await frame.locator('[data-a=progressOpen]').press('Enter');
    await frame.locator('[data-a=progressAdd]').press('Enter');
    const progress=page.waitForResponse(r=>r.url()===base+'/api/caderno'&&r.request().postDataJSON().action==='eq_v7_commit');
    await frame.locator('.goalProgressForm [type=submit]').press('Enter');
    const {credited}=await (await progress).json();
    assert.deepEqual(credited.map(e=>[e.kind,e.painting_id]),[['goal',pic.id]]);
    const after=(await rpc('eq_v7_export')).payload;
    assert.deepEqual(after.events,[...credited,...backup.payload.events]);
    assert.deepEqual(after.paintings,[{...pic,points:2}]);
    await visit('/quadrinho');
    assert.match(await page.locator('.progressBox span').textContent(),/^2 de 16/);
    assert.deepEqual(errors,[]);
    const min=key=>Math.min(...metrics.map(m=>m[key])).toFixed(2);
    console.log('ok',label,'teclado, CSP, exportação, reinício, restauração e novo crédito. Mínimos:',min('text'),min('border'),min('target'));
  }catch(err){throw new Error(label+' '+err.message+' '+JSON.stringify(errors),{cause:err});}
  finally{await page.close();}
}

export async function testFirstAccess(browser,base){
  for(const [width,height] of [[320,640],[390,844],[1280,800],[1440,900]])
    for(const scheme of ['light','dark'])await keyboard(browser,base,{width,height},scheme);

  for(const width of [1440,320]){
    await fetch(base+'/__lab/reset');
    const page=await browser.newPage({viewport:{width,height:width===320?640:900},
      hasTouch:width===320,colorScheme:width===320?'dark':'light'});
    page.setDefaultTimeout(12000);
    const errors=[],calls=[];
    const aborted=[];
    await guard(page,base,errors,aborted);
    const lost=new Set(['eq_v7_onboard','eq_v7_reset','eq_v7_import']);
    let studio='normal';
    await page.route(base+'/api/caderno',async route=>{
      const data=route.request().postDataJSON();
      calls.push(data);
      if(studio!=='normal'&&data.action==='eq_v7_state'&&!Object.keys(data.args).length){
        if(studio==='falha')return route.abort();
        // Apenas a leitura da coleção concluída é simulada. Nunca gravar essa prévia.
        const response=await route.fetch(),state=await response.json();
        state.paintings=[{title:'Paisagem',palette:'musgo',points:16}];
        return route.fulfill({response,json:state});
      }
      if(!lost.delete(data.action))return route.continue();
      const saved=await route.fetch();
      assert.equal(saved.status(),200);
      await route.abort();
    });
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    const next=()=>click('Continuar');
    const rpc=(name,args={})=>page.evaluate(async ([name,args])=>(await import('/auth.js')).auth.rpc(name,args),[name,args]);
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'rolagem horizontal');
    const step=async n=>{
      await page.getByText('Passo '+n+' de 4',{exact:true}).waitFor();
      await fits();
    };
    const replay=action=>{
      const attempts=calls.filter(x=>x.action===action);
      assert.equal(attempts.length,2);
      assert.deepEqual(attempts[0],attempts[1]);
    };
    try{
      await page.goto(base+'/entrar');
      await click('Continuar com Google');await click('Conta nova (vazia)');
      await page.waitForURL(/\/quadros/);
      await step(1);
      for(const path of ['/quadros','/foco','/diario','/galeria','/conta','/quadrinho']){
        await page.goto(base+path);
        await step(1);
        assert.equal(new URL(page.url()).pathname,path);
        assert.equal(await page.locator('#workspace').count(),0);
        assert.equal(await page.locator('.paBoards :checked').count(),5);
      }
      assert.ok(calls.every(x=>x.action==='eq_head'));
      for(const box of await page.getByRole('checkbox').all())await box.uncheck();
      await next();await next();await step(2);
      assert.match(await page.locator('.paPage [role=alert]').textContent(),/pelo menos/);
      await click('Voltar');
      for(const name of ['Amigos','Quarto','Trabalho'])await page.getByLabel(name,{exact:true}).check();
      await next();
      await click('Estudos');
      await page.getByLabel('Nome do quadro').fill(' ÉsTudos ');
      await click('Adicionar quadro');
      assert.match(await page.locator('.paPage [role=alert]').textContent(),/já existe/i);
      await page.getByLabel('Nome do quadro').fill('Horta');
      await page.getByLabel('Descrição').fill('<b>Varanda</b>');
      await click('Adicionar quadro');
      assert.equal(await page.locator('#pa-list b').count(),0);
      await next();await step(3);
      const tab=page.locator('[role=tab][aria-selected=true]');
      await tab.press('End');assert.equal(await tab.textContent(),'Horta');
      await tab.press('ArrowRight');assert.equal(await tab.textContent(),'Trabalho');
      await tab.press('ArrowLeft');await tab.press('Home');
      assert.equal(await tab.textContent(),'Trabalho');
      await page.locator('[data-step-action=task]').click();
      await page.locator('#pa-list button').click();
      await page.getByLabel('Título da tarefa').fill('Organizar');
      await page.getByLabel('Prazo').fill('2027-03-01');
      await click('Adicionar tarefa');
      await page.getByRole('tab',{name:'Estudos'}).click();
      await page.locator('[data-step-action=goal]').click();
      await page.getByLabel('Título da meta').fill('Ler');
      await page.getByLabel('Alvo').fill('3');
      await page.getByLabel('Unidade').fill('livros');
      await click('Adicionar meta');
      await next();await step(4);
      for(const label of ['Musgo','Ardósia','Argila']){
        await page.getByLabel(label,{exact:true}).check();
        for(let n=1;n<=5;n++){
          await page.getByLabel('Fase '+n,{exact:true}).check();
          assert.match(await page.locator('#pa-art svg title').textContent(),new RegExp(['Tela em branco','Primeiras pinceladas','A forma aparece','Camadas de cor','Pintura completa'][n-1],'i'));
        }
      }
      await click('A Lua');
      await click('Criar meu caderno');
      await page.getByText(/Não foi possível confirmar a criação/).waitFor();
      await click('Criar meu caderno');
      await page.locator('.captionTitle').waitFor();
      assert.equal(new URL(page.url()).pathname,'/quadrinho');
      replay('eq_v7_onboard');
      const book=await rpc('eq_read');
      assert.equal(book.version,1);
      assert.deepEqual(book.snapshot.boards.map(b=>[b.name,b.order]),[['Trabalho',4],['Quarto',0],['Amigos',2],['Estudos',5],['Horta',6]]);
      const [task,goal,custom]=book.snapshot.items;
      assert.equal(task.date,'2027-03-01');assert.equal(task.done,false);assert.equal(task.boardId,book.snapshot.boards[0].id);
      assert.equal(goal.current,0);assert.equal(goal.boardId,book.snapshot.boards[3].id);
      assert.equal(custom.target,3);assert.equal(custom.unit,'livros');
      const art=(await rpc('eq_v7_state')).paintings[0];
      assert.equal(art.points,0);assert.equal(art.title,'A Lua');assert.equal(art.palette,'argila');
      await page.goto(base+'/quadros');
      await page.frameLocator('#workspace').locator('.tile').first().waitFor();
      if(await page.locator('#moreDest').isVisible())await page.click('#moreDest');
      await page.locator('a[href="/conta"]:visible').first().click();
      await page.locator('#reset-dialog').waitFor({state:'attached'});
      assert.equal(await page.locator('#workspace').count(),1);
      const open=()=>click('Reiniciar caderno e recomeçar');
      const check=page.locator('#reset-confirm-check');
      const confirm=page.getByRole('button',{name:'Apagar tudo e recomeçar'});
      await open();assert.ok(await confirm.isDisabled());await click('Cancelar');
      await open();await check.check();
      await rpc('eq_v7_art',{operation_id:crypto.randomUUID(),expected_art_version:1,kind:'rename',title:'Outra',palette:'argila'});
      await confirm.click();await page.getByText(/Os dados mudaram/).waitFor();
      assert.ok(await confirm.isDisabled());await click('Cancelar');
      assert.equal((await rpc('eq_head')).version,1);
      await page.evaluate(async id=>{
        const {auth}=await import('/auth.js');
        const owner=(await auth.session()).user.id;
        for(const prefix of ['note-draft','link-check','pin-check','review-reflection']){
          sessionStorage.setItem('eq:'+prefix+':v1:'+owner+(prefix==='review-reflection'?':x':''),'teste');
        }
        sessionStorage.setItem('eq:note-draft:v1:outro','preservar');
        window.store=(await import('/escolhas-hoje.js')).createTodayStore({owner});
        window.day=(await auth.rpc('eq_v7_state',{clock:true})).today;
        await window.store.set(window.day,id,true);
      },task.id);
      const copy=await rpc('eq_v7_export');
      await open();await check.check();await fits();await confirm.click();
      await page.getByText(/Não foi possível confirmar o reinício/).waitFor();
      await confirm.click();await step(1);replay('eq_v7_reset');
      assert.equal(await page.locator('#workspace').count(),0);
      assert.equal(new URL(page.url()).pathname,'/conta');
      await page.waitForFunction(async()=>!(await window.store.read(window.day)).length);
      assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.includes(':v1:'))),['eq:note-draft:v1:outro']);
      await next();await next();
      studio='falha';
      await next();
      await page.getByText(/Não foi possível conferir suas pinturas/).waitFor();
      await step(3);
      studio='concluída';
      await next();await step(4);
      assert.match(await page.locator('.paGallery').textContent(),/1 obra concluída.*Galeria/);
      assert.match(await page.locator('.paTruth').textContent(),/0 de 16/);
      assert.equal(await page.locator('.paRestore').count(),0);
      assert.equal(await page.locator('.paPill input:enabled').count(),8);
      await page.getByLabel('Nome da pintura').fill('Outra paisagem');
      await click('Voltar');await step(3);
      studio='normal';
      await next();await step(4);
      await page.locator('#pa-art-file').setInputFiles({name:'teste.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))});
      await click('Confirmar restauração');
      await page.getByText(/Não foi possível confirmar a restauração/).waitFor();
      await click('Confirmar restauração');
      await page.getByText(/Cópia de pinturas e diário restaurada/).waitFor();
      replay('eq_v7_import');
      assert.equal(await page.locator('#pa-paint h2').textContent(),'Outra');
      await click('Criar meu caderno');
      await page.waitForURL(/\/quadros$/);
      await page.frameLocator('#workspace').locator('.tile').first().waitFor();
      const restarted=await rpc('eq_read');
      assert.equal(restarted.version,2);assert.equal(restarted.snapshot.items.length,0);
      assert.equal(restarted.snapshot.boards.length,5);
      assert.ok(!calls.some(x=>['eq_write','eq_v7_paint_generate'].includes(x.action)));
      assert.deepEqual(errors,[]);
      assert.equal(aborted.length,4);
      console.log('ok',width,'primeiro acesso, seis rotas, coleção concluída, falha de leitura, três respostas perdidas, conflito e reinício');
    }finally{await page.close();}
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const require=createRequire(import.meta.url);
  let playwright;
  try{playwright=require('playwright');}
  catch{playwright=require(require('node:child_process').execSync('npm root -g').toString().trim()+'/playwright');}
  const browser=await playwright.chromium.launch();
  try{await testFirstAccess(browser,process.env.EQ_LAB||'http://127.0.0.1:8420');}
  finally{await browser.close();}
}
