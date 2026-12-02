import React, { useState, useMemo } from 'react';
import { registrarChamada } from '../../services/api';
import toast from 'react-hot-toast';
import {
  Users,
  CheckCircle2,
  XCircle,
  Calendar,
  AlertTriangle,
  Save,
  CheckCheck,
  Search,
  BookOpen,
  UserCheck,
  UserX,
} from 'lucide-react';

export interface StudentAttendance {
  id: string; // studentId
  name: string;
  email: string;
  avatarUrl?: string;
  accumulatedPct: number; // Ex: 80 (%)
  isPresent: boolean;
  notes?: string;
}

interface AttendanceSheetProps {
  classroomId: string;
  courseTitle: string;
  classroomCode?: string;
  minAttendancePct?: number; // Padrão: 75%
  initialStudents?: StudentAttendance[];
  onSaved?: () => void;
}

export default function AttendanceSheet({
  classroomId,
  courseTitle = 'Língua Brasileira de Sinais - Libras Básico',
  classroomCode = 'LIBRAS-2026.1',
  minAttendancePct = 75,
  initialStudents = [
    {
      id: 's1',
      name: 'Lucas Alexandre Vieira',
      email: 'lucas.aluno@aluno.coper.edu.br',
      accumulatedPct: 92,
      isPresent: true,
    },
    {
      id: 's2',
      name: 'Mariana Silva Santos',
      email: 'mariana.silva@aluno.coper.edu.br',
      accumulatedPct: 70, // Alerta < 75%
      isPresent: true,
    },
    {
      id: 's3',
      name: 'Gabriel Costa Ribeiro',
      email: 'gabriel.costa@aluno.coper.edu.br',
      accumulatedPct: 85,
      isPresent: false,
    },
    {
      id: 's4',
      name: 'Beatriz Lima de Oliveira',
      email: 'beatriz.lima@aluno.coper.edu.br',
      accumulatedPct: 60, // Alerta < 75%
      isPresent: true,
    },
    {
      id: 's5',
      name: 'Matheus Henrique Duarte',
      email: 'matheus.duarte@aluno.coper.edu.br',
      accumulatedPct: 100,
      isPresent: true,
    },
  ],
  onSaved,
}: AttendanceSheetProps) {
  const [students, setStudents] = useState<StudentAttendance[]>(initialStudents);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [isSaving, setIsSaving] = useState(false);

  // Contador de presença em tempo real
  const totalStudents = students.length;
  const presentCount = useMemo(() => students.filter((s) => s.isPresent).length, [students]);
  const absentCount = totalStudents - presentCount;
  const presentPct = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

  // Filtragem rápida de alunos na tela
  const filteredStudents = useMemo(() => {
    return students.filter((s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [students, searchTerm]);

  // Alternar presença do aluno
  const toggleAttendance = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, isPresent: !s.isPresent } : s))
    );
  };

  // Marcar todos como presentes
  const markAllPresent = () => {
    setStudents((prev) => prev.map((s) => ({ ...s, isPresent: true })));
    toast.success('Todos os alunos marcados como presentes!');
  };

  // Salvar chamada na API
  const handleSaveAttendance = async () => {
    setIsSaving(true);
    try {
      const records = students.map((s) => ({
        studentId: s.id,
        isPresent: s.isPresent,
        notes: s.notes || undefined,
      }));

      await registrarChamada(classroomId, selectedDate, records);
      toast.success('Chamada registrada com sucesso!');
      if (onSaved) onSaved();
    } catch (err: any) {
      console.error('Erro ao salvar presença:', err);
      toast.error(err?.response?.data?.message || err?.response?.data?.details?.[0]?.message || 'Erro ao registrar chamada.');
    } finally {
      setIsSaving(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <div className="w-full max-w-2xl mx-auto pb-28 text-[#0F172A]">
      {/* 1. CABEÇALHO DA AULA (Mobile-First) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-sm mb-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-[#0B3B60]" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-xs font-bold mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Turma: {classroomCode}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B3B60] leading-tight">
              {courseTitle}
            </h2>
          </div>

          {/* Seletor de Data */}
          <div className="flex items-center gap-2 bg-[#F1F5F9] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs">
            <Calendar className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-[#0F172A] focus:outline-none font-semibold cursor-pointer"
            />
          </div>
        </div>

        {/* Contador de Presença em Tempo Real */}
        <div className="grid grid-cols-3 gap-2 bg-[#F1F5F9] p-3 rounded-xl border border-[#E2E8F0] text-center">
          <div className="p-2">
            <span className="text-[11px] font-bold text-[#475569] uppercase tracking-wider block">
              Inscritos
            </span>
            <span className="text-lg sm:text-xl font-bold text-[#0B3B60]">{totalStudents}</span>
          </div>

          <div className="p-2 border-x border-[#E2E8F0]">
            <span className="text-[11px] font-bold text-[#166534] uppercase tracking-wider block flex items-center justify-center gap-1">
              <UserCheck className="w-3 h-3" />
              Presentes
            </span>
            <span className="text-lg sm:text-xl font-bold text-[#166534]">
              {presentCount} <span className="text-xs text-[#475569] font-normal">({presentPct}%)</span>
            </span>
          </div>

          <div className="p-2">
            <span className="text-[11px] font-bold text-[#991B1B] uppercase tracking-wider block flex items-center justify-center gap-1">
              <UserX className="w-3 h-3" />
              Ausentes
            </span>
            <span className="text-lg sm:text-xl font-bold text-[#991B1B]">{absentCount}</span>
          </div>
        </div>
      </div>

      {/* 2. BARRA DE AÇÕES RÁPIDAS & BUSCA */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar aluno por nome..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#0B3B60] transition-all"
          />
        </div>

        <button
          type="button"
          onClick={markAllPresent}
          className="bg-white hover:bg-[#F1F5F9] text-[#0B3B60] border border-[#E2E8F0] font-semibold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 shrink-0 cursor-pointer shadow-sm"
        >
          <CheckCheck className="w-4 h-4 text-[#166534]" />
          <span>Marcar Todos Presentes</span>
        </button>
      </div>

      {/* 3. LISTA DE CHAMADA (Cards Reativos Otimizados para Toque) */}
      <div className="space-y-3">
        {filteredStudents.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-[#475569]">
            <Users className="w-8 h-8 mx-auto text-[#94A3B8] mb-2" />
            <p className="text-sm">Nenhum aluno encontrado para os critérios de busca.</p>
          </div>
        ) : (
          filteredStudents.map((student) => {
            const isBelowMin = student.accumulatedPct < minAttendancePct;

            return (
              <div
                key={student.id}
                onClick={() => toggleAttendance(student.id)}
                className={`group select-none cursor-pointer p-4 rounded-2xl border transition-all duration-200 active:scale-[0.98] ${
                  student.isPresent
                    ? 'bg-white border-[#166534]/40 shadow-sm'
                    : 'bg-[#FEE2E2]/40 border-[#FECACA]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  {/* Foto/Avatar e Dados */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 transition-all ${
                        student.isPresent
                          ? 'bg-[#0B3B60] text-white'
                          : 'bg-[#FEE2E2] text-[#991B1B]'
                      }`}
                    >
                      {getInitials(student.name)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm text-[#0F172A] truncate group-hover:text-[#0B3B60] transition-colors">
                          {student.name}
                        </h4>
                        {isBelowMin && (
                          <span
                            title={`Frequência abaixo de ${minAttendancePct}%`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold shrink-0"
                          >
                            <AlertTriangle className="w-2.5 h-2.5" />
                            {student.accumulatedPct}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475569] truncate">{student.email}</p>

                      {/* Resumo da Frequência Acumulada */}
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="w-24 bg-[#E2E8F0] rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isBelowMin ? 'bg-[#92400E]' : 'bg-[#166534]'
                            }`}
                            style={{ width: `${Math.min(student.accumulatedPct, 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-[#475569] font-medium">
                          {student.accumulatedPct}% acum.
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Botão de Alternância Rápida (1-Touch) */}
                  <div className="shrink-0">
                    {student.isPresent ? (
                      <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#DCFCE7] text-[#166534] font-bold text-xs">
                        <CheckCircle2 className="w-4 h-4 text-[#166534]" />
                        <span>Presente</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FEE2E2] text-[#991B1B] font-bold text-xs">
                        <XCircle className="w-4 h-4 text-[#991B1B]" />
                        <span>Ausente</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 4. AÇÃO PRINCIPAL FIXA NO RODAPÉ (Mobile-First) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 p-4 bg-white/95 backdrop-blur-xl border-t border-[#E2E8F0]">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
          <div className="text-xs">
            <span className="text-[#475569] block">Total Marcado:</span>
            <span className="font-bold text-sm text-[#0B3B60]">
              {presentCount} de {totalStudents} presentes
            </span>
          </div>

          <button
            type="button"
            onClick={handleSaveAttendance}
            disabled={isSaving}
            className="bg-[#0B3B60] hover:bg-[#082A45] text-white font-bold text-sm px-7 py-3 rounded-xl shadow-md flex items-center justify-center gap-2.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                <span>Gravando no Banco...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Salvar Chamada da Aula</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
