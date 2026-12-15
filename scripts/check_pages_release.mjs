import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = await mkdtemp(path.join(tmpdir(), 'eq-release-test-'));
const out = path.join(dir, 'dist');
const secret = randomBytes(32).toString('base64url');
const key = 'sb_publishable_' + randomBytes(20).toString('base64url');
const project = 'testfixtureonly12345';
const main = 'entreq-fixture.pages.dev';
const custom = 'entrequadros.phlacerda.com';
try {
  const built = spawnSync('python3', ['scripts/build_pages_release.py', out], {
    cwd: root, env: {...process.env, SUPABASE_PROJECT_REF: project, SUPABASE_PUBLISHABLE_KEY: key, PILOT_SECRET: secret, PAGES_PILOT_HOST: main}, encoding: 'utf8',
  });
  assert.equal(built.status, 0, built.stderr);
  const source = await readFile(path.join(out, '_worker.js'), 'utf8');
  assert(!source.includes(secret));
  assert(!source.includes('fixture-supabase.example.invalid'));
  assert(!source.includes('entreqfixture00000000'));
  globalThis.fetch = () => { throw new Error('Rede externa não permitida neste teste'); };
  const {default: worker} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const env = {PILOT_SECRET: secret, SUPABASE_PUBLISHABLE_KEY: key, PILOT_HOST:main, EQ_ADMISSION_KEY: randomBytes(32).toString('base64url')};
  const auth = 'Basic ' + Buffer.from('piloto:' + secret).toString('base64');
  const request = (host, pathname, options = {}, bindings = env) => worker.fetch(new Request('https://' + host + pathname, options),bindings);
  for(const host of [main,custom]) {
    const denied = await request(host,'/quadros');
    assert.equal(denied.status, host === main ? 401 : 200);
    assert.equal(denied.headers.has('www-authenticate'), host === main);
    assert.match(denied.headers.get('cache-control'),/no-store/);
    assert.equal((await request(host,'/quadros',{headers:{authorization:auth}})).status,200);
    const css = await request(host,'/caderno-vistas.css',{headers:{authorization:auth}});
    assert.equal(css.status,200);
    assert.equal(await css.text(),await readFile(path.join(root,'v7/web/caderno-vistas.css'),'utf8'));
    const config = await request(host,'/config.js',{headers:{authorization:auth}});
    assert.match(config.headers.get('content-security-policy'),new RegExp(project + '\\.supabase\\.co'));
    assert((await config.text()).includes(key));
    const other = host === main ? custom : main;
    const api = (origin, headers = {}) => request(host,'/api/caderno',{method:'POST',headers:{
      ...(host === main ? {authorization:auth} : {}),origin:'https://'+origin,'content-type':'application/json',...headers,
    },body:'{}'});
    assert.equal((await api(other)).status,403);
        const invalid = await api(host, {'x-eq-session':'invalid'});
    assert.equal(invalid.status,401);
    assert.equal(invalid.headers.has('www-authenticate'),false);
    assert.equal((await api(host)).status,401);
  }
  assert.equal((await request('unknown.example.invalid','/quadros',{headers:{authorization:auth}})).status,404);
  assert.equal((await request(custom,'/quadros',{headers:{authorization:auth}},{...env,PILOT_SECRET:undefined})).status,503);
  console.log('Pacote criptografado: dois endereços, filtros de origem, Google no domínio próprio, senha no piloto antigo, conteúdo e falha fechada, sem rede externa.');
} finally {
  await rm(dir,{recursive:true,force:true});
}
