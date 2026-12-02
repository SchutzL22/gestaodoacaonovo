import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCircleCheck, faCircleXmark, faPenToSquare, faTrash, faXmark, faFloppyDisk
} from '@fortawesome/free-solid-svg-icons';
import api, { listarPaginaDoacoes, validarDoacao, editarDoacao, deletarDoacao } from '../../services/api';
import toast from 'react-hot-toast';

function StatusBadge({ status }) {
  const cfg = {
    'Pendente':   { cls: 'badge-warning', label: 'Pendente' },
    'Aprovada':   { cls: 'badge-success', label: 'Aprovada' },
    'Reprovada':  { cls: 'badge-danger',  label: 'Reprovada' },
    'Aguardando Correção': { cls: 'badge-primary', label: 'Ag. Correção' }
  };
  const { cls = 'badge-muted', label = status } = cfg[status] || {};
  return <span className={`badge ${cls}`}>{label}</span>;
}

function fmtNum(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2))).replace('.', ',');
}

function resumirCalculoHomologacao(doacao) {
  const items = doacao.items || [];
  const totalQtd = items.length
    ? items.reduce((sum, it) => sum + Number(it.quantity || 0), 0)
    : Number(doacao.quantidade || 0);
  const camp = doacao.campaign || null;
  const unidade = camp?.donationUnit || camp?.unidadeDoacao || items[0]?.unit || 'unidades';
  const role = doacao.user?.role || doacao.userRole || 'CIVIL';
  const isAluno = role === 'ALUNO';
  const hasRule = Boolean(camp && camp.hoursPerUnit !== null && camp.hoursPerUnit !== undefined);
  const equivalencia = hasRule ? Number(camp.hoursPerUnit) : 0;
  const limite = camp?.hoursLimit !== null && camp?.hoursLimit !== undefined ? Number(camp.hoursLimit) : null;

  if (!isAluno) {
    return {
      totalQtd,
      unidade,
      role,
      isAluno: false,
      hasRule,
      equivalencia,
      limite,
      bruto: 0,
      finalHoras: 0,
      descricaoCalculo: `Doador com perfil ${role}: gera comprovante solidário sem horas complementares (0 h).`,
    };
  }

  if (!hasRule) {
    return {
      totalQtd,
      unidade,
      role,
      isAluno: true,
      hasRule: false,
      equivalencia: 0,
      limite: null,
      bruto: 0,
      finalHoras: 0,
      descricaoCalculo: 'Doação sem campanha vinculada. Horas no comprovante: 0 h.',
    };
  }

  const bruto = Number((totalQtd * equivalencia).toFixed(2));
  const finalHoras = limite !== null ? Number(Math.min(bruto, limite).toFixed(2)) : bruto;
  const regraTexto = `${fmtNum(totalQtd)} ${unidade} recebidos × ${fmtNum(equivalencia)} h/${unidade} = ${fmtNum(bruto)} h.`;
  const limiteTexto = limite !== null ? ` Limite por doação: ${fmtNum(limite)} h.` : ' Sem limite por doação.';

  return {
    totalQtd,
    unidade,
    role,
    isAluno: true,
    hasRule: true,
    equivalencia,
    limite,
    bruto,
    finalHoras,
    descricaoCalculo: `${regraTexto}${limiteTexto} Horas no comprovante: ${fmtNum(finalHoras)} h.`,
  };
}

