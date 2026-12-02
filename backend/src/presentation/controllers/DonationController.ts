import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { CreateDonationUseCase } from '../../application/use-cases/donations/CreateDonationUseCase.js';
import { ValidateDonationUseCase } from '../../application/use-cases/donations/ValidateDonationUseCase.js';
import { DownloadCertificatePDFUseCase } from '../../application/use-cases/certificates/DownloadCertificatePDFUseCase.js';
import { prisma } from '../../infrastructure/database/prisma.js';
import { AppError } from '../../domain/errors/AppError.js';
import { z } from 'zod';
import { resolve } from 'node:path';
import { UserRole } from '../../domain/enums/index.js';

export class DonationController {
  private createDonationUseCase = new CreateDonationUseCase();
  private validateDonationUseCase = new ValidateDonationUseCase();
  private downloadPdfUseCase = new DownloadCertificatePDFUseCase();

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const donation = await this.createDonationUseCase.execute(req.user.userId, req.body);
      res.status(201).json({
        status: 'success',
        message: 'Solicitação de doação registrada com sucesso! Aguardando validação pela equipe COPER.',
        data: { donation },
      });
    } catch (error) {
      next(error);
    }
  };

  validate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const id = req.params.id as string;
      const result = await this.validateDonationUseCase.execute(id, req.user.userId, req.body);
      res.status(200).json({
        status: 'success',
        message: `Doação ${req.body.status === 'APPROVED' ? 'aprovada' : 'rejeitada'} com sucesso.`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  approve = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const id = req.params.id as string;
      const hoursEarned = z.coerce.number().finite().nonnegative().optional().parse(req.body?.hoursEarned);
      const result = await this.validateDonationUseCase.execute(id, req.user.userId, {
        status: 'APPROVED' as any,
        hoursEarned,
      });
      res.status(200).json({
        status: 'success',
        message: 'Doação aprovada com sucesso!',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  reject = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const id = req.params.id as string;
      const rejectionReason = req.body?.rejectionReason || 'Item ou documentação não aprovada.';
      const result = await this.validateDonationUseCase.execute(id, req.user.userId, {
        status: 'REJECTED' as any,
        hoursEarned: 0,
        rejectionReason,
      });
      res.status(200).json({
        status: 'success',
        message: 'Doação reprovada.',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();

      const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
      const limit = Math.min(100, Math.max(1, Math.trunc(Number(req.query.limit)) || 10));
      const skip = (page - 1) * limit;
      if (!Number.isSafeInteger(skip) || skip > 2_147_483_647) throw AppError.badRequest('Página inválida.');

      // ALUNO: lista apenas suas próprias doações
      // EMPRESARIO: lista suas doações e tem visão corporativa
      // COPER: lista todas as doações do sistema
      const whereClause =
        req.user.role === UserRole.COPER && req.path !== '/my'
          ? {}
          : { userId: req.user.userId };

      const [donations, total, totalHoursAgg] = await Promise.all([
        prisma.donation.findMany({
          where: whereClause,
          skip,
          take: limit,
          include: {
            items: true,
            user: {
              select: { id: true, name: true, email: true, cpf: true, role: true, matricula: true, isActive: true, totalHoursEarned: true },
            },
            validatedBy: {
              select: { id: true, name: true, email: true },
            },
            receivedBy: {
              select: { id: true, name: true, email: true },
            },
            campaign: {
              select: {
                id: true,
                title: true,
                status: true,
                donationUnit: true,
                hoursPerUnit: true,
                hoursLimit: true,
                conversionRules: true,
              },
            },
            certificate: {
              select: { id: true, authHash: true, validationUrl: true, issuedAt: true },
            },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        prisma.donation.count({ where: whereClause }),
        prisma.donation.aggregate({
          where: { ...whereClause, status: 'APPROVED' },
          _sum: { hoursEarned: true },
        }),
      ]);

      const totalPages = Math.ceil(total / limit);

      res.status(200).json({
        status: 'success',
        data: {
          donations,
          totalHours: totalHoursAgg._sum?.hoursEarned || 0,
          pagination: {
            page,
            limit,
            total,
            totalPages,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listByStudent = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const studentId = req.params.studentId as string;

      if (req.user.role !== UserRole.COPER && req.user.userId !== studentId) {
        throw AppError.forbidden('Você só tem permissão para visualizar suas próprias doações.');
      }

      const donations = await prisma.donation.findMany({
        where: { userId: studentId },
        include: {
          items: true,
          campaign: { select: { id: true, title: true } },
          validatedBy: { select: { id: true, name: true, email: true } },
          certificate: { select: { id: true, authHash: true, validationUrl: true, issuedAt: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.status(200).json({
        status: 'success',
        data: donations,
      });
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const id = req.params.id as string;

      const donation = await prisma.donation.findUnique({
        where: { id },
        include: {
          items: true,
          user: {
            select: { id: true, name: true, email: true, cpf: true, role: true, matricula: true, isActive: true, totalHoursEarned: true },
          },
          validatedBy: {
            select: { id: true, name: true, email: true },
          },
          receivedBy: {
            select: { id: true, name: true, email: true },
          },
          campaign: {
            select: {
              id: true,
              title: true,
              status: true,
              donationUnit: true,
              hoursPerUnit: true,
              hoursLimit: true,
              conversionRules: true,
            },
          },
          certificate: {
            select: { id: true, authHash: true, validationUrl: true, issuedAt: true },
          },
        },
      });

      if (!donation) {
        throw AppError.notFound('Doação não encontrada.');
      }

      if (req.user.role !== UserRole.COPER && donation.userId !== req.user.userId) {
        throw AppError.forbidden('Você não tem permissão para visualizar esta doação.');
      }

      res.status(200).json({
        status: 'success',
        data: { donation },
      });
    } catch (error) {
      next(error);
    }
  };

  downloadEvidence = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw AppError.unauthorized();
      const id = z.string().uuid().parse(req.params.id);
      const donation = await prisma.donation.findUniqueOrThrow({ where: { id }, select: { userId: true, evidenceUrl: true } });
      if (req.user.role !== UserRole.COPER && req.user.userId !== donation.userId) throw AppError.forbidden();
      const ext = z.enum(['jpg', 'png', 'webp']).parse(req.params.ext);
      if (donation.evidenceUrl !== `/api/donations/${id}/evidence.${ext}`) throw AppError.notFound('Sem foto anexada.');
      res.download(resolve('uploads', 'evidencias', `${id}.${ext}`), `evidencia.${ext}`, (err) => { if (err) next(err); });
    } catch (err) { next(err); }
  };

  downloadPdf = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.downloadPdfUseCase.execute(
        id,
        req.user?.userId,
        req.user?.role
      );

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.send(result.pdfBuffer);
    } catch (error) {
      next(error);
    }
  };
}
