/*
  Warnings:

  - You are about to drop the column `isAssumed` on the `Ingredient` table. All the data in the column will be lost.
  - You are about to drop the column `isAssumed` on the `MenuItem` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[code]` on the table `Ingredient` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[code]` on the table `MenuItem` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `code` to the `Ingredient` table without a default value. This is not possible if the table is not empty.
  - Added the required column `criticalStock` to the `Ingredient` table without a default value. This is not possible if the table is not empty.
  - Added the required column `defaultOpeningStock` to the `Ingredient` table without a default value. This is not possible if the table is not empty.
  - Added the required column `code` to the `MenuItem` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `category` on the `MenuItem` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "PriceSource" AS ENUM ('ASLI', 'ASUMSI');

-- CreateEnum
CREATE TYPE "MenuCategory" AS ENUM ('MINUMAN_REGULER', 'MINUMAN_JUMBO', 'MINUMAN_VARIAN', 'MINUMAN_VARIAN_JUMBO', 'JASUKE', 'SNACK_MAKANAN', 'LAIN_LAIN');

-- CreateEnum
CREATE TYPE "RecipeSource" AS ENUM ('ASUMSI_RESEP', 'KONFIRMASI_PIC');

-- CreateEnum
CREATE TYPE "DataSource" AS ENUM ('ASLI', 'ASUMSI', 'SIMULASI');

-- AlterTable
ALTER TABLE "Ingredient" DROP COLUMN "isAssumed",
ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'Bahan Utama',
ADD COLUMN     "code" TEXT NOT NULL,
ADD COLUMN     "criticalStock" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "dataSource" "DataSource" NOT NULL DEFAULT 'ASUMSI',
ADD COLUMN     "defaultOpeningStock" DECIMAL(10,2) NOT NULL,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "MenuItem" DROP COLUMN "isAssumed",
ADD COLUMN     "code" TEXT NOT NULL,
ADD COLUMN     "priceSource" "PriceSource" NOT NULL DEFAULT 'ASUMSI',
ADD COLUMN     "recipeSource" "RecipeSource" NOT NULL DEFAULT 'ASUMSI_RESEP',
DROP COLUMN "category",
ADD COLUMN     "category" "MenuCategory" NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Ingredient_code_key" ON "Ingredient"("code");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_code_key" ON "MenuItem"("code");
