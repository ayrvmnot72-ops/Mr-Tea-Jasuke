/*
  Warnings:

  - A unique constraint covering the columns `[shiftId,ingredientId]` on the table `ShiftStockCount` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `updatedAt` to the `DailyRecap` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "DailyRecap" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "status" "OrderStatus" NOT NULL DEFAULT 'COMPLETED';

-- CreateIndex
CREATE UNIQUE INDEX "ShiftStockCount_shiftId_ingredientId_key" ON "ShiftStockCount"("shiftId", "ingredientId");
