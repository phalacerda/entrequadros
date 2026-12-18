// Exercitado por fluxo.mjs somente com o servidor de laboratório.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

export async function testFirstAccess(browser,base){
  for(const width of [1440,320]){
    await fetch(base+'/__lab/reset');
    const page=await browser.newPage({viewport:{width,height:width===320?640:900},
      hasTouch:width===320,colorScheme:width===320?'dark':'light'});
    page.setDefaultTimeout(12000);
    const errors=[],calls=[];
    page.on('pageerror',e=>errors.push(e.message));
    const lost=new Set(['eq_v7_onboard','eq_v7_reset']);
    await page.route('**/api/caderno',async route=>{
      const data=route.request().postDataJSON();
      calls.push(data);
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
      await open();await check.check();await fits();await confirm.click();
      await page.getByText(/Não foi possível confirmar o reinício/).waitFor();
      await confirm.click();await step(1);replay('eq_v7_reset');
      assert.equal(await page.locator('#workspace').count(),0);
      assert.equal(new URL(page.url()).pathname,'/conta');
      await page.waitForFunction(async()=>!(await window.store.read(window.day)).length);
      assert.deepEqual(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.includes(':v1:'))),['eq:note-draft:v1:outro']);
      await next();await next();await next();await click('Criar meu caderno');
      await page.waitForURL(/\/quadros$/);
      await page.frameLocator('#workspace').locator('.tile').first().waitFor();
      const restarted=await rpc('eq_read');
      assert.equal(restarted.version,2);assert.equal(restarted.snapshot.items.length,0);
      assert.equal(restarted.snapshot.boards.length,5);
      assert.ok(!calls.some(x=>['eq_write','eq_v7_paint_generate'].includes(x.action)));
      assert.deepEqual(errors,[]);
      console.log('ok',width,'primeiro acesso, seis rotas, duas respostas perdidas, conflito e reinício');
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
