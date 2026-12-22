import { prisma } from "../database";
import {logAcao, LogEntidade, Prisma} from "../../generated/prisma/client"

export interface createLog{
    descricao: string,
    userId?: number,
    acao: logAcao,
    entidade: LogEntidade,
    dataOld?: Prisma.InputJsonValue,
    newData?: Prisma.InputJsonValue
}


export async function criaLog(parmQuery: typeof prisma | Prisma.TransactionClient ,CreateLogParams: createLog){

    const {descricao, userId, acao, entidade, dataOld, newData} = CreateLogParams
   
    const insertLog = await parmQuery.log.create({
       data: { 
        descricao,
        userId,
        acao: acao,
        entidade: entidade,
        dataOld: dataOld,
        newData: newData}
    })

    return insertLog
}