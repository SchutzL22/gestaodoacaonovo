import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../../dtos/auth.dto.js';
import {
  validateDonationSchema,
  createDonationSchema,
  reportFilterSchema,
} from '../../dtos/donation.dto.js';
import { computeCampaignStatus } from '../../../domain/campaignStatus.js';
import { calculateDonationHours } from '../../../domain/donationHours.js';
import { Role, DonationStatus } from '../../../domain/enums/index.js';

describe('Sistema COPER 3.0 - Validação de Perfis e RBAC', () => {
  it('deve aceitar cadastro de ALUNO com e-mail institucional e matrícula válida', () => {
    const validAluno = {
      name: 'João da Silva',
      email: 'joao.silva@aluno.fmpsc.edu.br',
      cpf: '123.456.789-00',
      password: 'password123',
      role: Role.ALUNO,
      matricula: ' 20261010 ',
    };

    const parsed = registerSchema.safeParse(validAluno);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.matricula).toBe('20261010');
      expect(parsed.data.cpf).toBe('12345678900');
    }
  });

  it('deve rejeitar cadastro de ALUNO sem matrícula', () => {
    const invalidAluno = {
      name: 'João da Silva',
      email: 'joao.silva@aluno.fmpsc.edu.br',
      cpf: '123.456.789-00',
      password: 'password123',
      role: Role.ALUNO,
    };

    const parsed = registerSchema.safeParse(invalidAluno);
    expect(parsed.success).toBe(false);
  });

  it('deve rejeitar cadastro de ALUNO com e-mail não institucional (ex: gmail)', () => {
    const invalidAluno = {
      name: 'João da Silva',
      email: 'joao.silva@gmail.com',
      cpf: '123.456.789-00',
      password: 'password123',
      role: Role.ALUNO,
      matricula: '20261010',
    };

    const parsed = registerSchema.safeParse(invalidAluno);
    expect(parsed.success).toBe(false);
  });

  it('deve aceitar cadastro de PROFESSOR com e-mail @fmpsc.edu.br', () => {
    const validProf = {
      name: 'Prof. Carlos',
      email: 'carlos@fmpsc.edu.br',
      cpf: '123.456.789-11',
      password: 'password123',
      role: Role.PROFESSOR,
    };

    const parsed = registerSchema.safeParse(validProf);
    expect(parsed.success).toBe(true);
  });

  it('deve aceitar cadastro de CIVIL com e-mail pessoal e endereço residencial', () => {
    const validCivil = {
      name: 'Maria de Lourdes',
      email: 'maria.lourdes@gmail.com',
      cpf: '987.654.321-00',
      password: 'password123',
      role: Role.CIVIL,
      address: 'Rua das Flores, 123, Centro, Palhoça - SC',
      phone: '(48) 99999-8888',
    };

    const parsed = registerSchema.safeParse(validCivil);
    expect(parsed.success).toBe(true);
  });

  it('deve aceitar solicitação de recuperação de senha com e-mail válido', () => {
    const parsed = forgotPasswordSchema.safeParse({ email: 'usuario@coper.edu.br' });
    expect(parsed.success).toBe(true);
  });

  it('deve rejeitar redefinição de senha com senha curta', () => {
    const parsed = resetPasswordSchema.safeParse({
      token: 'some-token',
      password: '123', // menos de 6 caracteres
    });
    expect(parsed.success).toBe(false);
  });
});

