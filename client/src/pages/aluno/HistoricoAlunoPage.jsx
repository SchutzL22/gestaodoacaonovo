import { useEffect, useState } from 'react';
import { Award, ExternalLink, Download } from 'lucide-react';
import api, { certificatePdfUrl } from '../../services/api';
import { Link } from 'react-router-dom';

export default function HistoricoAlunoPage() {
  const [certificados, setCertificados] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(0);
  const [estado, setEstado] = useState('carregando');

  useEffect(() => {
    const controller = new AbortController();
    api.get('/certificates', { params: { page: pagina }, signal: controller.signal })
      .then(({ data }) => {
        setCertificados(data.data.certificates);
        setPaginas(data.data.pagination.totalPages);
        setEstado('pronto');
      })
      .catch(() => { if (!controller.signal.aborted) setEstado('erro'); });
    return () => controller.abort();
  }, [pagina]);

  function mudarPagina(proxima) {
    setEstado('carregando');
    setPagina(proxima);
  }

  return (
    <div className="p-2 sm:p-4 space-y-6 text-[#0F172A] max-w-5xl mx-auto">
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
        <h1 className="text-2xl font-bold text-[#0B3B60]">Histórico de Documentos e Certificados</h1>
        <p className="text-xs text-[#475569] mt-1">
          A COPER emite o comprovante oficial e o aluno faz o lançamento no sistema acadêmico. Baixe o PDF oficial ou valide a autenticidade online.
        </p>
      </div>

      <div className="space-y-4">
        {estado === 'carregando' && <p role="status" className="text-[#475569] text-sm">Carregando certificados…</p>}
        {estado === 'erro' && <p role="alert" className="text-[#991B1B] bg-[#FEE2E2] p-3 rounded-xl text-sm font-semibold">Não foi possível carregar seus certificados.</p>}
        {estado === 'pronto' && !certificados.length && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center text-[#475569] text-sm">
            Nenhum certificado emitido até o momento.
          </div>
        )}
        {estado === 'pronto' && certificados.map((c) => (
          <div
            key={c.id}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#0B3B60] border border-[#BFDBFE] flex items-center justify-center shrink-0 mt-0.5">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-[#166534] bg-[#DCFCE7] px-2.5 py-0.5 rounded-full">
                  Emitido
                </span>
                <h3 className="font-bold text-[#0B3B60] text-sm mt-1.5">{c.title}</h3>
                <p className="text-xs text-[#475569] mt-1 font-mono">Código Hash: {c.authHash}</p>
                <div className="flex items-center gap-3 text-xs text-[#475569] mt-2">
                  <span>Emitido em: {new Date(c.issuedAt).toLocaleDateString('pt-BR')}</span>
                  <span>•</span>
                  <span className="font-bold text-[#1D4ED8]">{c.hours ?? 0} h no comprovante</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <a
                className="bg-[#0B3B60] hover:bg-[#082A45] text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5"
                href={certificatePdfUrl(c.authHash)}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar PDF</span>
              </a>
              <Link
                to={`/validar?code=${c.authHash}`}
                className="bg-white hover:bg-[#F1F5F9] text-[#1D4ED8] text-xs font-semibold px-3 py-2 rounded-xl border border-[#E2E8F0] transition-colors flex items-center gap-1.5"
              >
                <span>Validar</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
        {paginas > 1 && <nav aria-label="Páginas do histórico" className="flex items-center justify-center gap-4 pt-2">
          <button className="btn-secondary" disabled={pagina === 1} onClick={() => mudarPagina(pagina - 1)}>Anterior</button>
          <span className="text-sm font-semibold text-[#0F172A]">{pagina} de {paginas}</span>
          <button className="btn-secondary" disabled={pagina >= paginas} onClick={() => mudarPagina(pagina + 1)}>Próxima</button>
        </nav>}
      </div>
    </div>
  );
}
