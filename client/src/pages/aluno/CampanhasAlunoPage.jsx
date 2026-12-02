import React, { useState, useEffect } from 'react';
import { HeartHandshake, Calendar, Clock, ArrowRight, Loader2 } from 'lucide-react';
import { listarCampanhas } from '../../services/api';
import toast from 'react-hot-toast';

/** Formata uma data ISO em DD/MM/AAAA */
function fmt(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  } catch {
    return dateStr;
  }
}

const STATUS_LABEL = {
  ACTIVE:    { text: 'Ativa', cls: 'bg-[#DCFCE7] text-[#166534]' },
  Ativa:     { text: 'Ativa', cls: 'bg-[#DCFCE7] text-[#166534]' },
  Urgente:   { text: 'Ativa • Urgente', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
  FUTURE:    { text: 'Futura', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  Futura:    { text: 'Futura', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  CLOSED:    { text: 'Encerrada', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
  Encerrada: { text: 'Encerrada', cls: 'bg-[#FEE2E2] text-[#991B1B]' },
};

export default function CampanhasAlunoPage() {
  const [campanhas, setCampanhas] = useState([]);
  const [filtro, setFiltro] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listarCampanhas()
      .then((data) => {
        const list = Array.isArray(data) ? data : (data?.campaigns || data?.data?.campaigns || []);
        setCampanhas(list);
      })
      .catch(() => toast.error('Erro ao carregar campanhas.'))
      .finally(() => setLoading(false));
  }, []);

  const campanhasFiltradas = campanhas.filter((c) => {
    const isAtiva = c.status === 'ACTIVE' || c.status === 'Ativa' || c.status === 'Urgente' || c.statusEnum === 'ACTIVE';
    const isFutura = c.status === 'FUTURE' || c.status === 'Futura' || c.statusEnum === 'FUTURE';
    const isEncerrada = c.status === 'CLOSED' || c.status === 'Encerrada' || c.statusEnum === 'CLOSED';

    if (filtro === 'ACTIVE') return isAtiva;
    if (filtro === 'FUTURE') return isFutura;
    if (filtro === 'CLOSED') return isEncerrada;
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px] text-[#475569]">
        <Loader2 className="w-6 h-6 animate-spin mr-2 text-[#0B3B60]" /> Carregando campanhas...
      </div>
    );
  }

  return (
    <div className="p-2 sm:p-4 space-y-6 text-[#0F172A] max-w-5xl mx-auto">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3B60]">Campanhas de Doação</h1>
          <p className="text-xs text-[#475569] mt-1">
            Participe das ações solidárias da COPER e converta suas doações em horas complementares.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'ALL', label: 'Todas' },
            { id: 'ACTIVE', label: 'Ativas' },
            { id: 'FUTURE', label: 'Futuras' },
            { id: 'CLOSED', label: 'Encerradas' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFiltro(tab.id)}
              className={`text-xs px-3.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer border ${
                filtro === tab.id
                  ? 'bg-[#0B3B60] text-white border-[#0B3B60]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9] hover:text-[#0B3B60]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {campanhasFiltradas.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl text-center text-[#475569] py-12">
          <HeartHandshake className="w-10 h-10 mx-auto mb-3 opacity-30 text-[#0B3B60]" />
          <p>Nenhuma campanha encontrada neste filtro.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {campanhasFiltradas.map((c) => {
            const st = STATUS_LABEL[c.status] || STATUS_LABEL.ACTIVE;
            const isFutura = st.text === 'Futura';
            const isEncerrada = st.text === 'Encerrada';

            return (
              <div key={c.id} className="bg-white border border-[#E2E8F0] border-t-4 border-t-[#0B3B60] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${st.cls}`}>
                      {st.text}
                    </span>
                    {c.isUrgent && (
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#991B1B] bg-[#FEE2E2] px-2.5 py-0.5 rounded-full">
                        Urgente
                      </span>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-[#0B3B60] mt-2">{c.title || c.titulo}</h3>
                  <p className="text-xs text-[#475569] mt-2 leading-relaxed">{c.description || c.descricao}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569] mt-4 border-t border-[#E2E8F0] pt-3">
                    {c.hoursLimit && (
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>Até {c.hoursLimit}h comp.</span>
                      </div>
                    )}
                    {(c.startDate || c.dataInicio) && (
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        <span>De {fmt(c.startDate || c.dataInicio)} até {c.endDate || c.dataLimite ? fmt(c.endDate || c.dataLimite) : 'em aberto'}</span>
                      </div>
                    )}
                  </div>

                  {(c.conversionRules || c.hoursPerUnit !== undefined) && (
                    <p className="text-[11px] text-[#1D4ED8] font-medium mt-2">
                      {c.conversionRules ||
                        `1 ${c.donationUnit || c.unidadeDoacao || 'unidades'} = ${c.hoursPerUnit ?? 1} h${
                          c.hoursLimit ? ` • Máx. ${c.hoursLimit} h por doação` : ''
                        }`}
                    </p>
                  )}

                  {c.priorityItems && c.priorityItems.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[10px] font-bold text-[#475569] uppercase tracking-wider mb-1">Itens prioritários:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {c.priorityItems.map((item, i) => (
                          <span key={i} className="text-[11px] bg-[#F1F5F9] text-[#0F172A] px-2.5 py-0.5 rounded-full border border-[#E2E8F0]">
                            {item.name || item.nome}
                            {item.goal || item.meta ? ` (meta: ${item.goal || item.meta})` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {isFutura ? (
                  <button
                    type="button"
                    disabled
                    className="mt-6 w-full bg-[#FEF3C7] text-[#92400E] font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <span>Inicia em {fmt(c.startDate || c.dataInicio)}</span>
                  </button>
                ) : isEncerrada ? (
                  <button
                    type="button"
                    disabled
                    className="mt-6 w-full bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] font-semibold text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
                  >
                    <span>Campanha Encerrada</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toast.success('Entregue os itens no posto COPER na FMP. Sua doação será registrada e validada pela equipe.')}
                    className="mt-6 w-full bg-[#0B3B60] hover:bg-[#082A45] text-white font-semibold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Registrar Doação para esta Campanha</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
