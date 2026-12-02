import { useState, useEffect } from 'react';
import {
  FileText,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  Users,
  Package,
  Award,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiUrl, getSessao } from '../../services/api';

function getUser() {
  try {
    const rawUser = localStorage.getItem('coper_usuario');
    if (rawUser) return JSON.parse(rawUser);
    const rawSessao = localStorage.getItem('coper_sessao');
    if (rawSessao) return JSON.parse(rawSessao);
    return null;
  } catch {
    return null;
  }
}

function getToken() {
  return getSessao()?.accessToken || '';
}

function toLocalISODate(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function defaultStart() {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return toLocalISODate(d);
}

function defaultEnd() {
  return toLocalISODate();
}

const STATUS_BADGE = {
  APPROVED: { label: 'Aprovada', cls: 'bg-[#DCFCE7] text-[#166534]' },
  PENDING:  { label: 'Pendente', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  REJECTED: { label: 'Reprovada', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
};

export default function RelatoriosPage() {
  const user = getUser();
  const isCoper = user?.role === 'COPER' || user?.tipo === 'admin';

  // Filtros
  const [startDate, setStartDate]   = useState(defaultStart());
  const [endDate, setEndDate]       = useState(defaultEnd());
  const [status, setStatus]         = useState('ALL');
  const [campaignId, setCampaignId] = useState('');
  const [campaigns, setCampaigns]   = useState([]);
  const [page, setPage]             = useState(1);

  // Dados
  const [loading, setLoading]         = useState(true);
  const [summary, setSummary]         = useState(null);
  const [donations, setDonations]     = useState([]);
  const [pagination, setPagination]   = useState(null);
  const [consulta, setConsulta] = useState({ startDate, endDate, status, campaignId, page: 1 });

  // Exportação
  const [exporting, setExporting] = useState({ pdf: false, csv: false });

  // Retenção
  const [retentionOpen, setRetentionOpen]       = useState(false);
  const [retentionLoading, setRetentionLoading] = useState(false);
  const [retentionResult, setRetentionResult]   = useState(null);

  useEffect(() => {
    async function loadCampaigns() {
      try {
        const res = await fetch(apiUrl('/campaigns'), {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        const json = await res.json();
        const list = json.data?.campaigns || json.data || [];
        setCampaigns(list);
      } catch {
        setCampaigns([]);
      }
    }
    loadCampaigns();
  }, []);

  const rangeMs = new Date(endDate).getTime() - new Date(startDate).getTime();
  const rangeExceeds1Year = rangeMs > 365 * 24 * 60 * 60 * 1000;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ ...consulta, page: String(consulta.page), limit: '20' });
    if (!consulta.campaignId) params.delete('campaignId');
    async function buscar() {
      try {
        const res = await fetch(apiUrl(`/reports/consolidated?${params}`), {
          signal: controller.signal, headers: { Authorization: `Bearer ${getToken()}` },
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.message || 'Erro ao carregar relatório');
        if (controller.signal.aborted) return;
        setSummary(json.data.summary);
        setDonations(json.data.donations || []);
        setPagination(json.data.pagination || null);
      } catch (err) {
        if (!controller.signal.aborted) toast.error(err.message || 'Erro ao carregar relatório');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    buscar();
    return () => controller.abort();
  }, [consulta]);

  function handleFilter() {
    if (rangeExceeds1Year) return;
    setLoading(true);
    setPage(1);
    setConsulta({ startDate, endDate, status, campaignId, page: 1 });
  }
  function handlePage(pg) {
    setLoading(true);
    setPage(pg);
    setConsulta(prev => ({ ...prev, page: pg }));
  }

  async function exportFile(format) {
    if (rangeExceeds1Year) {
      toast.error('Intervalo máximo permitido é de 1 ano (RN10)');
      return;
    }
    setExporting((prev) => ({ ...prev, [format]: true }));
    try {
      const params = new URLSearchParams({ startDate, endDate, status });
      if (campaignId) {
        params.append('campaignId', campaignId);
      }
      const url = apiUrl(`/reports/export/${format}?${params}`);
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.message || `Erro ao exportar ${format.toUpperCase()}`);
      }
      const blob = await res.blob();
      const today = toLocalISODate();
      const filename = format === 'pdf'
        ? `relatorio-coper-${today}.pdf`
        : `doacoes-coper-${today}.csv`;
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
      toast.success(`${format.toUpperCase()} exportado com sucesso!`);
    } catch (err) {
      toast.error(err.message || `Erro ao exportar ${format.toUpperCase()}`);
    } finally {
      setExporting((prev) => ({ ...prev, [format]: false }));
    }
  }

  async function runRetentionCleanup() {
    if (!confirm('Esta ação executa a política de retenção LGPD (2 anos), anonimizando ou deletando registros expirados. Deseja prosseguir?')) return;
    setRetentionLoading(true);
    setRetentionResult(null);
    try {
      const res = await fetch(apiUrl('/reports/retention/cleanup'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Erro na limpeza');
      setRetentionResult(json.data);
      toast.success('Rotina LGPD executada com sucesso!');
      handleFilter();
    } catch (err) {
      toast.error(err.message || 'Erro ao executar limpeza');
    } finally {
      setRetentionLoading(false);
    }
  }

  const kpiCards = summary
    ? [
        { label: 'Total de Doações', value: summary.totalDonations, icon: Package, color: 'text-[#0B3B60]', iconBg: 'bg-[#EFF6FF] text-[#0B3B60]' },
        { label: 'Horas Complementares', value: `${summary.totalHoursGranted}h`, icon: Award, color: 'text-[#166534]', iconBg: 'bg-[#DCFCE7] text-[#166534]' },
        { label: 'Itens Arrecadados', value: `${summary.totalItemsCollected} un`, icon: TrendingUp, color: 'text-[#1D4ED8]', iconBg: 'bg-[#EFF6FF] text-[#1D4ED8]' },
        { label: 'Impacto Estimado', value: `~${summary.estimatedSocialImpact?.beneficiariesAssisted} pessoas`, icon: Users, color: 'text-[#92400E]', iconBg: 'bg-[#FEF3C7] text-[#92400E]' },
      ]
    : [];

  return (
    <div className="page-section space-y-5">
      {/* Título & Ações Principais */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B3B60] m-0">Relatórios Consolidados</h1>
          <p className="text-sm text-[#475569] mt-1">
            Exportação institucional de dados — COPER / FMP · Retenção de 2 anos (LGPD) · Filtro máx. 1 ano (RN10)
          </p>
        </div>

        {/* Botões de exportação */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => exportFile('pdf')}
            disabled={exporting.pdf || rangeExceeds1Year}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B3B60] hover:bg-[#082A45] text-white text-sm font-semibold disabled:opacity-50 transition shadow-sm"
          >
            {exporting.pdf
              ? <RefreshCw size={15} className="animate-spin" />
              : <FileText size={15} />}
            <span>Exportar PDF</span>
          </button>

          {isCoper && (
            <button
              onClick={() => exportFile('csv')}
              disabled={exporting.csv || rangeExceeds1Year}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-sm font-semibold disabled:opacity-50 transition shadow-sm"
            >
              {exporting.csv
                ? <RefreshCw size={15} className="animate-spin" />
                : <FileSpreadsheet size={15} />}
              <span>Exportar CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Painel de Filtros Avançados */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm">
        <div className="text-xs font-bold text-[#0B3B60] uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <Filter size={14} className="text-[#1D4ED8]" />
          Filtros de Consulta
        </div>
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1 min-w-[220px]">
            <label className="text-xs text-[#475569] font-semibold">Campanha</label>
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-sm focus:outline-none focus:border-[#0B3B60]"
            >
              <option value="">Todas as Campanhas</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-[#475569] font-semibold">Data Início</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-sm focus:outline-none focus:border-[#0B3B60]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-[#475569] font-semibold">Data Fim</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-sm focus:outline-none focus:border-[#0B3B60]"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-[140px]">
            <label className="text-xs text-[#475569] font-semibold">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-sm focus:outline-none focus:border-[#0B3B60]"
            >
              <option value="ALL">Todos os Status</option>
              <option value="APPROVED">Aprovadas</option>
              <option value="PENDING">Pendentes</option>
              <option value="REJECTED">Reprovadas</option>
            </select>
          </div>

          <button
            onClick={handleFilter}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B3B60] hover:bg-[#082A45] text-white text-sm font-semibold disabled:opacity-50 transition"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Filtrar
          </button>
        </div>

        {/* Alerta RN10 */}
        {rangeExceeds1Year && (
          <div className="mt-3 flex items-center gap-2 text-[#991B1B] text-sm bg-[#FEE2E2] border border-[#FECACA] rounded-lg px-3 py-2">
            <AlertTriangle size={15} />
            <span>Regra de Negócio RN10: O intervalo máximo permitido para relatórios é de <strong>1 ano</strong>. Ajuste o período selecionado.</span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {kpiCards.map((k) => (
            <div key={k.label} className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex items-center gap-3 shadow-sm">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${k.iconBg}`}>
                <k.icon size={22} />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#475569]">{k.label}</p>
                <p className={`text-xl font-bold ${k.color}`}>{k.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-cards de status */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Aprovadas', val: summary.APPROVED, icon: CheckCircle2, cls: 'text-[#166534]', bg: 'bg-[#DCFCE7]' },
            { label: 'Pendentes', val: summary.PENDING, icon: Clock, cls: 'text-[#92400E]', bg: 'bg-[#FEF3C7]' },
            { label: 'Reprovadas', val: summary.REJECTED, icon: XCircle, cls: 'text-[#991B1B]', bg: 'bg-[#FEE2E2]' },
          ].map((s) => (
            <div key={s.label} className="bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${s.bg} ${s.cls}`}>
                <s.icon size={18} />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#475569]">{s.label}</p>
                <p className={`font-bold text-base ${s.cls}`}>{s.val}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tabela de doações (apenas COPER) */}
      {isCoper && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white">
            <span className="font-bold text-[#0B3B60] text-sm">
              Detalhamento de Doações ({pagination?.total ?? donations.length} registros)
            </span>
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center gap-2 text-xs text-[#475569]">
                <button
                  onClick={() => handlePage(page - 1)}
                  disabled={page <= 1}
                  className="p-1.5 rounded border border-[#E2E8F0] hover:bg-[#F1F5F9] disabled:opacity-40 text-[#0B3B60]"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="font-semibold text-[#0F172A]">Página {page} de {pagination.totalPages}</span>
                <button
                  onClick={() => handlePage(page + 1)}
                  disabled={page >= pagination.totalPages}
                  className="p-1.5 rounded border border-[#E2E8F0] hover:bg-[#F1F5F9] disabled:opacity-40 text-[#0B3B60]"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-[#475569] flex items-center justify-center gap-2">
              <RefreshCw size={16} className="animate-spin text-[#0B3B60]" />
              <span>Carregando doações...</span>
            </div>
          ) : donations.length === 0 ? (
            <div className="p-8 text-center text-[#475569] text-sm">
              Nenhuma doação encontrada para os filtros selecionados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#0F172A]">
                <thead className="bg-[#0B3B60] text-white uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Doador</th>
                    <th className="px-4 py-3 font-semibold">Campanha</th>
                    <th className="px-4 py-3 font-semibold">Itens</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Horas</th>
                    <th className="px-4 py-3 font-semibold">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {donations.map((d) => {
                    const donorName = d.donorName
                      ? `${d.donorName} (externo)`
                      : (d.user?.name || '—');
                    const badge = STATUS_BADGE[d.status] || { label: d.status, cls: 'bg-[#F1F5F9] text-[#475569]' };
                    return (
                      <tr key={d.id} className="hover:bg-[#F1F5F9] transition">
                        <td className="px-4 py-3 font-semibold text-[#0F172A]">{donorName}</td>
                        <td className="px-4 py-3 text-[#475569]">{d.campaign?.title || 'Sem campanha'}</td>
                        <td className="px-4 py-3 text-[#0F172A]">
                          {d.items?.map((it) => `${it.quantity}x ${it.description}`).join(', ') || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#1D4ED8]">
                          {d.hoursEarned > 0 ? `${d.hoursEarned}h` : '—'}
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{fmtDate(d.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Painel LGPD / Retenção de 2 Anos (apenas COPER) */}
      {isCoper && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-sm">
          <button
            onClick={() => setRetentionOpen(!retentionOpen)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#F1F5F9] transition"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B3B60]">
              <Trash2 size={16} className="text-[#991B1B]" />
              <span>Governança LGPD — Política de Retenção de Dados (2 Anos)</span>
            </div>
            <span className="text-xs font-semibold text-[#1D4ED8]">{retentionOpen ? '▲ Recolher' : '▼ Expandir'}</span>
          </button>

          {retentionOpen && (
            <div className="px-5 pb-5 pt-3 border-t border-[#E2E8F0] text-xs text-[#475569] space-y-3 bg-[#F1F5F9]/50">
              <p>
                Conforme as regras <strong>RF07, RNF06, RN09 e RN14</strong>, o sistema mantém o histórico operacional de doações por <strong>2 anos</strong>.
                A rotina de limpeza é executada automaticamente pelo servidor diariamente às <strong>02:00</strong> (via <code className="text-[#0B3B60] font-semibold">node-cron</code>),
                mas pode ser acionada manualmente pela equipe COPER a qualquer momento.
              </p>
              <ul className="list-disc list-inside space-y-1 text-[#0F172A]">
                <li>Doações com certificado/declaração emitida são <strong>anonimizadas</strong> (nome e CPF substituídos).</li>
                <li>Doações sem emissão documental são <strong>removidas definitivamente</strong>.</li>
                <li>Cada execução gera uma entrada auditável nos logs persistentes do sistema.</li>
              </ul>

              <div className="pt-2 flex items-center gap-3">
                <button
                  onClick={runRetentionCleanup}
                  disabled={retentionLoading}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white font-semibold disabled:opacity-50 transition"
                >
                  {retentionLoading
                    ? <RefreshCw size={13} className="animate-spin" />
                    : <Trash2 size={13} />}
                  <span>Executar Limpeza Manual Agora</span>
                </button>
              </div>

              {retentionResult && (
                <div className="mt-3 p-3.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] space-y-1">
                  <div className="font-bold text-[#166534] flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    Resultado da Execução:
                  </div>
                  <div>• Registros deletados: <strong>{retentionResult.deletedCount}</strong></div>
                  <div>• Registros anonimizados (LGPD): <strong>{retentionResult.anonymizedCount}</strong></div>
                  <div>• Data de corte aplicada: <strong>{new Date(retentionResult.cutoffDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong></div>
                  <div>• Executado em: <strong>{new Date(retentionResult.executedAt).toLocaleString('pt-BR')}</strong></div>
                  <div>• Duração: <strong>{retentionResult.executionTimeMs}ms</strong></div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
