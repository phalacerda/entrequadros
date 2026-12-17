// Capturas de evidência das pinturas por IA no laboratório sintético (somente teste).
// As imagens dentro das capturas são desenhos procedurais (v7/tests/laboratorio/pinturas/gerar.py), não resultados do Gemini.
// Uso: servidor do laboratório na porta 8420, depois `node v7/tests/laboratorio/pinturas-capturas.mjs [pasta]`.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const require=createRequire(import.meta.url);
let playwright;
try{playwright=require('playwright');}catch{playwright=require(require('node:child_process').execSync('npm root -g').toString().trim()+'/playwright');}
const B=process.env.EQ_LAB||'http://127.0.0.1:8420';
const CASA='35ca2a8e-1dec-4c90-a278-d9d079be23c5';
const OUT=path.resolve(process.argv[2]||'docs/pinturas-ia/capturas');
fs.mkdirSync(OUT,{recursive:true});
const lab=q=>fetch(B+'/__lab/pintura?'+q).then(r=>r.json());
const reset=async q=>{await fetch(B+'/__lab/reset');return lab(q);};
const frame=p=>p.frames().find(f=>f.url().includes('quadro.html'));
const wait=(p,ms)=>p.waitForTimeout(ms);
const browser=await playwright.chromium.launch();
const sizes={desktop:{width:1440,height:900},'390':{width:390,height:844}};
const shots=[];
async function shot(page,name,opts={}){const file=path.join(OUT,name+'.png');await page.screenshot({path:file,...opts});shots.push(name);}
async function enter(size,scheme,pathname='/quadros?quadro='+CASA){
  const ctx=await browser.newContext({viewport:sizes[size],deviceScaleFactor:2,colorScheme:scheme,hasTouch:size==='390'});
  const page=await ctx.newPage();
  await page.goto(B+'/entrar');await page.click('text=Continuar com Google');await page.click('text=Caderno sintético A');
  await page.waitForURL(/\/quadros/);await wait(page,700);
  if(pathname!=='/quadros')await page.goto(B+pathname);
  await wait(page,1800);
  return {ctx,page};
}
async function until(h,re,timeout=15000){
  const t=Date.now();
  while(Date.now()-t<timeout){if(re.test(await h.locator('.paintStatus').innerText().catch(()=>'')))return;await new Promise(r=>setTimeout(r,250));}
  throw new Error('estado não alcançado: '+re);
}
async function boardPreview(size,scheme,{palette='argila',subject='luminárias',mode='ok'}={}){
  await reset('modo=on&geracao=on&chave=on&provedor='+mode);
  const {ctx,page}=await enter(size,scheme);const f=frame(page);
  await f.locator('[data-paint-open=board]').click();await f.locator('dialog.paintDialog[open]').waitFor();
  await f.locator('input[name=palette][value='+palette+']').check();
  await f.locator('#paintSubject').fill(subject);
  await f.locator('[data-paint=generate]').click();
  return {ctx,page,f};
}

