// Fluxo Visão geral → Quadro → editar/concluir item → voltar, no laboratório sintético (somente teste).
// Uso: com `python3 v7/tests/laboratorio/servidor.py --port 8420` rodando, `node v7/tests/laboratorio/fluxo.mjs`.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {testFirstAccess} from './primeiro-acesso.mjs';
import {testHome} from './pagina-inicial.mjs';
const require=createRequire(import.meta.url);
let playwright;
try{playwright=require('playwright');}catch{playwright=require(require('node:child_process').execSync('npm root -g').toString().trim()+'/playwright');}
const B=process.env.EQ_LAB||'http://127.0.0.1:8420';
const CASA='35ca2a8e-1dec-4c90-a278-d9d079be23c5';
const results=[];
const step=async(name,fn)=>{try{await fn();results.push(['ok',name]);}catch(e){results.push(['FALHOU',name+' — '+e.message.replace(/\n+/g,' ').slice(0,300)]);}};
const frame=p=>p.frames().find(f=>f.url().includes('quadro.html'));
const settle=p=>p.waitForTimeout(1200);

const browser=await playwright.chromium.launch();
for(const [label,viewport] of [['1440',{width:1440,height:900}],['390',{width:390,height:844}]]){
  await fetch(B+'/__lab/reset');
  const page=await browser.newPage({viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(B+'/quadros?quadro='+CASA);await settle(page);
  await step(label+' rota privada sem sessão pede entrada',async()=>{assert.ok(await page.locator('text=Entrar com Google').count()+await page.locator('text=Continuar com Google').count()>0);});
  await page.goto(B+'/entrar');await page.click('text=Continuar com Google');await page.click('text=Caderno sintético A');
  await page.waitForURL(/\/quadros/);await settle(page);
  await step(label+' entrada retoma o deep link pedido',async()=>assert.match(page.url(),new RegExp('quadro='+CASA)));
  await page.goto(B+'/quadros');await settle(page);
  await step(label+' Visão geral abre com a pintura e as placas',async()=>{
    const f=frame(page);
    assert.equal(await f.locator('#homeArtwork[data-state=current] .homeArtSteps i.on').count(),3);
    assert.ok(await f.locator('.tile:has-text("Casa") .plateTask').count()>=2);
  });
  await step(label+' placa abre o quadro',async()=>{
    await frame(page).locator('.tile:has-text("Casa")').click();await settle(page);
    assert.match(page.url(),new RegExp('quadro='+CASA));
    assert.equal(await frame(page).locator('.boardColumns .boardMain [data-type=task]').count(),1);
  });
  await step(label+' editar tarefa e salvar',async()=>{
    const f=frame(page);
    await f.locator('.boardRecord:has-text("Pagar a conta de luz") a.grow').click();await settle(page);
    const dialog=f.locator('dialog#modal[open]');
    const title=dialog.locator('input[name=title]');
    await title.fill('Pagar a conta de luz e água');
    await dialog.locator('button[type=submit]').first().click();await settle(page);
    assert.ok(await f.locator('.boardRecord:has-text("Pagar a conta de luz e água")').count()===1);
  });
  await step(label+' concluir tarefa pelo teclado',async()=>{
    const f=frame(page);
    const box=f.locator('input[data-a=toggleTask][aria-label="Concluir Medir a sala"]');
    await box.focus();await page.keyboard.press('Space');await settle(page);
    assert.equal(await f.locator('input[data-a=toggleTask][aria-label="Reabrir Medir a sala"]').count(),1);
  });
  if(label==='1440')await step(label+' ações do item aparecem com foco do teclado',async()=>{
    const f=frame(page);const row=f.locator('.boardRecord:has-text("Pagar a conta de luz e água")');
    const link=row.locator('.boardLinkAction');
    await page.mouse.move(5,5);await f.locator('.boardMast h1').focus();await page.waitForTimeout(250);
    const menu=row.locator('.taskActionsMenu'),toggle=menu.locator('summary');
    assert.equal(await link.isVisible(),false);
    await toggle.focus();await page.keyboard.press('Enter');
    assert.equal(await link.isVisible(),true);
    const tools=menu.locator('.boardItemActions button');
    assert.deepEqual(await tools.evaluateAll(list=>list.map(e=>getComputedStyle(e).opacity)),['1','1','1','1'],
      'todos os comandos estão opacos assim que o menu abre, sem esperar animação');
    await page.keyboard.press('Tab');
    assert.equal(await tools.first().evaluate(e=>e===document.activeElement),true);
    await page.keyboard.press('Tab');
    assert.equal(await link.evaluate(e=>e===document.activeElement&&getComputedStyle(e).opacity==='1'),true);
    await page.keyboard.press('Escape');assert.equal(await link.isVisible(),false);
    assert.equal(await toggle.evaluate(e=>e===document.activeElement),true);
    for(const type of ['.boardGoal','.boardNote']){
      const card=f.locator(type).first(),action=card.locator('.boardLinkAction');
      await card.locator('a.grow').focus();
      assert.deepEqual(await action.evaluate(e=>[getComputedStyle(e).opacity,getComputedStyle(e).transitionDuration]),
        ['1','0s'],'a revelação por foco é instantânea em '+type);
    }
  });
  await step(label+' voltar retorna à Visão geral com a contagem atualizada',async()=>{
    await page.goBack();await settle(page);
    assert.match(page.url(),/quadro=[^&]+$/,'primeiro voltar: do item ao quadro');
    await page.goBack();await settle(page);
    assert.match(page.url(),/\/quadros$/,'segundo voltar: Visão geral');
    assert.equal(await frame(page).locator('.tile:has-text("Casa") .plateCount').innerText(),'1 tarefa em aberto');
  });
  await step(label+' avançar reabre o quadro',async()=>{await page.goForward();await settle(page);assert.match(page.url(),/quadro=/);});
  await step(label+' sem erros de página',async()=>assert.deepEqual(errors,[]));
  await page.close();
}
try { await testHome(browser,B); await testFirstAccess(browser,B); }
finally { await browser.close(); }
for(const [s,n] of results)console.log(s.padEnd(7),n);
process.exitCode=results.some(([s])=>s!=='ok')?1:0;
