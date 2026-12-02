/*
  Warnings:

  - Added the required column `revenueByPayment` to the `DailyRecap` table without a default value. This is not possible if the table is not empty.
  - Added the required column `revenueByShift` to the `DailyRecap` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DailyRecap" ADD COLUMN     "dataSource" "DataSource" NOT NULL DEFAULT 'ASLI',
ADD COLUMN     "revenueByPayment" JSONB NOT NULL,
ADD COLUMN     "revenueByShift" JSONB NOT NULL,
ADD COLUMN     "shopeeFee" INTEGER;
