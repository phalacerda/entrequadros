// Os documentos do caderno (iframe), da moldura do app e das páginas públicas usam nomes de variáveis
// diferentes, mas devem compartilhar os mesmos valores (DESIGN.md · Tokens).
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
const read=name=>fs.readFile(new URL('../web/'+name,import.meta.url),'utf8');
const [editor,shell,site]=await Promise.all(['editor.css','quadrinho.css','site.css'].map(read));
function block(css,selector,from=0){
  const start=css.indexOf(selector,from);assert.ok(start>=0,'bloco ausente: '+selector);
  const open=css.indexOf('{',start),close=css.indexOf('}',open);
  return Object.fromEntries([...css.slice(open+1,close).matchAll(/--([\w-]+)\s*:\s*([^;]+);?/g)].map(m=>[m[1],m[2].trim()]));
}
const light={editor:block(editor,':root {'),shell:block(shell,'.q7App{color-scheme:light'),site:block(site,':root{color-scheme')};
const dark={editor:block(editor,':root[data-theme=dark] {'),shell:block(shell,'.q7App[data-theme=dark]'),site:block(site,':root{',site.indexOf('prefers-color-scheme:dark'))};
// papel semântico → nome em cada arquivo [editor, moldura, público]
const roles={
  fundo:['canvas','paper','paper'], superficie:['paper','card','surface'], tinta:['ink','ink','ink'],
  tintaSuave:['muted','soft','muted'], linha:['line','line','line'], musgo:['green','green','moss'],
  sobreMusgo:['greenText','light','onmoss'], lavado:['side','wash','wash'], foco:['focus','focus','focus'],
};
for(const [theme,sets] of [['claro',light],['escuro',dark]])test('tokens '+theme+' iguais nos três documentos',()=>{
  for(const [role,[e,s,p]] of Object.entries(roles)){
    assert.equal(sets.shell[s],sets.editor[e],role+' (moldura)');
    assert.equal(sets.site[p],sets.editor[e],role+' (público)');
  }
});
test('serifa compartilhada',()=>{
  assert.equal(light.shell.serif,light.editor.serif);
  assert.equal(light.site.serif,light.editor.serif);
});
test('modo escuro do caderno é igual com tema explícito e preferência do sistema',()=>{
  assert.deepEqual(block(editor,':root:not([data-theme]) {'),dark.editor);
});