export default function ValidarDoacoesPage() {
  const [doacoes, setDoacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(null);
  const [aprovando, setAprovando] = useState(null);
  const [editForm, setEditForm] = useState({ matricula: '', tipoItem: '', quantidade: '' });

  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(0);
  const [revisao, setRevisao] = useState(0);
  const [erro, setErro] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listarPaginaDoacoes(pagina, 25, controller.signal)
      .then(({ doacoes, totalPages }) => {
        if (controller.signal.aborted) return;
        if (pagina > Math.max(1, totalPages)) {
          setPagina(Math.max(1, totalPages));
          return;
        }
        setLoading(false);
        setPaginas(totalPages);
        setDoacoes(doacoes);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setErro(true);
        }
      });
    return () => controller.abort();
  }, [pagina, revisao]);

  function mudarPagina(proxima) {
    setLoading(true);
    setPagina(proxima);
  }

  function recarregar() {
    setErro(false);
    setLoading(true);
    setRevisao(valor => valor + 1);
  }

  async function handleValidar(id, status) {
    let motivoReprovacao = '';
    if (status === 'REPROVADA') {
      const motivo = window.prompt('Informe o motivo da reprovação:');
      if (motivo === null) return;
      motivoReprovacao = motivo.trim();
      if (!motivoReprovacao) { toast.error('Informe o motivo da reprovação.'); return; }
    }
    setSalvando(true);
    try {
      const res = await validarDoacao(id, status, motivoReprovacao);
      const horasGravadas = res?.donation?.hoursEarned;
      setAprovando(null);
      recarregar();
      toast.success(
        status === 'APROVADA'
          ? `Doação aprovada! ${horasGravadas !== undefined ? `(${fmtNum(horasGravadas)} h no comprovante)` : ''}`
          : 'Doação reprovada!'
      );
    } catch (err) {
      toast.error(err?.response?.data?.details?.[0]?.message || err?.response?.data?.message || err?.response?.data?.erro || 'Erro ao validar.');
    } finally { setSalvando(false); }
  }

  async function baixarFoto(doacao) {
    try {
      const { data } = await api.get(doacao.evidenceUrl.slice('/api'.length), { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = doacao.evidenceUrl.split('/').pop().replace('evidence', 'evidencia');
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('Erro ao baixar a foto.'); }
  }

  async function handleEditar(e) {
    e.preventDefault();
    const qtd = Number(String(editForm.quantidade).replace(',', '.'));
    if (!Number.isFinite(qtd) || qtd <= 0) {
      toast.error('A quantidade deve ser maior que zero.');
      return;
    }
    setSalvando(true);
    try {
      await editarDoacao(editando.id, {
        quantidade: qtd,
        tipoItem: editForm.tipoItem,
        itemId: editForm.itemId,
        matricula: editForm.matricula
      });
      recarregar();
      setEditando(null);
      toast.success('Doação atualizada!');
    } catch (err) { toast.error(err?.response?.data?.details?.[0]?.message || err?.response?.data?.message || err?.response?.data?.erro || 'Erro ao editar.'); } finally { setSalvando(false); }
  }

  async function handleDeletar(id) {
    if (!window.confirm('Remover esta doação?')) return;
    setSalvando(true);
    try {
      await deletarDoacao(id);
      recarregar();
      toast.success('Doação removida!');
    } catch { toast.error('Erro ao remover.'); } finally { setSalvando(false); }
  }

  function abrirEditar(doacao) {
    setEditando(doacao);
    setEditForm({ itemId: doacao.items?.[0]?.id, matricula: doacao.matricula || '', tipoItem: doacao.item, quantidade: doacao.quantidade });
  }

  return (
    <div className="page-section">
      {erro ? (
        <div role="alert">Não foi possível carregar as doações. <button onClick={recarregar}>Tentar novamente</button></div>
      ) : loading ? (
        <div className="loading-container"><div className="spinner" /><span>Carregando...</span></div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Data</th><th>Doador</th><th>Itens e quantidades</th>
                <th>Status</th><th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {doacoes.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  Nenhuma doação registrada.
                </td></tr>
              ) : doacoes.map(d => (
                <tr key={d.id}>
                  <td>{d.data}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{d.aluno || '—'}</div>
                    {d.matricula && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>#{d.matricula}</div>}
                  </td>
                  <td>
                    {d.items?.length ? d.items.map(item => (
                      <div key={item.id}>{fmtNum(item.quantity)} {item.unit} · {item.description}</div>
                    )) : <div>{fmtNum(d.quantidade)} × {d.item}</div>}
                    {d.evidenceUrl?.startsWith(`/api/donations/${d.id}/evidence.`) &&
                      <button type="button" className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.25rem 0.6rem', marginTop: '0.35rem' }} onClick={() => baixarFoto(d)}>Baixar foto</button>}
                  </td>
                  <td><StatusBadge status={d.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {d.status === 'Pendente' && <>
                        <button disabled={salvando} className="btn-success" aria-label="Aprovar doação" onClick={() => setAprovando(d)}>
                          <FontAwesomeIcon icon={faCircleCheck} />
                        </button>
                        <button disabled={salvando} className="btn-danger" aria-label="Reprovar doação" onClick={() => handleValidar(d.id, 'REPROVADA')}>
                          <FontAwesomeIcon icon={faCircleXmark} />
                        </button>
                      <button disabled={salvando} className="btn-icon" title="Editar" onClick={() => abrirEditar(d)}
                        style={{ color: 'var(--primary)' }}>
                        <FontAwesomeIcon icon={faPenToSquare} />
                      </button>
                      <button disabled={salvando} className="btn-icon" title="Remover" onClick={() => handleDeletar(d.id)}
                        style={{ color: 'var(--danger)' }}>
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                      </>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {paginas > 1 && <nav aria-label="Páginas de doações" className="flex items-center justify-center gap-4 p-4 border-t border-[#E2E8F0]">
            <button className="btn-secondary" style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem' }} disabled={salvando || pagina === 1} onClick={() => mudarPagina(pagina - 1)}>Anterior</button>
            <span className="text-sm font-semibold text-[#0F172A]">Página {pagina} de {paginas}</span>
            <button className="btn-secondary" style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem' }} disabled={salvando || pagina >= paginas} onClick={() => mudarPagina(pagina + 1)}>Próxima</button>
          </nav>}
        </div>
      )}

      {/* Modal de edição */}
      {editando && (
        <div className="modal-overlay" onClick={() => setEditando(null)}>
          <div className="modal-box" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3><FontAwesomeIcon icon={faPenToSquare} /> Editar Doação</h3>
              <button className="modal-close" onClick={() => setEditando(null)}>
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>
            <form onSubmit={handleEditar}>
              {editando.items?.length > 1 && <div className="form-group">
                <label htmlFor="item-edicao">Item a editar</label>
                <select id="item-edicao" value={editForm.itemId} onChange={e => {
                  const item = editando.items.find(i => i.id === e.target.value);
                  setEditForm(f => ({ ...f, itemId: item.id, tipoItem: item.description, quantidade: item.quantity }));
                }}>
                  {editando.items.map(i => <option key={i.id} value={i.id}>{i.description}</option>)}
                </select>
              </div>}
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Matrícula do Aluno</label>
                <input type="text" value={editForm.matricula}
                  onChange={e => setEditForm(f => ({ ...f, matricula: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label>Tipo de Item *</label>
                <input type="text" value={editForm.tipoItem} required
                  onChange={e => setEditForm(f => ({ ...f, tipoItem: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: '1.2rem' }}>
                <label>Quantidade *</label>
                <input type="number" min="0" step="any" value={editForm.quantidade} required
                  onChange={e => setEditForm(f => ({ ...f, quantidade: e.target.value }))} />
              </div>
              <button disabled={salvando} className="btn-primary" type="submit">
                <FontAwesomeIcon icon={faFloppyDisk} /> Salvar Alterações
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmação de homologação com memória de cálculo */}
      {aprovando && (() => {
        const resumo = resumirCalculoHomologacao(aprovando);
        return (
          <div className="modal-overlay" onClick={() => !salvando && setAprovando(null)}>
            <div className="modal-box" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h3><FontAwesomeIcon icon={faCircleCheck} /> Confirmar Homologação</h3>
                <button className="modal-close" disabled={salvando} onClick={() => setAprovando(null)}>
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <div className="space-y-3 text-sm text-[#0F172A]">
                <div className="bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl p-3 space-y-1">
                  <div><strong>Doador:</strong> {aprovando.aluno || '—'} ({resumo.role})</div>
                  {aprovando.matricula && <div><strong>Matrícula:</strong> #{aprovando.matricula}</div>}
                  {resumo.isAluno && aprovando.userTotalHoursEarned !== null && aprovando.userTotalHoursEarned !== undefined && (
                    <div className="text-xs text-[#475569]">
                      Histórico acumulado do aluno (apenas consulta): <strong>{fmtNum(aprovando.userTotalHoursEarned)} h</strong>
                    </div>
                  )}
                  <div><strong>Campanha:</strong> {aprovando.campaign?.title || 'Sem campanha vinculada'}</div>
                </div>

                <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 space-y-1.5">
                  <div>
                    <strong>Quantidade recebida:</strong> {fmtNum(resumo.totalQtd)} {resumo.unidade}
                  </div>
                  <div>
                    <strong>Regra da campanha:</strong>{' '}
                    {resumo.hasRule
                      ? `1 ${resumo.unidade} = ${fmtNum(resumo.equivalencia)} h${resumo.limite !== null ? ` • Limite por doação: ${fmtNum(resumo.limite)} h` : ' • Sem limite por doação'}`
                      : 'Sem regra de campanha vinculada'}
                  </div>
                  <div className="pt-1 border-t border-[#BFDBFE] font-semibold text-[#0B3B60]">
                    {resumo.descricaoCalculo}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.25rem' }}>
                <button type="button" className="btn-secondary" disabled={salvando} onClick={() => setAprovando(null)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-success"
                  disabled={salvando}
                  onClick={() => handleValidar(aprovando.id, 'APROVADA')}
                >
                  <FontAwesomeIcon icon={faCircleCheck} /> {salvando ? 'Homologando...' : 'Confirmar Homologação'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