describe('Sistema COPER 3.0 - Regras de Negócio de Doações e Relatórios', () => {
  it('deve exigir motivo da rejeição ao rejeitar uma doação', () => {
    const invalidRejection = {
      status: DonationStatus.REJECTED,
      hoursEarned: 0,
      rejectionReason: '',
    };

    const parsed = validateDonationSchema.safeParse(invalidRejection);
    expect(parsed.success).toBe(false);
  });

  it('deve aceitar aprovação de doação com horas informadas', () => {
    const validApproval = {
      status: DonationStatus.APPROVED,
      hoursEarned: 10,
      observation: 'Itens em excelente estado',
    };

    const parsed = validateDonationSchema.safeParse(validApproval);
    expect(parsed.success).toBe(true);
  });

  it('deve aceitar criação de doação com múltiplos itens e campanha associada', () => {
    const donation = {
      campaignId: 'c0a80123-0000-0000-0000-000000000101',
      items: [
        { description: 'Casacos de lã', category: 'ROUPAS', quantity: 3, unit: 'peças' },
        { description: 'Arroz 5kg', category: 'ALIMENTOS', quantity: 2, unit: 'pacotes' },
      ],
      observation: 'Entregue no balcão COPER',
    };

    const parsed = createDonationSchema.safeParse(donation);
    expect(parsed.success).toBe(true);
  });

  it('deve validar parâmetros de paginação e filtros do relatório consolidado', () => {
    const filter = {
      page: 1,
      limit: 50,
      status: 'APPROVED',
      startDate: '2026-01-01',
      endDate: '2026-06-01',
    };

    const parsed = reportFilterSchema.safeParse(filter);
    expect(parsed.success).toBe(true);
  });
});

