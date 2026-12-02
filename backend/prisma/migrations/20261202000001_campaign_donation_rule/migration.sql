-- AlterTable
ALTER TABLE "campaigns" ADD COLUMN "donation_unit" TEXT NOT NULL DEFAULT 'unidades';
ALTER TABLE "campaigns" ADD COLUMN "hours_per_unit" DOUBLE PRECISION NOT NULL DEFAULT 1;
