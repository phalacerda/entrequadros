"""Empacota o caderno v7 e o canário de manutenção para Pages Advanced Mode."""
import argparse
import base64
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import warnings
import zlib
from tempfile import NamedTemporaryFile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
PROJECT = "https://fixture-supabase.example.invalid"
INFO = b"entrequadros/pages/pilot/v1"

ALLOWED = {
    'index.html','404.html','quadro.html','robots.txt','editor.js','shell.js','auth.js','plano.js',
    'site.css','editor.css','caderno-vistas.js','escolhas-hoje.js','revisao-projecao.js','caderno-vistas.css','editor-bridge.js','validation.js','config.js',
    'assets/bed.svg','assets/leaf.svg','assets/house.svg','assets/lamp.svg','assets/cups.svg',
    'assets/emblema.svg','assets/google-g.svg','arte.js','icones.js','quadrinho.js','quadrinho.css','conta-pinturas.js','destino.js','caderno-shell.js',
    'pintura-ia.js','pintura-ia.css',
    'primeiro-acesso.js','primeiro-acesso.css',
    'pagina-inicial.js','pagina-inicial.css',
}
MIME = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
        '.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'}
SENTINEL = """<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'"><title>Indisponível</title><p>Conteúdo indisponível.</p></html>"""
STATIC_HEADERS = """/*
  Cache-Control: private, no-store, max-age=0
  CDN-Cache-Control: no-store
  Cloudflare-CDN-Cache-Control: no-store
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex, nofollow, noarchive
"""

def resource(name):
    path=HERE/name
    if path.is_file():return path.read_text()
    raise ValueError('Fonte do Worker ausente.')

def b64(data):
    return base64.b64encode(data).decode('ascii')

def emit(output,bundle):
    output=Path(output).resolve()
    if output.suffix!='.zip':raise ValueError('Use um novo arquivo .zip.')
    template=resource('worker.mjs')
    if template.count('__EQ_BUNDLE__')!=1:raise ValueError('Template do Worker inesperado.')
    script=template.replace('__EQ_BUNDLE__',json.dumps(bundle,ensure_ascii=True,separators=(',',':')))
    members={'_worker.js':script,'_routes.json':'{"version":1,"include":["/*"],"exclude":[]}',
             '_headers':STATIC_HEADERS,'index.html':SENTINEL,'404.html':SENTINEL}
    output.parent.mkdir(parents=True,exist_ok=True)
    with NamedTemporaryFile(dir=output.parent, prefix='.upload-',delete=False) as tmp:
        tmp_path=Path(tmp.name)
    try:
        with ZipFile(tmp_path,'w') as arc:
            for name,content in members.items():
                info=ZipInfo(name,(2026,1,1,0,0,0));info.compress_type=ZIP_DEFLATED
                info.external_attr=0o100644<<16
                arc.writestr(info,content.encode())
        with ZipFile(tmp_path) as arc:
            if arc.testzip() is not None or set(arc.namelist())!=set(members):raise ValueError('ZIP inválido.')
        # Criação exclusiva. Inclusive um nome de saída igual ao ZIP-base é recusado.
        try:os.link(tmp_path,output)
        except FileExistsError:raise ValueError('O destino já existe. Escolha outro nome.') from None
    finally:tmp_path.unlink(missing_ok=True)
    return output