for(const size of ['desktop','390'])for(const scheme of ['light','dark']){
  const tag=size+'-'+(scheme==='light'?'claro':'escuro');
  // Capa: prévia pronta lado a lado com a atual.
  {const {ctx,page,f}=await boardPreview(size,scheme);
   await until(f,/prévia está pronta/);await f.locator('[data-role=preview] img').waitFor();await wait(page,300);
   await shot(page,'quadro-previa-'+tag);
   await f.locator('[data-paint=apply]').click();await until(f,/Capa aplicada/);await f.locator('.paintClose').click();await wait(page,500);
   await shot(page,'quadro-capa-aplicada-'+tag);
   await page.goto(B+'/quadros');await wait(page,2200);
   await shot(page,'visao-geral-capa-'+tag,size==='390'?{fullPage:false}:{});
   if(size==='390'){await frame(page).locator('.tile:has-text("Casa")').scrollIntoViewIfNeeded();await wait(page,300);await shot(page,'visao-geral-placa-'+tag);}
   await ctx.close();}
  // Erro do provedor (recusa) e resultado incerto.
  {const {ctx,page,f}=await boardPreview(size,scheme,{mode:'recusa'});
   await until(f,/recusou/);await shot(page,'quadro-erro-recusa-'+tag);await ctx.close();}
  // Quadrinho: aplicar e mostrar a obra na fase atual (3 de 5 no laboratório) e nas miniaturas.
  {await reset('modo=on&geracao=on&chave=on&provedor=ok');
   const {ctx,page}=await enter(size,scheme,'/quadrinho');
   await page.locator('[data-paint-open=quadrinho]').click();await page.locator('dialog.paintDialog[open]').waitFor();
   await page.locator('#paintSubject').fill('árvores');
   await page.locator('input[name=palette][value=musgo]').check();
   await page.locator('[data-paint=generate]').click();await until(page,/prévia está pronta/);
   await page.locator('[data-role=preview] svg[data-custom=true]').waitFor();await wait(page,300);
   await shot(page,'quadrinho-previa-'+tag);
   await page.locator('[data-paint=apply]').click();await until(page,/pinceladas e a fase continuam/);await page.locator('.paintClose').click();await wait(page,600);
   await page.evaluate(()=>scrollTo(0,0));await shot(page,'quadrinho-aplicada-'+tag,size==='390'?{}:{fullPage:true});
   if(size==='390'){await page.locator('.phasePanel').scrollIntoViewIfNeeded();await wait(page,300);await shot(page,'quadrinho-fases-'+tag);}
   await ctx.close();}
}
// Resultado incerto (celular, claro).
{await reset('modo=on&geracao=on&chave=on&provedor=travar&espera=1&incerto=2');
 const {ctx,page}=await enter('390','light');const f=frame(page);
 await f.locator('[data-paint-open=board]').click();await f.locator('[data-paint=generate]').click();await wait(page,2600);
 await f.locator('.paintClose').click();await wait(page,300);
 await f.locator('[data-paint-open=board]').click();await until(f,/Não sabemos/);
 await shot(page,'quadro-incerto-390-claro');await ctx.close();}
// A mesma obra nas cinco fases (desktop e coluna de celular), para cada paleta: adaptação determinística de UMA imagem.
{const ctx=await browser.newContext({viewport:{width:1300,height:760},deviceScaleFactor:2});const page=await ctx.newPage();
 const arte=fs.readFileSync(new URL('../../web/arte.js',import.meta.url),'utf8');
 for(const palette of ['musgo','argila','ardosia']){
   const subject={musgo:'árvores',argila:'prédios',ardosia:'sistema solar'}[palette];
   const generator=fileURLToPath(new URL('./pinturas/gerar.py',import.meta.url));
   const raw=execFileSync('python3',[generator,palette,subject]).toString('base64');
   await page.setContent('<body style="margin:0;padding:12px;background:#efe9da;font:13px system-ui;color:#24302a"><div id=g style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px"></div></body>');
   await page.addScriptTag({content:arte});
   await page.evaluate(([img,palette])=>{
     const names=['Fase 1 · Tela em branco','Fase 2 · Primeiras pinceladas','Fase 3 · A forma aparece','Fase 4 · Camadas de cor','Fase 5 · Pintura completa'];
     for(let i=0;i<5;i++){const d=document.createElement('figure');d.style.margin='0';d.innerHTML=window.quadrinhoArt(i,palette,'data:image/jpeg;base64,'+img)+'<figcaption>'+names[i]+'</figcaption>';document.getElementById('g').append(d);}
     const note=document.createElement('p');note.textContent='Fixture sintética '+palette+' — não é resultado do Gemini. Uma imagem, cinco fases por filtros determinísticos.';document.getElementById('g').append(note);
   },[raw,palette]);
   await wait(page,400);await shot(page,'fases-'+palette,{fullPage:true});
   await page.setViewportSize({width:390,height:760});
   await page.evaluate(()=>{document.getElementById('g').style.gridTemplateColumns='1fr';});
   await page.evaluate(()=>{const g=document.getElementById('g');[...g.children].forEach((c,i)=>{if(![0,2,4,5].includes(i))c.remove();});});
   await wait(page,300);await shot(page,'fases-'+palette+'-390',{fullPage:true});
   await page.setViewportSize({width:1300,height:760});
 }
 await ctx.close();}
await browser.close();
console.log(shots.length+' capturas em '+OUT);
