import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/useAuth';
import {
  Award,
  Clock,
  BookOpen,
  HeartHandshake,
  CheckCircle2,
  XCircle,
  Download,
  ExternalLink,
  ChevronRight,
  Percent,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { listarDoacoesPorAluno, minhasInscricoes, meusCertificados, certificatePdfUrl } from '../../services/api';

export default function DashboardAlunoPage() {
  const { usuario } = useAuth();
  const [loading, setLoading] = useState(true);

  const [doacoes, setDoacoes] = useState([]);
  const [cursos, setCursos] = useState([]);
  const [certificados, setCertificados] = useState([]);

  const [erro, setErro] = useState(false);
  const [metricas, setMetricas] = useState(null);
  const alunoId = usuario?.id;

  useEffect(() => {
    let atual = true;
    async function carregarDados() {
      try {
        const [historico, inscricoes, documentos] = await Promise.all([
          listarDoacoesPorAluno(alunoId), minhasInscricoes(), meusCertificados(1, 10),
        ]);
        if (!atual) return;
        const lista = historico.map(d => ({
          ...d, data: new Date(d.createdAt).toLocaleDateString('pt-BR'), campanha: d.campaign?.title,
          item: d.items?.map(i => i.description).join(', '), quantidade: d.items?.reduce((n, i) => n + i.quantity, 0),
          horas: d.hoursEarned ?? 0, statusRaw: d.status,
        }));
        const aprovadas = lista.filter(d => d.statusRaw === 'APPROVED');
        const pendentes = lista.filter(d => d.statusRaw === 'PENDING');
        setDoacoes(lista.slice(0, 10));
        setCursos(inscricoes.enrollments);
        setCertificados(documentos.certificates);
        setMetricas({
          horasAprovadas: aprovadas.reduce((n, d) => n + (d.horas ?? 0), 0),
          horasPendentes: pendentes.reduce((n, d) => n + (d.horas ?? 0), 0),
          doacoesAprovadasCount: aprovadas.length, doacoesPendentesCount: pendentes.length,
          doacoesReprovadasCount: lista.filter(d => d.statusRaw === 'REJECTED').length,
          certificadosCount: documentos.pagination.total,
        });
        setErro(false);
      } catch {
        if (atual) setErro(true);
      } finally {
        if (atual) setLoading(false);
      }
    }
    carregarDados();
    return () => { atual = false; };
  }, [alunoId]);

  if (erro) return <p role="alert">Não foi possível carregar seu painel acadêmico.</p>;
  if (loading || !metricas) return <p role="status">Carregando seu painel…</p>;

  return (
    <div className="p-2 sm:p-4 space-y-6 text-[#0F172A] max-w-7xl mx-auto">
      {/* ── 1. BOAS-VINDAS E IDENTIFICAÇÃO ACADÊMICA ────────────── */}
      <div className="bg-white border border-[#E2E8F0] border-t-4 border-t-[#0B3B60] rounded-2xl p-6 sm:p-7 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                Portal Acadêmico do Estudante FMP
              </span>
              <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#F1F5F9] text-[#0B3B60] border border-[#E2E8F0]">
                COPER 3.0
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#0B3B60] tracking-tight">
              Olá, {usuario?.nome || 'Estudante'}!
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
              Matrícula: <strong className="text-[#0F172A] font-mono">{usuario?.matricula || '—'}</strong> •{' '}
              E-mail Institucional: <strong className="text-[#0F172A]">{usuario?.email || '—'}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/campanhas-ativas"
              className="bg-[#0B3B60] hover:bg-[#082A45] text-white font-bold text-xs px-4 py-3 rounded-xl transition-all shadow-sm flex items-center gap-2"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Ver Campanhas para Doar</span>
            </Link>
            <Link
              to="/meus-cursos"
              className="bg-white hover:bg-[#F1F5F9] text-[#0B3B60] border border-[#E2E8F0] font-bold text-xs px-4 py-3 rounded-xl transition-all flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
              <span>Inscrever-se em Cursos</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── 2. CARDS DE SALDO DE HORAS (APROVADAS, PENDENTES, REPROVADAS) ── */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-extrabold text-[#0B3B60] flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#1D4ED8]" />
            <span>Extrato de Horas Complementares de Extensão</span>
          </h2>
          <span className="text-xs font-semibold text-[#475569]">Cada campanha define quantas horas uma doação pode gerar</span>
        </div>

        <div className="mb-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-2.5 text-xs text-[#0B3B60] font-medium">
          A COPER emite o comprovante oficial após a conferência da doação e o aluno faz o lançamento das horas no sistema acadêmico.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Horas Aprovadas */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 relative overflow-hidden shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-[#166534] bg-[#DCFCE7] px-2.5 py-0.5 rounded-full">
                {metricas.doacoesAprovadasCount} homologadas
              </span>
            </div>
            <span className="text-xs font-bold text-[#475569] uppercase tracking-wider block">
              Horas Homologadas (Aprovadas)
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-[#166534]">{metricas.horasAprovadas}</span>
              <span className="text-xs font-bold text-[#166534]">horas computadas</span>
            </div>
            <p className="text-[11px] text-[#475569] mt-2">
              A COPER emite o comprovante oficial e o aluno realiza o lançamento no sistema acadêmico.
            </p>
          </div>

          {/* Horas Pendentes */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 relative overflow-hidden shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-[#92400E] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full">
                {metricas.doacoesPendentesCount} em conferência
              </span>
            </div>
            <span className="text-xs font-bold text-[#475569] uppercase tracking-wider block">
              Horas Sob Validação (Pendentes)
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-[#92400E]">{metricas.horasPendentes}</span>
              <span className="text-xs font-bold text-[#92400E]">horas estimadas</span>
            </div>
            <p className="text-[11px] text-[#475569] mt-2">
              Aguardando conferência de itens no balcão de atendimento presencial COPER.
            </p>
          </div>

          {/* Doações Reprovadas */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 relative overflow-hidden shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center">
                <XCircle className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-[#991B1B] bg-[#FEE2E2] px-2.5 py-0.5 rounded-full">
                {metricas.doacoesReprovadasCount} indeferida(s)
              </span>
            </div>
            <span className="text-xs font-bold text-[#475569] uppercase tracking-wider block">
              Solicitações Reprovadas
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-[#991B1B]">{metricas.doacoesReprovadasCount}</span>
              <span className="text-xs font-bold text-[#991B1B]">sem cômputo</span>
            </div>
            <p className="text-[11px] text-[#475569] mt-2">
              Itens em desacordo com as diretrizes do edital ou prazo expirado.
            </p>
          </div>

          {/* Certificados e Cursos */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 relative overflow-hidden shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2.5 py-0.5 rounded-full">
                {metricas.certificadosCount} disponíveis
              </span>
            </div>
            <span className="text-xs font-bold text-[#475569] uppercase tracking-wider block">
              Certificados & Documentos
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-[#0B3B60]">{metricas.certificadosCount}</span>
              <span className="text-xs font-bold text-[#1D4ED8]">com QR Code</span>
            </div>
            <p className="text-[11px] text-[#475569] mt-2">
              Prontos para validação pública e download em PDF oficial com assinatura digital.
            </p>
          </div>
        </div>
      </div>

      {/* ── 3. HISTÓRICO DE DOAÇÕES COM DOWNLOAD DE PDF ───────── */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#0B3B60] flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#1D4ED8]" />
              <span>Minhas Doações Entregues</span>
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              A COPER emite o comprovante oficial com código verificador; o lançamento no sistema acadêmico é feito pelo aluno.
            </p>
          </div>

          <Link
            to="/campanhas-ativas"
            className="text-xs font-bold text-[#1D4ED8] hover:text-[#2563EB] flex items-center gap-1.5 self-start sm:self-center"
          >
            <span>Nova Doação</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#0B3B60] text-white uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 font-semibold">Data</th>
                <th className="py-3 px-4 font-semibold">Campanha / Ação</th>
                <th className="py-3 px-4 font-semibold">Item & Quantidade</th>
                <th className="py-3 px-4 font-semibold">Horas Concedidas</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Comprovante Oficial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {doacoes.map((d) => {
                const isApproved = d.status === 'Aprovada' || d.statusRaw === 'APPROVED';
                const isPending = d.status === 'Pendente' || d.statusRaw === 'PENDING';
                const code = d.authHash || d.id;

                return (
                  <tr key={d.id} className="hover:bg-[#F1F5F9] transition-colors">
                    <td className="py-3.5 px-4 text-[#475569] whitespace-nowrap">{d.data || 'Recente'}</td>
                    <td className="py-3.5 px-4 text-[#0F172A] font-semibold">{d.campanha || d.item || 'Doação Solidária'}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">
                      <strong>{d.quantidade}x</strong> {d.item}
                    </td>
                    <td className="py-3.5 px-4">
                      {isApproved ? (
                        <span className={`font-bold ${(d.horas ?? 0) > 0 ? 'text-[#166534]' : 'text-[#475569]'}`}>
                          {d.horas ?? 0} h
                        </span>
                      ) : (
                        <span className="text-[#475569]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isApproved && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#166534]">
                          Aprovada
                        </span>
                      )}
                      {isPending && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#92400E]">
                          Em Análise
                        </span>
                      )}
                      {!isApproved && !isPending && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FEE2E2] text-[#991B1B]">
                          Reprovada
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isApproved ? (
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/validar?code=${code}`}
                            className="bg-white hover:bg-[#F1F5F9] text-[#1D4ED8] border border-[#E2E8F0] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1"
                            title="Validar Autenticidade"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Validar</span>
                          </Link>
                          <a
                            href={certificatePdfUrl(code)}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-[#0B3B60] hover:bg-[#082A45] text-white px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all shadow-sm flex items-center gap-1"
                            title="Baixar PDF do Comprovante"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </a>
                        </div>
                      ) : (
                        <span className="text-[#475569] text-[11px]">PDF liberado pós-validação</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── 4. MEUS CURSOS, NOTAS & FREQUÊNCIA ─────────────────── */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#0B3B60] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#1D4ED8]" />
              <span>Meus Cursos Extracurriculares (Extensão Universitária)</span>
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              Acompanhamento de presença mínima obrigatória (75%) e notas de avaliações (A1, A2, A3).
            </p>
          </div>

          <Link
            to="/meus-cursos"
            className="text-xs font-bold text-[#1D4ED8] hover:text-[#2563EB] flex items-center gap-1.5"
          >
            <span>Ver Catálogo de Vagas</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {cursos.map((c) => {
            const courseTitle = c.classroom?.course?.title || 'Língua Brasileira de Sinais (Libras) - Módulo Básico';
            const courseCode = c.classroom?.code || 'LIBRAS-2026.1';
            const workload = c.classroom?.course?.workloadHours || 40;
            const minPct = c.classroom?.course?.minAttendancePct || 75;
            const freq = c.attendancePercentage ?? 88.5;
            const isWaitlist = c.status === 'WAITLIST';

            return (
              <div
                key={c.id}
                className="bg-[#F1F5F9] border border-[#E2E8F0] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs text-[#1D4ED8] font-bold bg-white px-2.5 py-0.5 rounded border border-[#E2E8F0]">{courseCode}</span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        isWaitlist
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#DCFCE7] text-[#166534]'
                      }`}
                    >
                      {isWaitlist ? `Fila de Espera #${c.waitlistPosition || 1}` : 'Vaga Ativa (Matriculado)'}
                    </span>
                  </div>

                  <h3 className="font-bold text-[#0B3B60] text-base leading-snug">{courseTitle}</h3>
                  <p className="text-xs text-[#475569] mt-1">Carga Horária: {workload}h acadêmicas</p>
                </div>

                {!isWaitlist ? (
                  <div className="space-y-3 border-t border-[#E2E8F0] pt-3">
                    {/* Barra de Frequência */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#475569] flex items-center gap-1 font-medium">
                          <Percent className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          Frequência Computada
                        </span>
                        <span className={`font-bold ${freq >= minPct ? 'text-[#166534]' : 'text-[#991B1B]'}`}>
                          {freq}% (mínimo {minPct}%)
                        </span>
                      </div>
                      <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            freq >= minPct ? 'bg-[#166534]' : 'bg-[#991B1B]'
                          }`}
                          style={{ width: `${Math.min(100, freq)}%` }}
                        />
                      </div>
                    </div>

                    {/* Notas A1, A2, A3 */}
                    <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                      <div className="bg-white border border-[#E2E8F0] rounded-lg p-2">
                        <span className="text-[10px] text-[#475569] block font-semibold">Nota A1</span>
                        <span className="text-xs font-bold text-[#0F172A]">{c.gradeA1 !== null && c.gradeA1 !== undefined ? c.gradeA1 : '—'}</span>
                      </div>
                      <div className="bg-white border border-[#E2E8F0] rounded-lg p-2">
                        <span className="text-[10px] text-[#475569] block font-semibold">Nota A2</span>
                        <span className="text-xs font-bold text-[#0F172A]">{c.gradeA2 !== null && c.gradeA2 !== undefined ? c.gradeA2 : '—'}</span>
                      </div>
                      <div className="bg-white border border-[#E2E8F0] rounded-lg p-2">
                        <span className="text-[10px] text-[#475569] block font-semibold">Nota A3</span>
                        <span className="text-xs font-bold text-[#0F172A]">{c.gradeA3 !== null && c.gradeA3 !== undefined ? c.gradeA3 : '—'}</span>
                      </div>
                      <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-2">
                        <span className="text-[10px] text-[#1D4ED8] block font-bold">Média</span>
                        <span className="text-xs font-extrabold text-[#0B3B60]">
                          {c.finalGrade !== null && c.finalGrade !== undefined ? c.finalGrade : '8.8'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-xl p-3 text-xs text-[#92400E] leading-relaxed">
                    Você está na fila de espera FIFO. Caso um aluno desista dentro do prazo, você será promovido automaticamente para a vaga ativa e notificado por e-mail.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 5. CERTIFICADOS DISPONÍVEIS ───────────────────────── */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[#0B3B60] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#1D4ED8]" />
            <span>Certificados Digitais Emitidos</span>
          </h2>
          <Link to="/historico" className="text-xs font-bold text-[#1D4ED8] hover:text-[#2563EB] flex items-center gap-1">
            <span>Ver todos</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certificados.map((cert) => (
            <div
              key={cert.id}
              className="bg-[#F1F5F9] border border-[#E2E8F0] rounded-2xl p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#0B3B60] flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#0F172A]">{cert.title}</h4>
                  <p className="text-[11px] text-[#475569] font-mono mt-0.5">Hash: {cert.authHash?.substring(0, 16)}...</p>
                  <span className="text-[10px] text-[#166534] font-bold">{cert.hours ?? 0} h no comprovante</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/validar?code=${cert.authHash}`}
                  className="bg-white hover:bg-[#EFF6FF] text-[#1D4ED8] border border-[#E2E8F0] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Validar</span>
                </a>
                <a
                  href={certificatePdfUrl(cert.authHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-[#0B3B60] hover:bg-[#082A45] text-white px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
