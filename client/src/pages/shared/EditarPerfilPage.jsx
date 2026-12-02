import React, { useState } from 'react';
import { useAuth } from '../../context/useAuth';
import { User, Mail, Lock, Save } from 'lucide-react';
import { atualizarPerfil, getSessao } from '../../services/api';
import toast from 'react-hot-toast';

export default function EditarPerfilPage() {
  const { usuario, entrar } = useAuth();
  const [nome, setNome] = useState(usuario?.name || usuario?.nome || '');
  const [email] = useState(usuario?.email || '');
  const [novaSenha, setNovaSenha] = useState('');

  const [salvando, setSalvando] = useState(false);
  async function handleSubmit(e) {
    e.preventDefault();
    setSalvando(true);
    try {
      const perfil = await atualizarPerfil(usuario.id, nome.trim(), novaSenha || undefined);
      entrar({ ...getSessao(), name: perfil.nome, nome: perfil.nome });
      setNome(perfil.nome);
      setNovaSenha('');
      toast.success('Perfil atualizado com sucesso!');
    } catch (err) {
      toast.error(err.response?.data?.details?.[0]?.message || err.response?.data?.message || 'Erro ao salvar o perfil.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="p-2 sm:p-4 space-y-6 text-[#0F172A] max-w-2xl mx-auto">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-[#0B3B60]">Editar Perfil</h1>
        <p className="text-xs text-[#475569] mt-1">Gerencie suas credenciais e dados cadastrais no COPER 3.0.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4 shadow-sm">
        <div>
          <label className="text-xs font-bold text-[#475569] block mb-1.5">Nome Completo</label>
          <div className="relative">
            <User className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text" required minLength={3}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-[#475569] block mb-1.5">E-mail Institucional</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              disabled
              className="w-full bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#475569] cursor-not-allowed"
            />
          </div>
        </div>

        <div className="border-t border-[#E2E8F0] pt-4">
          <label className="text-xs font-bold text-[#475569] block mb-1.5">Nova Senha (opcional)</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password" minLength={6} autoComplete="new-password"
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              placeholder="Digite apenas se desejar alterar"
              className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#0B3B60]"
            />
          </div>
        </div>

        <button
          type="submit" disabled={salvando}
          className="w-full bg-[#0B3B60] hover:bg-[#082A45] text-white font-bold text-sm py-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm mt-4"
        >
          <Save className="w-4 h-4" />
          <span>{salvando ? 'Salvando...' : 'Salvar alterações'}</span>
        </button>
      </form>
    </div>
  );
}
