import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import {
  ShieldCheck,
  Search,
  Award,
  CheckCircle2,
  XCircle,
  FileText,
  Calendar,
  Clock,
  User,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Copy,
  Check,
  QrCode,
  Sparkles,
  Lock,
  LogIn,
  LayoutDashboard,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { paginaInicial, perfil } from '../context/perfis';
import { apiUrl, certificatePdfUrl } from '../services/api';
import fmpLogo from '../assets/fmplogo.png';
import './ValidateCertificatePage.css';

interface CertificateData {
  isValid: boolean;
  status: string;
  authHash: string;
  beneficiaryName: string;
  beneficiaryCpfMasked: string;
  documentType: string;
  documentTypeName: string;
  isStudent?: boolean;
  title: string;
  description?: string;
  hoursCompleted: number;
  issuedAt: string;
  details?: {
    isStudent?: boolean;
    matricula?: string;
    courseTitle?: string;
    classroomCode?: string;
    instructorName?: string;
    campaignTitle?: string;
    validatedByName?: string;
    receivedByName?: string;
    donationItemsCount?: number;
    donationSummary?: string[];
    items?: Array<{
      description: string;
      category?: string;
      quantity: number;
      unit?: string;
    }>;
  };
}

export default function ValidateCertificatePage() {
  const { usuario } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [hashInput, setHashInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const lastQueriedRef = useRef<string | null>(null);

  const hasActiveSession = Boolean(usuario?.accessToken || usuario?.id);
  const userRole = perfil(usuario);
  const panelPath = hasActiveSession
    ? userRole === 'CIVIL'
      ? '/registrar-doacao'
      : paginaInicial(usuario)
    : '/login';

  const handleValidate = useCallback(
    async (codeToVerify?: string, syncUrl = false) => {
      const raw = codeToVerify !== undefined ? codeToVerify : hashInput;
      const code = raw.trim();

      if (!code) {
        setCertificate(null);
        setError('Por favor, informe o código verificador (Hash) do documento para consultar.');
        return;
      }

      lastQueriedRef.current = code.toLowerCase();
      setHashInput(code);
      if (syncUrl) {
        setSearchParams({ code }, { replace: true });
      }

      setLoading(true);
      setError(null);
      setCertificate(null);

      try {
        const response = await axios.get(apiUrl(`/public/validar/${encodeURIComponent(code)}`));
        if (response.data?.data) {
          setCertificate(response.data.data);
        } else {
          throw new Error('Formato de resposta inesperado.');
        }
      } catch (err: any) {
        if (err.response?.status === 404) {
          setError(
            err.response?.data?.message ||
              'Documento não localizado. O código verificador informado é inválido ou não corresponde a nenhum registro oficial do Sistema COPER 3.0.'
          );
        } else if (err.response?.status === 400) {
          setError(
            err.response?.data?.message ||
              'Este documento foi localizado, mas ainda não foi homologado pela coordenação COPER.'
          );
        } else {
          setError(
            err.response?.data?.message ||
              'Falha ao consultar a autenticidade do documento. Tente novamente em instantes.'
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [hashInput, setSearchParams]
  );

  // Leitura automática ao abrir ou navegar para /validar?code=XYZ (QR Code do PDF)
  useEffect(() => {
    const rawParam = searchParams.get('code') || searchParams.get('hash');
    const urlCode = rawParam ? rawParam.trim() : '';

    if (urlCode) {
      if (lastQueriedRef.current !== urlCode.toLowerCase()) {
        setHashInput(urlCode);
        handleValidate(urlCode, false);
      }
    }
  }, [searchParams, handleValidate]);

  const handleReset = () => {
    lastQueriedRef.current = null;
    setHashInput('');
    setCertificate(null);
    setError(null);
    setCopied(false);
    setSearchParams({}, { replace: true });
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-';
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateStr));
  };

  return (
    <div className="validate-page">
      {/* ── HEADER INSTITUCIONAL (SEMPRE VISÍVEL ANTES E DEPOIS DA CONSULTA) ── */}
      <header className="validate-header">
        <div className="validate-header-inner">
          <Link to="/" className="validate-brand" title="Voltar para a Página Inicial">
            <img src={fmpLogo} alt="Logo FMP" className="validate-brand-logo" />
            <div className="validate-brand-texts">
              <span className="validate-brand-title">COPER - FMP</span>
              <span className="validate-brand-sub">Portal de Autenticidade de Documentos</span>
            </div>
          </Link>

          <nav className="validate-header-nav" aria-label="Navegação da validação">
            <Link to="/" className="btn-header-back">
              <ArrowLeft size={15} />
              <span>Voltar para o Início</span>
            </Link>

            <Link to={panelPath} className="btn-header-login">
              {hasActiveSession ? <LayoutDashboard size={15} /> : <LogIn size={15} />}
              <span>{hasActiveSession ? 'Ir para meu Painel' : 'Acessar Portal'}</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* ── CONTEÚDO PRINCIPAL ────────────────────────────── */}
      <main className="validate-main">
        {/* Hero */}
        <div className="validate-hero">
          <div className="validate-hero-badge">
            <ShieldCheck size={14} />
            <span>Auditoria Criptográfica de Autenticidade Digital</span>
          </div>
          <h1>
            Valide <span>Certificados e Declarações</span> Oficiais
          </h1>
          <p>
            Insira o código verificador (Hash) impresso no rodapé do documento oficial ou escaneie o QR Code para
            auditar sua veracidade em tempo real, diretamente na base de dados da FMP.
          </p>
        </div>

        {/* Formulário de busca */}
        <div className="validate-search-card">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleValidate(hashInput, true);
            }}
            className="validate-search-form"
          >
            <div className="validate-search-input-wrap">
              <span className="validate-search-icon">
                <Search size={16} />
              </span>
              <input
                ref={inputRef}
                id="hash-input"
                type="text"
                className="validate-input"
                value={hashInput}
                onChange={(e) => setHashInput(e.target.value)}
                placeholder="Cole ou digite o código verificador (UUID / Hash)..."
                autoComplete="off"
              />
            </div>

            <button
              type="submit"
              className="btn-validate"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="spin" />
                  <span>Consultando...</span>
                </>
              ) : (
                <>
                  <span>Verificar</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            {(certificate || error || hashInput.trim()) && (
              <button
                type="button"
                onClick={handleReset}
                className="btn-clear-search"
                title="Limpar busca e iniciar nova consulta"
              >
                <RotateCcw size={15} />
                <span>Nova Consulta / Limpar</span>
              </button>
            )}
          </form>

          {/* Atalhos para testes rápidos */}
          <div className="validate-shortcuts-row">
            <span>Exemplos para conferência:</span>
            <button
              type="button"
              onClick={() => handleValidate('fmp-d001-lucas-agasalho-2026', true)}
              className="validate-shortcut-chip"
            >
              fmp-d001-lucas-agasalho-2026 (Doação Aluno)
            </button>
            <button
              type="button"
              onClick={() => handleValidate('tok-civil-001', true)}
              className="validate-shortcut-chip"
            >
              tok-civil-001 (Doação Civil)
            </button>
            <button
              type="button"
              onClick={() => handleValidate('tok-lucas-libras', true)}
              className="validate-shortcut-chip"
            >
              tok-lucas-libras (Curso Libras)
            </button>
          </div>
        </div>

        {/* Feedback de Erro */}
        {error && (
          <div className="validate-error" role="alert">
            <XCircle size={20} />
            <div style={{ flex: 1 }}>
              <h4>Documento Não Validado</h4>
              <p>{error}</p>
            </div>
            <button type="button" onClick={handleReset} className="btn-error-retry">
              <RotateCcw size={14} />
              <span>Nova Consulta / Limpar</span>
            </button>
          </div>
        )}

        {/* ── RESULTADO DA VALIDAÇÃO ─────────────────────── */}
        {certificate && (
          <div className="validate-result-card">
            <div className="validate-result-topbar" />

            {/* Cabeçalho do resultado */}
            <div className="validate-result-header">
              <div className="validate-status-valid">
                <div className="validate-status-icon">
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <span className="validate-status-label">DOCUMENTO AUTÊNTICO E VÁLIDO</span>
                  <h3 className="validate-status-title">{certificate.documentTypeName}</h3>
                </div>
              </div>

              <div className="validate-authentic-badge">
                <Lock size={13} />
                <span>Autenticidade Garantida — FMP</span>
              </div>
            </div>

            {/* Grid de dados */}
            <div className="validate-fields-grid">
              {/* Beneficiário */}
              <div className="validate-field">
                <div className="validate-field-label">
                  <User size={13} />
                  Beneficiário / Titular
                </div>
                <p className="validate-field-value">{certificate.beneficiaryName}</p>
                <p className="validate-field-sub">CPF: {certificate.beneficiaryCpfMasked}</p>
              </div>

              {/* Título */}
              <div className="validate-field">
                <div className="validate-field-label">
                  <Award size={13} />
                  Título do Documento
                </div>
                <p className="validate-field-value accent">{certificate.title}</p>
                {certificate.description && (
                  <p className="validate-field-sub">{certificate.description}</p>
                )}
              </div>

              {/* Horas Complementares */}
              {(certificate.isStudent || certificate.documentType === 'COURSE_CERTIFICATE' || certificate.hoursCompleted > 0) ? (
                <div className="validate-field">
                  <div className="validate-field-label">
                    <Clock size={13} />
                    Horas Complementares Homologadas
                  </div>
                  <p className="validate-hours-big">
                    {certificate.hoursCompleted}
                    <span className="validate-hours-unit"> horas computadas</span>
                  </p>
                  {certificate.details?.matricula && (
                    <p className="validate-field-sub">Matrícula: {certificate.details.matricula}</p>
                  )}
                </div>
              ) : (
                <div className="validate-field">
                  <div className="validate-field-label">
                    <Award size={13} />
                    Modalidade do Documento
                  </div>
                  <p className="validate-field-value accent">Ação Social Solidária</p>
                  <p className="validate-field-sub">Doador da Comunidade / Corpo Docente</p>
                </div>
              )}

              {/* Data de homologação / emissão */}
              <div className="validate-field">
                <div className="validate-field-label">
                  <Calendar size={13} />
                  Data da Homologação / Emissão
                </div>
                <p className="validate-field-value">{formatDate(certificate.issuedAt)}</p>
                <p className="validate-field-sub" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={11} style={{ color: '#0B3B60' }} />
                  Chancela digital oficial FMP
                </p>
              </div>

              {/* Responsável pela Validação */}
              {certificate.details?.validatedByName && (
                <div className="validate-field">
                  <div className="validate-field-label">
                    <ShieldCheck size={13} />
                    Homologado por
                  </div>
                  <p className="validate-field-value">{certificate.details.validatedByName}</p>
                  {certificate.details.receivedByName && (
                    <p className="validate-field-sub">Balcão: {certificate.details.receivedByName}</p>
                  )}
                </div>
              )}

              {/* Detalhes extras se houver (Curso) */}
              {certificate.details?.courseTitle && (
                <div className="validate-field">
                  <div className="validate-field-label">
                    <FileText size={13} />
                    Curso de Extensão Universitária
                  </div>
                  <p className="validate-field-value">{certificate.details.courseTitle}</p>
                  {certificate.details.classroomCode && (
                    <p className="validate-field-sub">Turma: {certificate.details.classroomCode}</p>
                  )}
                  {certificate.details.instructorName && (
                    <p className="validate-field-sub">Professor(a): {certificate.details.instructorName}</p>
                  )}
                </div>
              )}

              {/* Detalhes de itens doados */}
              {(certificate.details?.donationItemsCount ?? 0) > 0 && (
                <div className="validate-field" style={{ gridColumn: '1 / -1' }}>
                  <div className="validate-field-label">
                    <Award size={13} />
                    Relação de Itens Homologados ({certificate.details?.donationItemsCount} registros)
                  </div>
                  {certificate.details?.items && certificate.details.items.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '6px' }}>
                      {certificate.details.items.map((it, idx) => (
                        <span
                          key={idx}
                          style={{
                            background: '#FFFFFF',
                            border: '1px solid #E2E8F0',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '0.82rem',
                            color: '#0F172A',
                          }}
                        >
                          <strong>{it.quantity} {it.unit || 'un.'}</strong> — {it.description}{' '}
                          <span style={{ color: '#475569' }}>({it.category || 'Geral'})</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="validate-hours-big">
                      {certificate.details!.donationItemsCount}
                      <span className="validate-hours-unit"> itens conferidos no balcão</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Hash e ações */}
            <div className="validate-hash-area">
              <div className="validate-hash-info">
                <span className="validate-hash-label">Código Verificador Oficial (Hash)</span>
                <div className="validate-hash-row">
                  <span className="validate-hash-code">{certificate.authHash}</span>
                  <button
                    className={`btn-copy ${copied ? 'copied' : ''}`}
                    onClick={() => copyToClipboard(certificate.authHash)}
                    title="Copiar código verificador"
                    type="button"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>
              </div>

              <div className="validate-btn-row">
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn-reset-result"
                >
                  <RotateCcw size={14} />
                  <span>Nova Consulta / Limpar</span>
                </button>

                <a
                  href={certificatePdfUrl(certificate.authHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-open-pdf"
                >
                  <FileText size={14} />
                  <span>Abrir PDF Oficial</span>
                  <ExternalLink size={12} style={{ opacity: 0.7 }} />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ── ESTADO INICIAL (sem busca) ─────────────────── */}
        {!certificate && !loading && !error && (
          <>
            <div className="validate-empty-card">
              <div className="validate-empty-icon">
                <QrCode size={24} />
              </div>
              <p className="validate-empty-title">Como funciona a validação?</p>
              <p className="validate-empty-desc">
                Todos os certificados e declarações de doação emitidos pelo COPER 3.0 possuem um identificador
                criptográfico único (Hash UUID) e um QR Code. Ao escanear o QR Code ou inserir o código acima,
                a autenticidade e as horas são conferidas instantaneamente na base de dados oficial da FMP.
              </p>
            </div>

            <div className="validate-steps">
              <div className="validate-step-card">
                <div className="validate-step-num">1</div>
                <p className="validate-step-title">Localize o Código</p>
                <p className="validate-step-desc">
                  Encontre o código verificador (Hash) no rodapé do certificado ou declaração oficial.
                </p>
              </div>
              <div className="validate-step-card">
                <div className="validate-step-num">2</div>
                <p className="validate-step-title">Insira ou Escaneie</p>
                <p className="validate-step-desc">
                  Cole o código no campo acima ou escaneie o QR Code com seu celular para preenchimento automático.
                </p>
              </div>
              <div className="validate-step-card">
                <div className="validate-step-num">3</div>
                <p className="validate-step-title">Resultado Imediato</p>
                <p className="validate-step-desc">
                  O sistema retorna autenticidade, dados do titular e horas computadas em tempo real.
                </p>
              </div>
            </div>
          </>
        )}
      </main>

      {/* ── FOOTER INSTITUCIONAL ──────────────────────────── */}
      <footer className="validate-footer">
        <p>
          © 2026 <strong>COPER - FMP</strong> • Faculdade Municipal de Palhoça •
          Verificação Criptográfica de Documentos Oficiais.
        </p>
      </footer>
    </div>
  );
}
