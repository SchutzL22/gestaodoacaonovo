import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  Award,
  BookOpen,
  Users,
  PlusCircle,
  CheckCircle2,
  ListOrdered,
  X,
  Eye,
  GraduationCap
} from 'lucide-react';
import {
  listarCursos,
  criarCurso,
  listarTurmas,
  criarTurma,
  listarProfessores,
  buscarFilaEspera
} from '../../services/api';

export default function GestaoCursosPage() {
  const [cursos, setCursos] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [professores, setProfessores] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modais
  const [modalCursoOpen, setModalCursoOpen] = useState(false);
  const [modalTurmaOpen, setModalTurmaOpen] = useState(false);
  const [modalFilaOpen, setModalFilaOpen] = useState(false);
  const [selectedTurmaFila, setSelectedTurmaFila] = useState(null);
  const [filaData, setFilaData] = useState(null);
  const [loadingFila, setLoadingFila] = useState(false);

  // Form Curso
  const [cursoForm, setCursoForm] = useState({
    title: '',
    description: '',
    instructorId: '',
    workloadHours: 40,
    minAttendancePct: 75,
  });

  // Form Turma
  const [turmaForm, setTurmaForm] = useState({
    courseId: '',
    code: '',
    maxCapacity: 25,
    startDate: '',
    endDate: '',
    enrollmentStartDate: '',
    enrollmentEndDate: '',
    cancellationDeadline: '',
    minGrade: 7.0,
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    carregarDados();
  }, []);

  async function carregarDados() {
    setLoading(true);
    try {
      const [resCursos, resTurmas, resProfs] = await Promise.all([
        listarCursos().catch(() => ({ courses: [] })),
        listarTurmas().catch(() => ({ classrooms: [] })),
        listarProfessores().catch(() => ({ users: [] })),
      ]);

      setCursos(resCursos?.courses || []);
      setTurmas(resTurmas?.classrooms || []);
      setProfessores(resProfs?.users || []);
    } catch (err) {
      console.error(err);
      toast.error('Erro ao carregar dados acadêmicos.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCriarCurso(e) {
    e.preventDefault();
    if (!cursoForm.title || !cursoForm.description || !cursoForm.instructorId) {
      return toast.error('Preencha todos os campos obrigatórios do curso.');
    }

    setSaving(true);
    try {
      await criarCurso({
        title: cursoForm.title,
        description: cursoForm.description,
        instructorId: cursoForm.instructorId,
        workloadHours: Number(cursoForm.workloadHours),
        minAttendancePct: Number(cursoForm.minAttendancePct),
      });

      toast.success('Curso cadastrado com sucesso!');
      setModalCursoOpen(false);
      setCursoForm({
        title: '',
        description: '',
        instructorId: '',
        workloadHours: 40,
        minAttendancePct: 75,
      });
      carregarDados();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erro ao cadastrar curso.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCriarTurma(e) {
    e.preventDefault();
    if (!turmaForm.courseId || !turmaForm.startDate || !turmaForm.endDate) {
      return toast.error('Selecione o curso e as datas de início/término.');
    }

    setSaving(true);
    try {
      await criarTurma({
        courseId: turmaForm.courseId,
        code: turmaForm.code || undefined,
        maxCapacity: Number(turmaForm.maxCapacity),
        startDate: turmaForm.startDate,
        endDate: turmaForm.endDate,
        enrollmentStartDate: turmaForm.enrollmentStartDate || null,
        enrollmentEndDate: turmaForm.enrollmentEndDate || null,
        cancellationDeadline: turmaForm.cancellationDeadline || null,
        minGrade: Number(turmaForm.minGrade),
      });

      toast.success('Turma criada com sucesso!');
      setModalTurmaOpen(false);
      setTurmaForm({
        courseId: '',
        code: '',
        maxCapacity: 25,
        startDate: '',
        endDate: '',
        enrollmentStartDate: '',
        enrollmentEndDate: '',
        cancellationDeadline: '',
        minGrade: 7.0,
      });
      carregarDados();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erro ao abrir turma.');
    } finally {
      setSaving(false);
    }
  }

  async function handleVerFila(turma) {
    setSelectedTurmaFila(turma);
    setModalFilaOpen(true);
    setLoadingFila(true);
    try {
      const data = await buscarFilaEspera(turma.id);
      setFilaData(data);
    } catch {
      toast.error('Erro ao carregar fila de espera em tempo real.');
    } finally {
      setLoadingFila(false);
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 py-4">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-[#E2E8F0] border-t-4 border-t-[#0B3B60] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-bold mb-2">
            <GraduationCap className="w-4 h-4" />
            <span>Módulo Acadêmico Integrado • COPER 3.0</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B60]">
            Gestão de Cursos e Turmas Extracurriculares
          </h1>
          <p className="text-[#475569] text-sm mt-1 max-w-2xl">
            Gerenciamento completo de turmas, controle automatizado de vagas com algoritmo FIFO em fila de espera e parametrização de janelas de inscrição.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => setModalCursoOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F1F5F9] text-[#0B3B60] font-semibold rounded-xl text-sm transition-all border border-[#E2E8F0] shadow-sm"
          >
            <PlusCircle className="w-4 h-4 text-[#1D4ED8]" />
            <span>Novo Curso</span>
          </button>
          <button
            onClick={() => setModalTurmaOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#0B3B60] hover:bg-[#082A45] text-white font-semibold rounded-xl text-sm transition-all shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Abrir Nova Turma</span>
          </button>
        </div>
      </div>

      {/* Estatísticas Rápidas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-[#475569] mb-2">
            <span className="text-xs font-bold uppercase">Total de Cursos</span>
            <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="text-2xl font-extrabold text-[#0B3B60]">{cursos.length}</p>
        </div>

        <div className="bg-white border border-[#E2E8F0] p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-[#475569] mb-2">
            <span className="text-xs font-bold uppercase">Turmas em Andamento</span>
            <Users className="w-4 h-4 text-[#166534]" />
          </div>
          <p className="text-2xl font-extrabold text-[#166534]">
            {turmas.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-[#475569] mb-2">
            <span className="text-xs font-bold uppercase">Alunos na Fila FIFO</span>
            <ListOrdered className="w-4 h-4 text-[#92400E]" />
          </div>
          <p className="text-2xl font-extrabold text-[#92400E]">
            {turmas.reduce((acc, t) => acc + (t.waitlistCount || 0), 0)}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between text-[#475569] mb-2">
            <span className="text-xs font-bold uppercase">Professores Vinculados</span>
            <Award className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="text-2xl font-extrabold text-[#1D4ED8]">{professores.length}</p>
        </div>
      </div>

      {/* Grade de Turmas */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0B3B60] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#1D4ED8]" />
            <span>Turmas Cadastradas ({turmas.length})</span>
          </h2>
        </div>

        {loading ? (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-[#475569]">
            Carregando turmas e inscrições...
          </div>
        ) : turmas.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-[#475569]">
            Nenhuma turma cadastrada no momento. Clique em "Abrir Nova Turma" para iniciar.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {turmas.map((turma) => {
              const activeCount = turma.activeCount || 0;
              const maxCapacity = turma.maxCapacity || 1;
              const pct = Math.min(100, Math.round((activeCount / maxCapacity) * 100));
              const waitlist = turma.waitlistCount || 0;

              return (
                <div
                  key={turma.id}
                  className="bg-white border border-[#E2E8F0] hover:border-[#0B3B60] rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-[#0B3B60]">
                        {turma.code || 'Turma'}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          turma.status === 'FINISHED'
                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                            : turma.status === 'IN_PROGRESS'
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {turma.status === 'FINISHED'
                          ? 'Encerrada'
                          : turma.status === 'IN_PROGRESS'
                          ? 'Em Andamento'
                          : 'Inscrições Abertas'}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#0B3B60] mb-1 line-clamp-1">
                      {turma.course?.title || 'Curso Extracurricular'}
                    </h3>

                    <p className="text-xs text-[#475569] mb-3 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                      <span>Prof. {turma.course?.instructor?.name || 'Não informado'}</span>
                    </p>

                    {/* Barra de Ocupação de Vagas */}
                    <div className="space-y-1 mb-3">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#475569] font-medium">Vagas Ocupadas</span>
                        <span className="text-[#0F172A] font-bold">
                          {activeCount} / {maxCapacity} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            pct >= 100 ? 'bg-[#92400E]' : 'bg-[#0B3B60]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Janelas e Prazos */}
                    <div className="bg-[#F1F5F9] p-2.5 rounded-xl border border-[#E2E8F0] text-[11px] text-[#475569] space-y-1 mb-3">
                      <div className="flex justify-between">
                        <span>Frequência Mínima:</span>
                        <span className="text-[#0F172A] font-bold">{turma.course?.minAttendancePct || 75}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Média Aprovação:</span>
                        <span className="text-[#0F172A] font-bold">{turma.minGrade || 7.0}</span>
                      </div>
                      {turma.cancellationDeadline && (
                        <div className="flex justify-between text-[#92400E] font-semibold">
                          <span>Desistência até:</span>
                          <span>{new Date(turma.cancellationDeadline).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rodapé do Card */}
                  <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                    {waitlist > 0 ? (
                      <span className="text-xs font-bold text-[#92400E] bg-[#FEF3C7] px-2.5 py-1 rounded-full flex items-center gap-1">
                        <ListOrdered className="w-3.5 h-3.5" />
                        {waitlist} na fila
                      </span>
                    ) : (
                      <span className="text-xs text-[#475569]">Sem fila de espera</span>
                    )}

                    <button
                      onClick={() => handleVerFila(turma)}
                      className="px-3 py-1.5 bg-[#0B3B60] hover:bg-[#082A45] text-white text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Ver Fila FIFO</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL: NOVO CURSO */}
      {modalCursoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-lg shadow-2xl relative">
            <button
              onClick={() => setModalCursoOpen(false)}
              className="absolute top-4 right-4 text-[#475569] hover:text-[#991B1B]"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-[#0B3B60] mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#1D4ED8]" />
              <span>Cadastrar Novo Curso Extracurricular</span>
            </h3>

            <form onSubmit={handleCriarCurso} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Título do Curso *</label>
                <input
                  type="text"
                  placeholder="Ex: Língua Brasileira de Sinais - Libras Avançado"
                  value={cursoForm.title}
                  onChange={(e) => setCursoForm({ ...cursoForm, title: e.target.value })}
                  className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Descrição do Curso *</label>
                <textarea
                  placeholder="Objetivos pedagógicos, conteúdo programático e competências desenvolvidas..."
                  value={cursoForm.description}
                  onChange={(e) => setCursoForm({ ...cursoForm, description: e.target.value })}
                  className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60] h-24"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Professor Responsável *</label>
                <select
                  value={cursoForm.instructorId}
                  onChange={(e) => setCursoForm({ ...cursoForm, instructorId: e.target.value })}
                  className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                  required
                >
                  <option value="">Selecione o professor...</option>
                  {professores.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">Carga Horária (h) *</label>
                  <input
                    type="number"
                    value={cursoForm.workloadHours}
                    onChange={(e) => setCursoForm({ ...cursoForm, workloadHours: e.target.value })}
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    min="1"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">Freq. Mínima (%) *</label>
                  <input
                    type="number"
                    value={cursoForm.minAttendancePct}
                    onChange={(e) => setCursoForm({ ...cursoForm, minAttendancePct: e.target.value })}
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    min="0"
                    max="100"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setModalCursoOpen(false)}
                  className="px-4 py-2 bg-white border border-[#E2E8F0] text-[#475569] rounded-xl text-sm font-semibold hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#0B3B60] hover:bg-[#082A45] text-white rounded-xl text-sm font-semibold transition-all"
                >
                  {saving ? 'Cadastrando...' : 'Salvar Curso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVA TURMA */}
      {modalTurmaOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-xl shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setModalTurmaOpen(false)}
              className="absolute top-4 right-4 text-[#475569] hover:text-[#991B1B]"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-[#0B3B60] mb-4 flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-[#1D4ED8]" />
              <span>Abrir Nova Turma com Vagas FIFO</span>
            </h3>

            <form onSubmit={handleCriarTurma} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">Curso Vinculado *</label>
                <select
                  value={turmaForm.courseId}
                  onChange={(e) => setTurmaForm({ ...turmaForm, courseId: e.target.value })}
                  className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                  required
                >
                  <option value="">Selecione o curso...</option>
                  {cursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} (Prof. {c.instructor?.name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">Código da Turma</label>
                  <input
                    type="text"
                    placeholder="Ex: LIBRAS-2026.1-NOT"
                    value={turmaForm.code}
                    onChange={(e) => setTurmaForm({ ...turmaForm, code: e.target.value })}
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">Capacidade de Vagas *</label>
                  <input
                    type="number"
                    value={turmaForm.maxCapacity}
                    onChange={(e) => setTurmaForm({ ...turmaForm, maxCapacity: e.target.value })}
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    min="1"
                    required
                  />
                </div>
              </div>

              {/* Datas das Aulas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">Início das Aulas *</label>
                  <input
                    type="date"
                    value={turmaForm.startDate}
                    onChange={(e) => setTurmaForm({ ...turmaForm, startDate: e.target.value })}
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#475569] mb-1">Término das Aulas *</label>
                  <input
                    type="date"
                    value={turmaForm.endDate}
                    onChange={(e) => setTurmaForm({ ...turmaForm, endDate: e.target.value })}
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    required
                  />
                </div>
              </div>

              {/* Janela de Inscrição Exata */}
              <div className="bg-[#F1F5F9] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-3">
                <span className="text-xs font-bold text-[#0B3B60] block uppercase tracking-wider">
                  Janela de Inscrições & Prazos
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">Abertura das Inscrições</label>
                    <input
                      type="datetime-local"
                      value={turmaForm.enrollmentStartDate}
                      onChange={(e) => setTurmaForm({ ...turmaForm, enrollmentStartDate: e.target.value })}
                      className="w-full bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">Encerramento Inscrições</label>
                    <input
                      type="datetime-local"
                      value={turmaForm.enrollmentEndDate}
                      onChange={(e) => setTurmaForm({ ...turmaForm, enrollmentEndDate: e.target.value })}
                      className="w-full bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">Prazo Limite Desistência</label>
                    <input
                      type="datetime-local"
                      value={turmaForm.cancellationDeadline}
                      onChange={(e) => setTurmaForm({ ...turmaForm, cancellationDeadline: e.target.value })}
                      className="w-full bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">Média Mínima Aprovação</label>
                    <input
                      type="number"
                      step="0.1"
                      value={turmaForm.minGrade}
                      onChange={(e) => setTurmaForm({ ...turmaForm, minGrade: e.target.value })}
                      className="w-full bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
                      min="0"
                      max="10"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setModalTurmaOpen(false)}
                  className="px-4 py-2 bg-white border border-[#E2E8F0] text-[#475569] rounded-xl text-sm font-semibold hover:bg-[#F1F5F9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#0B3B60] hover:bg-[#082A45] text-white rounded-xl text-sm font-semibold transition-all"
                >
                  {saving ? 'Criando...' : 'Abrir Turma'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VISUALIZAR FILA DE ESPERA FIFO EM TEMPO REAL */}
      {modalFilaOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-2xl shadow-2xl relative">
            <button
              onClick={() => setModalFilaOpen(false)}
              className="absolute top-4 right-4 text-[#475569] hover:text-[#991B1B]"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-bold mb-1">
                <ListOrdered className="w-3.5 h-3.5" />
                <span>Algoritmo FIFO em Tempo Real</span>
              </div>
              <h3 className="text-xl font-bold text-[#0B3B60]">
                Fila de Espera • {selectedTurmaFila?.code || 'Turma'}
              </h3>
              <p className="text-[#475569] text-xs">
                {selectedTurmaFila?.course?.title} — Vagas ativas preenchidas:{' '}
                <strong className="text-[#0F172A]">
                  {filaData?.activeCount ?? selectedTurmaFila?.activeCount} / {selectedTurmaFila?.maxCapacity}
                </strong>
              </p>
            </div>

            {loadingFila ? (
              <div className="py-12 text-center text-[#475569]">Consultando fila de espera no banco...</div>
            ) : !filaData?.waitlist || filaData.waitlist.length === 0 ? (
              <div className="py-12 text-center text-[#475569] bg-[#F1F5F9] rounded-2xl border border-[#E2E8F0]">
                <CheckCircle2 className="w-10 h-10 text-[#166534] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#0F172A]">Nenhum aluno na fila de espera.</p>
                <p className="text-xs text-[#475569] mt-0.5">A turma ainda possui vagas ativas disponíveis para matrícula direta.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {filaData.waitlist.map((item) => (
                  <div
                    key={item.enrollmentId}
                    className="flex items-center justify-between p-3.5 bg-[#F1F5F9] rounded-xl border border-[#E2E8F0]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#92400E] font-extrabold text-sm flex items-center justify-center shrink-0">
                        #{item.position}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-[#0F172A]">{item.name}</h4>
                        <div className="flex items-center gap-2 text-xs text-[#475569]">
                          {item.matricula && <span>Matrícula: {item.matricula}</span>}
                          <span>•</span>
                          <span>{item.email}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right text-[11px] text-[#475569]">
                      <span>Inscrito em:</span>
                      <p className="text-[#0F172A] font-semibold">
                        {item.enrolledAt ? new Date(item.enrolledAt).toLocaleDateString('pt-BR') : '-'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 pt-3 border-t border-[#E2E8F0] text-xs text-[#475569] flex items-center justify-between gap-3">
              <span>* Caso um aluno ativo desista, o #1 da fila é promovido automaticamente em transação atômica.</span>
              <button
                onClick={() => setModalFilaOpen(false)}
                className="px-4 py-1.5 bg-[#0B3B60] hover:bg-[#082A45] text-white font-semibold rounded-xl shrink-0"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
