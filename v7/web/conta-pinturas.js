// A conta usa o mesmo canal admitido que o editor. A assinatura da cópia é verificada no banco.
export async function readPaintingBackup(file,identity){
  if(file.size>8*1024*1024)throw Object.assign(Error(),{code:'size'});
  let backup;try{backup=JSON.parse(await file.text());}catch{throw Object.assign(Error(),{code:'invalid'});}
  if(backup?.format!=='entrequadros-pinturas'||backup.version!==1||!Array.isArray(backup.payload?.paintings)||
      !Array.isArray(backup.payload?.events)||backup.payload.owner!==identity||typeof backup.signature!=='string'||!(/^[a-f0-9]{64}$/).test(backup.signature))
    throw Object.assign(Error(),{code:'invalid'});
  return backup;
}

export function connectPaintingBackup({identity, rpc, ensure, onAuthError}) {
  const input = document.querySelector('#art-file');
  const box = document.querySelector('#art-status');
  const dialog = document.querySelector('#art-restore-dialog');
  const confirm = dialog.querySelector('[data-action="confirm-art-restore"]');
  const cancel = dialog.querySelector('[data-action="cancel-art-restore"]');
  const error = dialog.querySelector('[role="alert"]');
  let pending = null;
  let ticket = 0;
  let saving = false;

  function status(message, failed=false) {
    box.textContent=message;
    box.classList.toggle('error',failed);
  }
  function reset() {
    ++ticket;pending=null;input.value='';
    if (dialog.open) dialog.close();
    input.focus();
  }
  function failure(e) {
    if (e.code==='conflict') return 'Sua galeria mudou ou já contém uma história diferente. Confira a galeria antes de restaurar.';
    if (e.code==='invalid'||e.code==='size') return 'A cópia é incompatível, excede os limites ou não pertence a esta conta.';
    return 'Não foi possível confirmar a resposta. Tente novamente para consultar o mesmo pedido.';
  }
  const download=document.querySelector('[data-action="export-art"]');
  download.addEventListener('click', async () => {
    if(download.disabled)return;
    download.disabled=true;status('Preparando a cópia de pinturas…');
    try {
      const backup=await rpc('eq_v7_export',{});ensure(identity);
      if(backup?.format!=='entrequadros-pinturas'||backup.version!==1||typeof backup.signature!=='string')
        throw Object.assign(Error(),{code:'invalid'});
      const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
      const a=document.createElement('a');
      a.href=url;a.download='entrequadros-pinturas-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      status('Download da cópia particular de pinturas solicitado.');
    } catch(e){if(!onAuthError(e))status(failure(e),true);}
    finally {if(download.isConnected)download.disabled=false;}
  });
  input.addEventListener('change',async ()=>{
    const file=input.files?.[0];
    if(!file||saving)return;
    const my=++ticket;pending=null;
    try {
      const backup=await readPaintingBackup(file,identity);
      const state=await rpc('eq_v7_state',{clock:true});ensure(identity);
      if(my!==ticket)return;
      pending={operation_id:crypto.randomUUID(),expected_art_version:state.art_version,backup};
      document.querySelector('#art-restore-summary').textContent=file.name+' · '+backup.payload.paintings.length+
        ' pintura(s), '+backup.payload.events.length+' pincelada(s). O servidor verificará a assinatura.';
      error.textContent='';confirm.disabled=false;cancel.disabled=false;status('');
      dialog.showModal();cancel.focus();
    }catch(e){if(my===ticket&&!onAuthError(e)){status(failure(e)+' A galeria foi preservada.',true);input.value='';}}
  });
  cancel.addEventListener('click',()=>{if(!saving)reset();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(!saving)reset();});
  confirm.addEventListener('click',async()=>{
    if(!pending||saving||!dialog.open)return;
    saving=true;confirm.disabled=true;cancel.disabled=true;
    try {
      const value=await rpc('eq_v7_import',pending);ensure(identity);
      if(!Number.isSafeInteger(value?.art_version))throw Object.assign(Error(),{code:'network'});
      reset();status('Cópia de pinturas confirmada. Seu caderno foi preservado.');
    }catch(e){
      if(!onAuthError(e)){
        error.textContent=failure(e);
        confirm.disabled=!['network'].includes(e.code);
      }
    }finally{saving=false;cancel.disabled=false;if(confirm.disabled&&dialog.open)cancel.focus();}
  });
}
