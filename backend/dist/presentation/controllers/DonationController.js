"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DonationController = void 0;
const CreateDonationUseCase_js_1 = require("../../application/use-cases/donations/CreateDonationUseCase.js");
const ValidateDonationUseCase_js_1 = require("../../application/use-cases/donations/ValidateDonationUseCase.js");
const DownloadCertificatePDFUseCase_js_1 = require("../../application/use-cases/certificates/DownloadCertificatePDFUseCase.js");
const prisma_js_1 = require("../../infrastructure/database/prisma.js");
const AppError_js_1 = require("../../domain/errors/AppError.js");
const zod_1 = require("zod");
const node_path_1 = require("node:path");
const index_js_1 = require("../../domain/enums/index.js");
class DonationController {
    createDonationUseCase = new CreateDonationUseCase_js_1.CreateDonationUseCase();
    validateDonationUseCase = new ValidateDonationUseCase_js_1.ValidateDonationUseCase();
    downloadPdfUseCase = new DownloadCertificatePDFUseCase_js_1.DownloadCertificatePDFUseCase();
    create = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const donation = await this.createDonationUseCase.execute(req.user.userId, req.body);
            res.status(201).json({
                status: 'success',
                message: 'Solicitação de doação registrada com sucesso! Aguardando validação pela equipe COPER.',
                data: { donation },
            });
        }
        catch (error) {
            next(error);
        }
    };
    validate = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const id = req.params.id;
            const result = await this.validateDonationUseCase.execute(id, req.user.userId, req.body);
            res.status(200).json({
                status: 'success',
                message: `Doação ${req.body.status === 'APPROVED' ? 'aprovada' : 'rejeitada'} com sucesso.`,
                data: result,
            });
        }
        catch (error) {
            next(error);
        }
    };
    approve = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const id = req.params.id;
            const hoursEarned = zod_1.z.coerce.number().finite().nonnegative().optional().parse(req.body?.hoursEarned);
            const result = await this.validateDonationUseCase.execute(id, req.user.userId, {
                status: 'APPROVED',
                hoursEarned,
            });
            res.status(200).json({
                status: 'success',
                message: 'Doação aprovada com sucesso!',
                data: result,
            });
        }
        catch (error) {
            next(error);
        }
    };
    reject = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const id = req.params.id;
            const rejectionReason = req.body?.rejectionReason || 'Item ou documentação não aprovada.';
            const result = await this.validateDonationUseCase.execute(id, req.user.userId, {
                status: 'REJECTED',
                hoursEarned: 0,
                rejectionReason,
            });
            res.status(200).json({
                status: 'success',
                message: 'Doação reprovada.',
                data: result,
            });
        }
        catch (error) {
            next(error);
        }
    };
    list = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const page = Math.max(1, Math.trunc(Number(req.query.page)) || 1);
            const limit = Math.min(100, Math.max(1, Math.trunc(Number(req.query.limit)) || 10));
            const skip = (page - 1) * limit;
            if (!Number.isSafeInteger(skip) || skip > 2_147_483_647)
                throw AppError_js_1.AppError.badRequest('Página inválida.');
            const whereClause = req.user.role === index_js_1.UserRole.COPER && req.path !== '/my'
                ? {}
                : { userId: req.user.userId };
            const [donations, total, totalHoursAgg] = await Promise.all([
                prisma_js_1.prisma.donation.findMany({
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
                prisma_js_1.prisma.donation.count({ where: whereClause }),
                prisma_js_1.prisma.donation.aggregate({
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
        }
        catch (error) {
            next(error);
        }
    };
    listByStudent = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const studentId = req.params.studentId;
            if (req.user.role !== index_js_1.UserRole.COPER && req.user.userId !== studentId) {
                throw AppError_js_1.AppError.forbidden('Você só tem permissão para visualizar suas próprias doações.');
            }
            const donations = await prisma_js_1.prisma.donation.findMany({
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
        }
        catch (error) {
            next(error);
        }
    };
    getById = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const id = req.params.id;
            const donation = await prisma_js_1.prisma.donation.findUnique({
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
                throw AppError_js_1.AppError.notFound('Doação não encontrada.');
            }
            if (req.user.role !== index_js_1.UserRole.COPER && donation.userId !== req.user.userId) {
                throw AppError_js_1.AppError.forbidden('Você não tem permissão para visualizar esta doação.');
            }
            res.status(200).json({
                status: 'success',
                data: { donation },
            });
        }
        catch (error) {
            next(error);
        }
    };
    downloadEvidence = async (req, res, next) => {
        try {
            if (!req.user)
                throw AppError_js_1.AppError.unauthorized();
            const id = zod_1.z.string().uuid().parse(req.params.id);
            const donation = await prisma_js_1.prisma.donation.findUniqueOrThrow({ where: { id }, select: { userId: true, evidenceUrl: true } });
            if (req.user.role !== index_js_1.UserRole.COPER && req.user.userId !== donation.userId)
                throw AppError_js_1.AppError.forbidden();
            const ext = zod_1.z.enum(['jpg', 'png', 'webp']).parse(req.params.ext);
            if (donation.evidenceUrl !== `/api/donations/${id}/evidence.${ext}`)
                throw AppError_js_1.AppError.notFound('Sem foto anexada.');
            res.download((0, node_path_1.resolve)('uploads', 'evidencias', `${id}.${ext}`), `evidencia.${ext}`, (err) => { if (err)
                next(err); });
        }
        catch (err) {
            next(err);
        }
    };
    downloadPdf = async (req, res, next) => {
        try {
            const id = req.params.id;
            const result = await this.downloadPdfUseCase.execute(id, req.user?.userId, req.user?.role);
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
            res.send(result.pdfBuffer);
        }
        catch (error) {
            next(error);
        }
    };
}
exports.DonationController = DonationController;
