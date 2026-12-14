// Dados sintéticos compartilhados pelas duas propostas (mesmo conteúdo do laboratório v7/tests/laboratorio).
export const hoje = {iso:'2026-12-14', longo:'Segunda-feira, 14 de dezembro', curto:'14 dez'};
export const pintura = {titulo:'Janela para a serra', paleta:'musgo', pontos:7, fase:2, faseNome:'A forma aparece', hoje:0};
export const quadros = [
  {id:'quarto', nome:'Quarto', arte:'bed', cor:'#8f9a72',
   tarefas:[{t:'Trocar a lâmpada do abajur', d:'Hoje', due:'hoje'},{t:'Separar roupas para doação', d:'16 dez', sub:[1,3]}],
   concluidas:1, metas:[], rotinas:[], notas:1},
  {id:'casa', nome:'Casa', arte:'house', cor:'#c2a15a', desc:'Referências de medidas fictícias',
   tarefas:[{t:'Pagar a conta de luz', d:'Hoje', due:'hoje'},{t:'Medir a sala', d:'2 jan', sub:[1,2], pin:true, links:1}],
   concluidas:0,
   metas:[{t:'Planejar a estante', cur:2, tgt:5, un:'prateleiras', d:'31 dez', pin:true, links:2}],
   rotinas:[{t:'Revisar medidas', f:'Diária', estado:'pendente'},{t:'Organizar estante', f:'Semanal', estado:'pausada'}],
   notasLista:[{t:'Medidas', trecho:'Prateleira · Revisar · 80 cm', pin:true}], notas:1},
  {id:'amigos', nome:'Amigos', arte:'cups', cor:'#b9897a',
   tarefas:[{t:'Combinar o almoço de fim de ano com a turma da faculdade e confirmar o restaurante antes de sexta', d:'18 dez', pin:true},{t:'Devolver o livro emprestado', d:''}],
   concluidas:0, metas:[{t:'Cartas escritas à mão', cur:3, tgt:12, un:'cartas'}], rotinas:[], notas:0},
  {id:'vida', nome:'Vida pessoal', arte:'leaf', cor:'#7f9aa0',
   tarefas:[{t:'Marcar consulta de rotina', d:'13 dez', due:'atrasada'}],
   concluidas:0, metas:[{t:'Ler livros este ano', cur:9, tgt:12, un:'livros', d:'31 dez'}],
   rotinas:[{t:'Regar as plantas', f:'Diária', estado:'pendente'}], notas:1},
  {id:'trabalho', nome:'Trabalho', arte:'lamp', cor:'#a99bb0',
   tarefas:[{t:'Responder o formulário de férias', d:'12 dez', due:'atrasada'},{t:'Revisar a apresentação do trimestre', d:'15 dez', sub:[2,3]}],
   concluidas:1, metas:[{t:'Cursos concluídos', cur:1, tgt:3, un:'cursos'}],
   rotinas:[{t:'Planejar a semana', f:'Semanal', estado:'feita'}], notas:0},
];
export const notaRecente = {t:'Lista de leituras', quadro:'Vida pessoal', trecho:'O jardim'};
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const proxima = q => q.tarefas.find(t=>t.due==='atrasada') || q.tarefas.find(t=>t.due==='hoje') || q.tarefas[0];
// Itens de "hoje": atrasados e com prazo hoje, mais rotinas pendentes.
export const doDia = () => quadros.flatMap(q => [
  ...q.tarefas.filter(t=>t.due).map(t=>({...t, tipo:'tarefa', quadro:q.nome})),
  ...q.rotinas.filter(r=>r.estado==='pendente').map(r=>({t:r.t, d:r.f, tipo:'rotina', quadro:q.nome})),
]).sort((a,b)=>(a.due==='atrasada'?0:a.due==='hoje'?1:2)-(b.due==='atrasada'?0:b.due==='hoje'?1:2));