def application(public_key):
    if not re.fullmatch(r'sb_publishable_[A-Za-z0-9_-]{12,256}', public_key):
        raise ValueError('Informe a chave PUBLICÁVEL do projeto.')
    root = HERE / 'web'
    present = {p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    if present != ALLOWED:
        raise ValueError('Distribuição divergente: '+str(sorted(present.symmetric_difference(ALLOWED))))
    assets = {}
    for name in sorted(ALLOWED):
        path = root / name
        if path.is_symlink() or root.resolve() not in path.resolve().parents:
            raise ValueError('Ativo fora da distribuição.')
        assets['/' + name] = {'type': MIME[path.suffix], 'body':path.read_text()}
    assets['/config.js']['body'] = 'export const config=Object.freeze('+json.dumps({'supabaseUrl':PROJECT, 'publishableKey':public_key})+');'
    return assets

def build_canary(output):
    assets = {p:{'type':MIME['.html'],'body':SENTINEL} for p in ('/index.html','/404.html')}
    assets['/index.html']['body']=SENTINEL.replace('Conteúdo indisponível.', 'Canário v7. Manutenção privada.')
    assets['/sinal.css']={'type':MIME['.css'],'body':'/* canario v7 */'}
    return emit(output,{'kind':'canary','assets':assets})

def seal(assets,secret):
    if not re.fullmatch(r'[A-Za-z0-9_-]{43}',secret):raise ValueError('O segredo deve ter 43 caracteres aleatórios em base64url, sem preenchimento.')
    salt=secrets.token_bytes(16)
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from cryptography.hazmat.primitives.kdf.hkdf import HKDF
        from cryptography.hazmat.primitives.hashes import SHA256
    except ImportError:
        # Apenas a entrada padrão do subprocesso transporta os dados da compilação.
        if not shutil.which('node'):raise ValueError('Instale cryptography para Python ou use Node.js 18+ no computador de empacotamento.') from None
        program="""const fs=require('node:fs'),c=require('node:crypto');
const input=JSON.parse(fs.readFileSync(0,'utf8')),salt=Buffer.from(input.salt,'base64');
const key=c.hkdfSync('sha256',Buffer.from(input.secret),salt,Buffer.from('entrequadros/pages/pilot/v1'),32);
const out={};
let seq=0;
for(const [path,asset] of Object.entries(input.assets)){
  const iv=Buffer.alloc(12);iv.writeUInt32BE(++seq,8);
  const cipher=c.createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(path));
  const encrypted=Buffer.concat([cipher.update(asset.body,'utf8'),cipher.final(),cipher.getAuthTag()]);
  out[path]={type:asset.type,iv:iv.toString('base64'),encrypted:encrypted.toString('base64')};
}
process.stdout.write(JSON.stringify(out));"""
        proc=subprocess.run(['node','-e',program],input=json.dumps({'secret':secret,'salt':b64(salt),'assets':assets}).encode(),capture_output=True)
        if proc.returncode:raise ValueError('A criptografia local não concluiu.') from None
        result=json.loads(proc.stdout)
    else:
        key=HKDF(algorithm=SHA256(),length=32,salt=salt,info=INFO).derive(secret.encode())
        cipher=AESGCM(key);result={}
        for counter,(path,asset) in enumerate(assets.items(),1):
            # Um salt aleatório por pacote deriva uma nova chave; os IVs sob a mesma chave são distintos.
            iv=counter.to_bytes(12,'big')
            result[path]={'type':asset['type'],'iv':b64(iv),'encrypted':b64(cipher.encrypt(iv,asset['body'].encode(),path.encode()))}
    return {'kind':'pilot','salt':b64(salt),'assets':result}

def build_pilot(output, public_key, secret):
    return emit(output,seal(application(public_key),secret))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--saida', required=True, type=Path)
    p.add_argument('--canario',action='store_true',help='Gerar somente sentinelas de manutenção, sem aplicação.')
    args = p.parse_args()
    if args.canario:
        out=build_canary(args.saida)
        print(out.name,hashlib.sha256(out.read_bytes()).hexdigest())
        return
    if not sys.stdin.isatty():
        raise ValueError('Use um terminal interativo com entrada oculta.')
    key = os.environ.get('SUPABASE_PUBLISHABLE_KEY') or input('Chave publicável Supabase: ').strip()
    warnings.simplefilter('error', getpass.GetPassWarning)
    secret = getpass.getpass('Senha vigente do piloto, PILOT_SECRET (entrada oculta): ')
    if secret != getpass.getpass('Repita a senha do piloto: '):
        raise ValueError('As entradas não coincidem.')
    out = build_pilot(args.saida, key, secret)
    print(out.name, hashlib.sha256(out.read_bytes()).hexdigest())

if __name__=='__main__':
    try:main()
    except getpass.GetPassWarning:raise SystemExit('Entrada oculta indisponível. Use um terminal local.') from None
    except (ValueError,OSError,EOFError) as e:raise SystemExit(str(e))
