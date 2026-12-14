import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
const source=await fs.readFile(new URL('../web/destino.js',import.meta.url),'utf8');
const state=new Map();
globalThis.location=new URL('https://piloto-teste.invalid/quadros?quadro=um&item=dois');
globalThis.sessionStorage={setItem:(k,v)=>state.set(k,v),getItem:k=>state.get(k),removeItem:k=>state.delete(k)};
const {editorPath,privatePath,safeDestination,rememberDestination,takeDestination,forgetDestination}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('somente destinos do caderno e parâmetros de navegação locais',()=>{
 assert.equal(safeDestination('/quadros?quadro=Q_1&item=T-2&subtarefa=S3&code=exemplo'),'/quadros?quadro=Q_1&item=T-2&subtarefa=S3');
 assert.equal(safeDestination('/quadrinho?renomear=1&outra=sim'),'/quadrinho?renomear=1');
 for(const s of ['/entrar','//outro.invalid/diario','/auth/callback?code=teste','https://alguem@piloto-teste.invalid/quadros','data:text/html,teste'])assert.equal(safeDestination(s),'/quadros');
 assert.equal(safeDestination('/quadros?item=T'),'/quadros');
 assert.equal(safeDestination('/quadros?visao=foco&periodo=proximos&code=teste'),'/foco?periodo=proximos');
 assert.equal(safeDestination('/quadros?visao=foco&periodo=hoje&quadro=Casa'),'/foco');
 assert.equal(safeDestination('/quadros?visao=busca&quadro=Q_1&q=privado'),'/quadros?visao=busca&quadro=Q_1');
 assert.equal(safeDestination('/quadros?visao=busca&quadro=a%20b'),'/quadros?visao=busca');
 assert.equal(safeDestination('/quadros/?visao=calendario'),'/quadros?visao=calendario');
 assert.equal(safeDestination('/quadros?visao=calendario&code=teste'),'/quadros?visao=calendario');
 assert.equal(safeDestination('/quadros?visao=busca&busca=teste'),'/quadros?visao=busca');
 assert.equal(safeDestination('/quadros?visao=desconhecida&quadro=quarto'),'/quadros?quadro=quarto');
});
test('revisão aceita um quadro e retoma somente dentro da identidade validada',()=>{
 const path='/quadros?visao=revisao&quadro=Casa-01';
 assert.equal(safeDestination('/quadros?item=T&quadro=Casa-01&visao=revisao&texto=amostra#nota'),path);
 for(const input of ['','&quadro=','&quadro=a%2Fb','&quadro=Casa&quadro=Quarto']){
   assert.equal(safeDestination('/quadros?visao=revisao'+input),'/quadros');
 }
 const initial=globalThis.location;
 try{
   globalThis.location=new URL(path,initial);
   rememberDestination('A');assert.equal(takeDestination('A'),path);
   rememberDestination('A');assert.equal(takeDestination('B'),'/quadros');
 }finally{globalThis.location=initial;forgetDestination()}
});
test('destino só é retomado pela identidade esperada e uma única vez',()=>{
 rememberDestination('A');assert.equal(takeDestination('A'),'/quadros?quadro=um&item=dois');
 assert.equal(takeDestination('A'),'/quadros');
 rememberDestination('A');assert.equal(takeDestination('B'),'/quadros');
 rememberDestination(null);forgetDestination();assert.equal(takeDestination('A'),'/quadros');
});

test('sinais repetidos de expiração preservam a identidade do destino',()=>{
 rememberDestination('A');rememberDestination(null);
 assert.equal(takeDestination('B'),'/quadros');
});

test('Foco é um destino privado do caderno com um único período opcional',()=>{
 assert.equal(privatePath('/foco/'),true);
 assert.equal(editorPath('/foco'),true);
 assert.equal(editorPath('/quadrinho'),false);
 for(const base of ['/foco','/quadros?visao=foco']){
   const join=base.includes('?')?'&':'?';
   for(const [query,want] of [['','/foco'],['periodo=hoje','/foco'],['periodo=outro','/foco'],
      ['periodo=proximos&item=T&code=teste#nota','/foco?periodo=proximos'],['periodo=proximos&periodo=hoje','/foco']]){
     assert.equal(safeDestination(base+join+query),want);
   }
 }
 assert.equal(safeDestination('/quadrinho'),'/quadrinho');
 assert.equal(safeDestination('https://outro.invalid/foco'),'/quadros');
 assert.equal(takeDestination('A'),'/quadros');
});
test('destino antigo do Foco continua vinculado ao dono durante a atualização',()=>{
 const old=globalThis.location;
 try{
   globalThis.location=new URL('/quadros?visao=foco&periodo=proximos',old);
   state.set('eq.v7.destino.login',JSON.stringify({identity:'A',path:location.pathname+location.search}));
   rememberDestination(null);assert.equal(takeDestination('B'),'/quadros');
   rememberDestination('A');assert.equal(takeDestination('A'),'/foco?periodo=proximos');
   globalThis.location=new URL('/quadrinho',old);
   rememberDestination(null);assert.equal(takeDestination('A'),'/quadrinho');
 }finally{globalThis.location=old;forgetDestination()}
});
