-- CreateEnum
CREATE TYPE "LogEntidade" AS ENUM ('campeonato', 'user', 'corrida', 'resultadoCorrida');

-- CreateEnum
CREATE TYPE "logAcao" AS ENUM ('create', 'delete', 'update', 'login');

-- CreateTable
CREATE TABLE "Log" (
    "id" SERIAL NOT NULL,
    "descricao" TEXT NOT NULL,
    "acao" "logAcao" NOT NULL,
    "entidade" "LogEntidade" NOT NULL,
    "userId" INTEGER,
    "dataOld" JSONB,
    "newData" JSONB,
    "data" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Log_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Log" ADD CONSTRAINT "Log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