describe('Sistema COPER 3.0 - Módulo Acadêmico de Cursos e Avaliações', () => {
  it('deve validar criação de turma com janela de inscrição e média mínima', async () => {
    const { createClassroomSchema } = await import('../../dtos/course.dto.js');
    const classroomData = {
      courseId: 'c0a80123-0000-0000-0000-000000000001',
      code: 'LIBRAS-2026.1-NOTURNO',
      maxCapacity: 25,
      startDate: '2026-03-01T19:00:00Z',
      endDate: '2026-06-30T22:00:00Z',
      enrollmentStartDate: '2026-02-01T08:00:00Z',
      enrollmentEndDate: '2026-02-28T23:59:59Z',
      cancellationDeadline: '2026-03-15T23:59:59Z',
      minGrade: 7.0,
    };

    const parsed = createClassroomSchema.safeParse(classroomData);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.minGrade).toBe(7.0);
      expect(parsed.data.maxCapacity).toBe(25);
    }
  });

  it('deve validar lançamento de avaliações A1, A2 e A3', async () => {
    const { launchClassroomGradesSchema } = await import('../../dtos/course.dto.js');
    const gradesData = {
      grades: [
        {
          enrollmentId: 'c0a80123-0000-0000-0000-000000000011',
          gradeA1: 8.5,
          gradeA2: 7.0,
          gradeA3: 9.0,
        },
        {
          enrollmentId: 'c0a80123-0000-0000-0000-000000000012',
          gradeA1: 6.0,
          gradeA2: 5.5,
          gradeA3: 6.5,
        },
      ],
    };

    const parsed = launchClassroomGradesSchema.safeParse(gradesData);
    expect(parsed.success).toBe(true);
  });

  it('deve rejeitar notas fora do intervalo 0 a 10', async () => {
    const { launchClassroomGradesSchema } = await import('../../dtos/course.dto.js');
    const invalidGrades = {
      grades: [
        {
          enrollmentId: 'c0a80123-0000-0000-0000-000000000011',
          gradeA1: 11.5, // Inválido > 10
        },
      ],
    };

    const parsed = launchClassroomGradesSchema.safeParse(invalidGrades);
    expect(parsed.success).toBe(false);
  });

  describe('Validação de Campanhas e Período (data_inicio e data_limite)', () => {
    it('aceita doações durante todo o último dia no horário de Palhoça', () => {
      const dia = new Date('2026-11-20');
      expect(computeCampaignStatus(dia, dia, 'FUTURE', new Date('2026-11-20T02:59:59Z'))).toBe('FUTURE');
      expect(computeCampaignStatus(dia, dia, 'FUTURE', new Date('2026-11-20T03:00:00Z'))).toBe('ACTIVE');
      expect(computeCampaignStatus(dia, dia, 'FUTURE', new Date('2026-11-21T02:59:59Z'))).toBe('ACTIVE');
      expect(computeCampaignStatus(dia, dia, 'FUTURE', new Date('2026-11-21T03:00:00Z'))).toBe('CLOSED');
    });

    it('respeita prazos com horário explícito', () => {
      const fim = new Date('2026-11-20T15:00:00Z');
      expect(computeCampaignStatus(null, fim, 'ACTIVE', fim)).toBe('ACTIVE');
      expect(computeCampaignStatus(null, fim, 'ACTIVE', new Date(fim.getTime() + 1))).toBe('CLOSED');
    });

    it('deve calcular status FUTURA se a data de início for posterior ao momento atual', () => {
      const futureStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // +7 dias
      const futureEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // +30 dias

      const status = computeCampaignStatus(futureStart, futureEnd);
      expect(status).toBe('FUTURE');
    });

    it('deve calcular status ATIVA se a data atual estiver dentro do intervalo', () => {
      const pastStart = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000); // -5 dias
      const futureEnd = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000); // +15 dias

      const status = computeCampaignStatus(pastStart, futureEnd);
      expect(status).toBe('ACTIVE');
    });

    it('deve calcular status ENCERRADA (CLOSED) se a data limite for anterior à data atual', () => {
      const pastStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const pastEnd = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

      const status = computeCampaignStatus(pastStart, pastEnd);
      expect(status).toBe('CLOSED');
    });

    it('deve manter status CLOSED se a campanha foi encerrada manualmente', () => {
      const pastStart = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const futureEnd = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);

      const status = computeCampaignStatus(pastStart, futureEnd, 'CLOSED');
      expect(status).toBe('CLOSED');
    });
  });

  describe('Cálculo de Horas na Homologação por Regra da Campanha', () => {
    it('deve calcular quantidade × equivalência e limitar pelo máximo por doação (ex: 40 kg × 1 h/kg -> 30 h)', () => {
      const res = calculateDonationHours({
        quantity: 40,
        role: Role.ALUNO,
        hasCampaign: true,
        hoursPerUnit: 1,
        hoursLimit: 30,
      });

      expect(res.rawHours).toBe(40);
      expect(res.limitHours).toBe(30);
      expect(res.hoursEarned).toBe(30);
    });

    it('deve conceder o valor exato quando abaixo do limite por doação (ex: 12 kg × 0.5 h/kg = 6 h)', () => {
      const res = calculateDonationHours({
        quantity: 12,
        role: Role.ALUNO,
        hasCampaign: true,
        hoursPerUnit: 0.5,
        hoursLimit: 30,
      });

      expect(res.rawHours).toBe(6);
      expect(res.hoursEarned).toBe(6);
    });

    it('deve conceder o valor exato para quantidades positivas menores que 1 kg (ex: 0,5 kg × 1 h/kg = 0,5 h)', () => {
      const res = calculateDonationHours({
        quantity: 0.5,
        role: Role.ALUNO,
        hasCampaign: true,
        hoursPerUnit: 1,
        hoursLimit: 30,
      });

      expect(res.rawHours).toBe(0.5);
      expect(res.hoursEarned).toBe(0.5);
    });

    it('deve bloquear quantidade zero ou negativa na criação de doação', () => {
      expect(
        createDonationSchema.safeParse({
          items: [{ description: 'Arroz', category: 'ALIMENTOS', quantity: 0 }],
        }).success
      ).toBe(false);

      expect(
        createDonationSchema.safeParse({
          items: [{ description: 'Arroz', category: 'ALIMENTOS', quantity: -0.5 }],
        }).success
      ).toBe(false);
    });

    it('deve conceder 0 h para perfis CIVIL e PROFESSOR mesmo com regra na campanha', () => {
      expect(
        calculateDonationHours({
          quantity: 40,
          role: Role.CIVIL,
          hasCampaign: true,
          hoursPerUnit: 1,
          hoursLimit: 30,
        }).hoursEarned
      ).toBe(0);

      expect(
        calculateDonationHours({
          quantity: 40,
          role: Role.PROFESSOR,
          hasCampaign: true,
          hoursPerUnit: 1,
          hoursLimit: 30,
        }).hoursEarned
      ).toBe(0);
    });
  });
});

