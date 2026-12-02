import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/presentation/app.js';
import { prisma } from '../src/infrastructure/database/prisma.js';
import { Role, DonationStatus, CampaignStatus, UserRole } from '../src/domain/enums/index.js';
import { TokenService } from '../src/infrastructure/security/TokenService.js';

describe('Suíte de Testes Automatizados — Doações e Certificados (doacoes.test.ts)', () => {
  // Campanhas temporárias com datas relativas ao momento do teste (100% determinístico)
  let CAMP_ATIVA_ID = '';
  let CAMP_PASCOA_ID = '';
  let CAMP_NATAL_ID = '';

  let coperUser: any;
  let coperToken: string;
  let alunoAtivo: any;
  let alunoToken: string;
  let alunoInativo: any;
  let civilUser: any;
  let civilToken: string;
  let profUser: any;
  let profToken: string;

  beforeAll(async () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const campAtiva = await prisma.campaign.create({
      data: {
        title: `Campanha Teste Ativa ${now}`,
        description: 'Campanha ativa criada para teste automatizado.',
        status: CampaignStatus.ACTIVE,
        startDate: new Date(now - 10 * day),
        endDate: new Date(now + 10 * day),
      },
    });
    CAMP_ATIVA_ID = campAtiva.id;

    const campEncerrada = await prisma.campaign.create({
      data: {
        title: `Campanha Teste Encerrada ${now}`,
        description: 'Campanha encerrada criada para teste automatizado.',
        status: CampaignStatus.CLOSED,
        startDate: new Date(now - 30 * day),
        endDate: new Date(now - 5 * day),
      },
    });
    CAMP_PASCOA_ID = campEncerrada.id;

    const campFutura = await prisma.campaign.create({
      data: {
        title: `Campanha Teste Futura ${now}`,
        description: 'Campanha futura criada para teste automatizado.',
        status: CampaignStatus.FUTURE,
        startDate: new Date(now + 10 * day),
        endDate: new Date(now + 30 * day),
      },
    });
    CAMP_NATAL_ID = campFutura.id;

    // Buscar ou garantir usuários de teste no banco
    coperUser = await prisma.user.findFirst({ where: { role: UserRole.COPER } });
    coperToken = TokenService.generateAccessToken({
      userId: coperUser.id,
      email: coperUser.email,
      role: Role.COPER,
    });

    alunoAtivo = await prisma.user.findFirst({
      where: { role: UserRole.ALUNO, isActive: true },
    });
    alunoToken = TokenService.generateAccessToken({
      userId: alunoAtivo.id,
      email: alunoAtivo.email,
      role: Role.ALUNO,
    });

    alunoInativo = await prisma.user.findFirst({
      where: { email: 'aluno.inativo@aluno.fmpsc.edu.br' },
    });

    civilUser = await prisma.user.findFirst({ where: { role: UserRole.CIVIL } });
    civilToken = TokenService.generateAccessToken({
      userId: civilUser.id,
      email: civilUser.email,
      role: Role.CIVIL,
    });

    profUser = await prisma.user.findFirst({ where: { role: UserRole.PROFESSOR } });
    profToken = TokenService.generateAccessToken({
      userId: profUser.id,
      email: profUser.email,
      role: Role.PROFESSOR,
    });
  });

  afterAll(async () => {
    const campIds = [CAMP_ATIVA_ID, CAMP_PASCOA_ID, CAMP_NATAL_ID].filter(Boolean);
    if (campIds.length > 0) {
      await prisma.donation.deleteMany({ where: { campaignId: { in: campIds } } });
      await prisma.campaign.deleteMany({ where: { id: { in: campIds } } });
    }
  });

  describe('1. Bloqueio de Doação em Campanhas FUTURA ou ENCERRADA', () => {
    it('deve rejeitar registro de doação para campanha com status FUTURA (HTTP 400)', async () => {
      const response = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: CAMP_NATAL_ID,
          items: [
            { description: 'Brinquedos Educativos', category: 'BRINQUEDOS', quantity: 3 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe('error');
      expect(response.body.message).toMatch(/FUTURA ou ENCERRADA/i);
    });

    it('deve rejeitar registro de doação para campanha ENCERRADA (HTTP 400)', async () => {
      const response = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: CAMP_PASCOA_ID,
          items: [
            { description: 'Chocolates e Ovos de Páscoa', category: 'ALIMENTOS', quantity: 5 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe('error');
      expect(response.body.message).toMatch(/FUTURA ou ENCERRADA/i);
    });

    it('deve rejeitar doação anônima de Civil sem login para campanha FUTURA (HTTP 400)', async () => {
      const response = await request(app)
        .post('/api/public/doacoes/anonima')
        .send({
          donorName: 'Doador Solidário',
          donorCpf: '11122233344',
          campaignId: CAMP_NATAL_ID,
          items: [
            { description: 'Cesta de Natal', category: 'ALIMENTOS', quantity: 1 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toMatch(/não está ativa|FUTURA|ENCERRADA/i);
    });

    it('deve aceitar com sucesso o registro de doação vinculada a campanha ATIVA (HTTP 201)', async () => {
      const response = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: CAMP_ATIVA_ID,
          items: [
            { description: 'Cobertores Térmicos', category: 'ROUPAS', quantity: 2 },
          ],
          observation: 'Doação de teste para campanha ativa',
        });

      expect(response.status).toBe(201);
      expect(response.body.status).toBe('success');
      const donation = response.body.data.donation || response.body.data;
      expect(donation.id).toBeDefined();
      expect(donation.status).toBe(DonationStatus.PENDING);
    });
  });

  describe('2. Bloqueio de Aprovação de Horas para Aluno com Matrícula Inativa (RN05)', () => {
    it('deve bloquear a aprovação de doação e horas para aluno inativo (HTTP 400)', async () => {
      // Criar doação PENDENTE vinculada ao aluno inativo diretamente no banco
      const doacaoInativo = await prisma.donation.create({
        data: {
          userId: alunoInativo.id,
          status: DonationStatus.PENDING,
          authHash: `test-hash-inativo-${Date.now()}`,
          items: {
            create: [{ description: 'Casacos de Inverno', category: 'ROUPAS', quantity: 3 }],
          },
        },
      });

      // Gestor COPER tenta homologar com horas
      const response = await request(app)
        .patch(`/api/donations/${doacaoInativo.id}/validate`)
        .set('Authorization', `Bearer ${coperToken}`)
        .send({
          status: DonationStatus.APPROVED,
          hoursEarned: 10,
          observation: 'Tentativa de homologação inválida para aluno inativo',
        });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe('error');
      expect(response.body.message).toMatch(/matrícula inativa/i);

      // Limpeza da doação de teste
      await prisma.donationItem.deleteMany({ where: { donationId: doacaoInativo.id } });
      await prisma.donation.delete({ where: { id: doacaoInativo.id } });
    });
  });

  describe('3. Aprovação de Doação de CIVIL e PROFESSOR sem Crédito de Horas (RN13)', () => {
    it('deve aprovar doação de CIVIL concedendo 0h e emitindo documento solidário', async () => {
      const doacaoCivil = await prisma.donation.create({
        data: {
          userId: civilUser.id,
          status: DonationStatus.PENDING,
          authHash: `test-hash-civil-${Date.now()}`,
          items: {
            create: [{ description: 'Fardo de Arroz 5kg', category: 'ALIMENTOS', quantity: 4 }],
          },
        },
      });

      const userAntes = await prisma.user.findUnique({ where: { id: civilUser.id } });
      const saldoAntes = userAntes?.totalHoursEarned || 0;

      // COPER aprova informando 15 horas no body (o sistema deve zerar por ser CIVIL)
      const response = await request(app)
        .patch(`/api/donations/${doacaoCivil.id}/validate`)
        .set('Authorization', `Bearer ${coperToken}`)
        .send({
          status: DonationStatus.APPROVED,
          hoursEarned: 15,
          observation: 'Doação da comunidade homologada sem concessão acadêmica',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('success');
      const donationData = response.body.data.donation || response.body.data;
      expect(donationData.hoursEarned).toBe(0); // Forçado a 0h pela regra de negócio

      // Saldo do usuário permanece inalterado
      const userDepois = await prisma.user.findUnique({ where: { id: civilUser.id } });
      expect(userDepois?.totalHoursEarned).toBe(saldoAntes);

      // Certificado emitido sem menção a horas
      const cert = await prisma.certificate.findFirst({
        where: { donationId: doacaoCivil.id },
      });
      expect(cert).toBeDefined();
      expect(cert?.hours).toBe(0);

      // Limpeza
      if (cert) await prisma.certificate.delete({ where: { id: cert.id } });
      await prisma.donationItem.deleteMany({ where: { donationId: doacaoCivil.id } });
      await prisma.donation.delete({ where: { id: doacaoCivil.id } });
    });

    it('deve aprovar doação de PROFESSOR concedendo 0h e sem alterar saldo', async () => {
      const doacaoProf = await prisma.donation.create({
        data: {
          userId: profUser.id,
          status: DonationStatus.PENDING,
          authHash: `test-hash-prof-${Date.now()}`,
          items: {
            create: [{ description: 'Livros Didáticos', category: 'LIVROS', quantity: 10 }],
          },
        },
      });

      const response = await request(app)
        .patch(`/api/donations/${doacaoProf.id}/validate`)
        .set('Authorization', `Bearer ${coperToken}`)
        .send({
          status: DonationStatus.APPROVED,
          hoursEarned: 20,
        });

      expect(response.status).toBe(200);
      const donationProfData = response.body.data.donation || response.body.data;
      expect(donationProfData.hoursEarned).toBe(0);

      // Limpeza
      await prisma.certificate.deleteMany({ where: { donationId: doacaoProf.id } });
      await prisma.donationItem.deleteMany({ where: { donationId: doacaoProf.id } });
      await prisma.donation.delete({ where: { id: doacaoProf.id } });
    });
  });

  describe('4. Aprovação de Doação de ALUNO e Validação Pública de Autenticidade', () => {
    it('deve aprovar doação de ALUNO somando horas no saldo e emitindo hash verificável na rota pública', async () => {
      // Garante margem de limite semestral para o teste
      await prisma.user.update({
        where: { id: alunoAtivo.id },
        data: { semesterHoursLimit: 100, totalHoursEarned: 10 },
      });
      const saldoAntes = 10;

      const doacaoAluno = await prisma.donation.create({
        data: {
          userId: alunoAtivo.id,
          status: DonationStatus.PENDING,
          authHash: `test-hash-aluno-${Date.now()}`,
          items: {
            create: [{ description: 'Pacotes de Feijão 1kg', category: 'ALIMENTOS', quantity: 5 }],
          },
        },
      });

      const HORAS_CONCEDIDAS = 6;

      // COPER aprova a doação com 6 horas
      const response = await request(app)
        .patch(`/api/donations/${doacaoAluno.id}/validate`)
        .set('Authorization', `Bearer ${coperToken}`)
        .send({
          status: DonationStatus.APPROVED,
          hoursEarned: HORAS_CONCEDIDAS,
          observation: 'Homologação oficial de horas de extensão',
        });

      expect(response.status).toBe(200);
      const donationAlunoData = response.body.data.donation || response.body.data;
      expect(donationAlunoData.hoursEarned).toBe(HORAS_CONCEDIDAS);

      // Verifica incremento do saldo de horas do aluno
      const userDepois = await prisma.user.findUnique({ where: { id: alunoAtivo.id } });
      expect(userDepois?.totalHoursEarned).toBe(saldoAntes + HORAS_CONCEDIDAS);

      // Busca o certificado oficial gerado com o authHash
      const cert = await prisma.certificate.findFirst({
        where: { donationId: doacaoAluno.id },
      });
      expect(cert).toBeDefined();
      expect(cert?.authHash).toBeDefined();

      // Consulta a rota pública de validação desautenticada: GET /api/public/validar/:code
      const validacaoPublica = await request(app).get(`/api/public/validar/${cert!.authHash}`);

      expect(validacaoPublica.status).toBe(200);
      expect(validacaoPublica.body.status).toBe('success');
      expect(validacaoPublica.body.data.isValid).toBe(true);
      expect(validacaoPublica.body.data.hoursEarned).toBe(HORAS_CONCEDIDAS);
      expect(validacaoPublica.body.data.holderName).toContain(alunoAtivo.name);

      // Limpeza dos dados de teste criados
      await prisma.certificate.delete({ where: { id: cert!.id } });
      await prisma.donationItem.deleteMany({ where: { donationId: doacaoAluno.id } });
      await prisma.donation.delete({ where: { id: doacaoAluno.id } });
      await prisma.user.update({
        where: { id: alunoAtivo.id },
        data: { totalHoursEarned: saldoAntes },
      });
    });

    it('deve normalizar espaços e maiúsculas/minúsculas na validação pública de doações e cursos e retornar 404 para códigos inválidos', async () => {
      // 1. Comprovante de doação de aluno com espaços e maiúsculas
      const resAluno = await request(app).get(
        '/api/public/validar?code=%20%20FMP-D001-LUCAS-AGASALHO-2026%20%20'
      );
      expect(resAluno.status).toBe(200);
      expect(resAluno.body.data.isValid).toBe(true);

      // 2. Comprovante de doação solidária civil
      const resCivil = await request(app).get('/api/public/validar/TOK-CIVIL-001');
      expect(resCivil.status).toBe(200);
      expect(resCivil.body.data.isValid).toBe(true);
      expect(resCivil.body.data.hoursCompleted).toBe(0);

      // 3. Certificado de curso extracurricular em maiúsculas
      const resCurso = await request(app).get('/api/public/validar/TOK-LUCAS-LIBRAS');
      expect(resCurso.status).toBe(200);
      expect(resCurso.body.data.isValid).toBe(true);
      expect(resCurso.body.data.documentType).toBe('COURSE_CERTIFICATE');

      // 4. Código inexistente -> 404
      const resNaoEncontrado = await request(app).get('/api/public/validar/token-inexistente-9999');
      expect(resNaoEncontrado.status).toBe(404);
      expect(resNaoEncontrado.body.status).toBe('error');

      // 5. Código malformado ou vazio -> 404 amigável sem erro 500
      const resMalformado = await request(app).get('/api/public/validar/%3Cscript%3Ealert(1)%3C%2Fscript%3E');
      expect(resMalformado.status).toBe(404);

      const resVazio = await request(app).get('/api/public/validar?code=%20%20%20');
      expect(resVazio.status).toBe(404);
    });

    it('deve calcular horas pela regra da campanha (40 kg × 1 h/kg com limite 30 h = 30 h) ignorando histórico do aluno e gravando igual no comprovante', async () => {
      const saldoAnterior = alunoAtivo.totalHoursEarned ?? 0;
      const limiteSemestralAnterior = alunoAtivo.semesterHoursLimit ?? 40;

      // Mesmo com histórico alto (35h de 40h semestrais), o histórico não entra no cálculo desta doação
      await prisma.user.update({
        where: { id: alunoAtivo.id },
        data: { semesterHoursLimit: 40, totalHoursEarned: 35 },
      });

      const campRegraRes = await request(app)
        .post('/api/campaigns')
        .set('Authorization', `Bearer ${coperToken}`)
        .send({
          title: `Campanha Regra COPER ${Date.now()}`,
          description: 'Teste de regra unidade + equivalência + limite por doação.',
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          donationUnit: 'kg',
          hoursPerUnit: 1,
          hoursLimit: 30,
        });

      expect(campRegraRes.status).toBe(201);
      const campRegra = campRegraRes.body.data.campaign;
      expect(campRegra.donationUnit).toBe('kg');
      expect(campRegra.hoursPerUnit).toBe(1);
      expect(campRegra.hoursLimit).toBe(30);

      const createRes = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: campRegra.id,
          items: [{ description: 'Arroz e Feijão', category: 'ALIMENTOS', quantity: 40 }],
        });

      expect(createRes.status).toBe(201);
      const donationCreated = createRes.body.data.donation;
      expect(donationCreated.items[0].unit).toBe('kg');

      // Aprovação sem hoursEarned no body: backend calcula pela regra (40 × 1 = 40 -> teto 30h)
      const valRes = await request(app)
        .patch(`/api/donations/${donationCreated.id}/validate`)
        .set('Authorization', `Bearer ${coperToken}`)
        .send({ status: DonationStatus.APPROVED });

      expect(valRes.status).toBe(200);
      expect(valRes.body.data.donation.hoursEarned).toBe(30);
      expect(valRes.body.data.certificate.hours).toBe(30);

      const valPublic = await request(app).get(`/api/public/validar/${valRes.body.data.certificate.authHash}`);
      expect(valPublic.status).toBe(200);
      expect(valPublic.body.data.hoursEarned).toBe(30);

      const userAfter = await prisma.user.findUnique({ where: { id: alunoAtivo.id } });
      expect(userAfter?.totalHoursEarned).toBe(35 + 30);

      // Limpeza
      await prisma.certificate.delete({ where: { id: valRes.body.data.certificate.id } });
      await prisma.donationItem.deleteMany({ where: { donationId: donationCreated.id } });
      await prisma.donation.delete({ where: { id: donationCreated.id } });
      await prisma.campaign.delete({ where: { id: campRegra.id } });
      await prisma.user.update({
        where: { id: alunoAtivo.id },
        data: { totalHoursEarned: saldoAnterior, semesterHoursLimit: limiteSemestralAnterior },
      });
    });

    it('deve aceitar 0,5 kg em campanha de 1 h/kg gerando 0,5 h na doação e no comprovante, e continuar bloqueando zero e negativos', async () => {
      const saldoAnterior = alunoAtivo.totalHoursEarned ?? 0;

      const campPesoRes = await request(app)
        .post('/api/campaigns')
        .set('Authorization', `Bearer ${coperToken}`)
        .send({
          title: `Campanha Peso Fracionado ${Date.now()}`,
          description: 'Teste com doação por peso menor que 1 kg (0,5 kg).',
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          donationUnit: 'kg',
          hoursPerUnit: 1,
          hoursLimit: 30,
        });

      expect(campPesoRes.status).toBe(201);
      const campPeso = campPesoRes.body.data.campaign;

      // Bloqueia zero e negativos em /api/donations e /api/doacoes
      const zeroRes = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: campPeso.id,
          items: [{ description: 'Feijão Preto', category: 'ALIMENTOS', quantity: 0 }],
        });
      expect(zeroRes.status).toBe(400);

      const negRes = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: campPeso.id,
          items: [{ description: 'Feijão Preto', category: 'ALIMENTOS', quantity: -0.5 }],
        });
      expect(negRes.status).toBe(400);

      const legacyZeroRes = await request(app)
        .post('/api/doacoes')
        .set('Authorization', `Bearer ${coperToken}`)
        .field('campanhaId', campPeso.id)
        .field('tipoItem', 'Arroz')
        .field('categoria', 'ALIMENTOS')
        .field('quantidade', '0');
      expect(legacyZeroRes.status).toBe(400);

      // Aceita 0,5 kg
      const createHalfRes = await request(app)
        .post('/api/donations')
        .set('Authorization', `Bearer ${alunoToken}`)
        .send({
          campaignId: campPeso.id,
          items: [{ description: 'Café em Pó', category: 'ALIMENTOS', quantity: 0.5 }],
        });

      expect(createHalfRes.status).toBe(201);
      const donationHalf = createHalfRes.body.data.donation;
      expect(donationHalf.items[0].quantity).toBe(0.5);
      expect(donationHalf.items[0].unit).toBe('kg');

      // COPER aprova sem enviar hoursEarned -> 0,5 kg × 1 h/kg = 0,5 h
      const valHalfRes = await request(app)
        .patch(`/api/donations/${donationHalf.id}/validate`)
        .set('Authorization', `Bearer ${coperToken}`)
        .send({ status: DonationStatus.APPROVED });

      expect(valHalfRes.status).toBe(200);
      expect(valHalfRes.body.data.donation.hoursEarned).toBe(0.5);
      expect(valHalfRes.body.data.certificate.hours).toBe(0.5);

      // Validação pública e PDF oficial refletem 0,5 h sem erro
      const pubRes = await request(app).get(`/api/public/validar/${valHalfRes.body.data.certificate.authHash}`);
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.hoursEarned).toBe(0.5);

      const pdfRes = await request(app)
        .get(`/api/donations/${donationHalf.id}/pdf`)
        .set('Authorization', `Bearer ${alunoToken}`);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');

      // Limpeza
      await prisma.certificate.delete({ where: { id: valHalfRes.body.data.certificate.id } });
      await prisma.donationItem.deleteMany({ where: { donationId: donationHalf.id } });
      await prisma.donation.delete({ where: { id: donationHalf.id } });
      await prisma.campaign.delete({ where: { id: campPeso.id } });
      await prisma.user.update({
        where: { id: alunoAtivo.id },
        data: { totalHoursEarned: saldoAnterior },
      });
    });
  });
});
