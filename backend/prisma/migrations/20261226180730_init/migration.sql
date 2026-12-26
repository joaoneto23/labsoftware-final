-- CreateEnum
CREATE TYPE "EstadoEquipamento" AS ENUM ('disponivel', 'reservado', 'emprestado', 'manutencao');

-- CreateTable
CREATE TABLE "Equipamento" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "state" "EstadoEquipamento" NOT NULL DEFAULT 'disponivel',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Equipamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Equipamento_nameKey_key" ON "Equipamento"("nameKey");
