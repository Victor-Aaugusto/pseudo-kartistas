import { Handler } from "express";
import { prisma } from "../database";
import { createResultManySchema, createResultSchema, updatedResultManySchema, updatedResultSchema } from "../schemas/resultadoSchema";
import { HttpError } from "../error/httpError";
import { calculaPontos } from "../service/pontuacao";
import { campExiste, corridaDuplicate, corridaExist } from "../service/validade";
import { criaLog } from "../service/serviceLog";

export class ControlerResultado {
    index: Handler = async(req, res, next) => {
        try {
            const resultadoCorrida = await prisma.resultadoCorrida.findMany({
                select:{
                    corridaId: true,
                    pontos: true,
                    posicao: true
                }
            })
            res.status(200).json({data: resultadoCorrida})
        } catch (error) {
            next(error)
        }
    }

    create: Handler = async(req, res, next) => {
        try {
            const data = createResultSchema.parse(req.body)

            const dataCorrida = await prisma.corridas.findUnique({
               select:{
                    userId:{
                        select:{
                            name: true,
                            id: true
                        }
                    }, campeonato:{
                        select:{
                            id: true,
                            name: true
                        }
                    }, resultadoCorridas:{
                        select:{
                            posicao: true,
                            userId: true
                        }
                    }
                }, where:{
                    id: data.corridaId
                }
            })

            if(!dataCorrida) throw new HttpError(404, 'Corrida não localizada')

            const campeonatoId = dataCorrida.campeonato.id

            if(!campeonatoId) throw new HttpError(404, 'Nâo identificado ID do campeonato')

            const existisCamp = await prisma.campeonato.findUnique({
                where: {
                   id: campeonatoId
                }
            })

            if(!existisCamp) throw new HttpError(404, 'Campeonato não localizado!')

            const pilotoAssociado = dataCorrida

            if(!pilotoAssociado?.userId.some(user => user.id === data.userId)) throw new HttpError(400, 'Piloto não assosiado enviado')

            const posicaoOcupada = dataCorrida.resultadoCorridas.some(race => race.posicao === data.posicao)

            if(posicaoOcupada) throw new HttpError(409, 'Posição já ocupada')
            
            if(pilotoAssociado.resultadoCorridas.some(user => user.userId === data.userId)) throw new HttpError(409, 'Já possui resultado cadastrado')

            const points = calculaPontos(data.posicao)

              const queryUpdate = await prisma.$transaction(async (tx) =>{
                const newResult = await tx.resultadoCorrida.create({
                    data: {...data, pontos: points}
                })

                await criaLog(tx,{
                    descricao: 'Cria Resultado',
                    entidade: 'resultadoCorrida',
                    acao: 'create',
                    userId: Number(req.authenticatedUser?.id),
                    newData: newResult
                })

            return newResult
        })

            res.status(201).json({data: queryUpdate})
        } catch (error) {
            next(error)
        }
    }

    createManyJson: Handler = async (req, res, next) =>{
        const data = createResultManySchema.parse(req.body)

        if(!data) throw new HttpError(404, 'Resultados não encontrados')

        const existisCorrida = await prisma.corridas.findFirst({
            where: {
                id: Number(req.params.corridaId),
            },
            include:{
                userId:{
                    select:{
                        id: true
                    }
                }
            }
        })
        
        data.every(user => {
            if(user.corridaId !== Number(req.params.corridaId)){
                throw new HttpError(400, 'Dados inconsistentes!')
            } else {
                return true
            }
        })

        if(!existisCorrida) throw new HttpError(404, 'Corrida não encontrada')

        const existisCamp = await prisma.campeonato.findFirst({
            where: {
                id: Number(req.params.campeonatoId)
            }
        })

        const existisCampECorddia = existisCorrida?.campeonatoId === existisCamp?.id

        if(!existisCampECorddia) throw new HttpError(404, 'Campeonato não encontrado')
        
        const pilotosAssociados = data.some(user => !existisCorrida.userId.some(piloto => piloto.id === user.userId))

        if(pilotosAssociados) throw new HttpError(404, 'Piloto não associado enviado!')

        const idsList = data.map(id => {
            return id.userId
        })

        const posicaoList = data.map(posicao => {
            return posicao.posicao
        })

        const idRepeat = new Set(idsList).size !== idsList.length
        const posicaoRepeat = new Set(posicaoList).size !== posicaoList.length

        if(idRepeat) throw new HttpError(400, 'Ids repetidos enviados')
        if(posicaoRepeat) throw new HttpError(400, 'Posições repetidos enviados')

        const resultado = data.map(user =>( {
            ...user,
            pontos: calculaPontos(user.posicao)
            })
        )

        const queryCreateMany = await prisma.$transaction(async (tx) =>{
            const newResults = await tx.resultadoCorrida.createManyAndReturn({
            data: resultado
        })

            await criaLog(tx,{
                descricao: 'Cria Resultado',
                entidade: 'resultadoCorrida',
                acao: 'create',
                userId: Number(req.authenticatedUser?.id),
                newData: newResults
            })

            return newResults
        })


        res.status(201).json({data: queryCreateMany})
    }

    createManyShow: Handler = async (req, res, next) =>{
        const data = createResultManySchema.parse(req.body.resultados)

        if(data.length === 0) throw new HttpError(404, 'Resultados não encontrados')

        const existisCorrida = await prisma.corridas.findFirst({
            where: {
                id: Number(req.params.corridaId),
            }, include:{
                userId:{
                    select:{
                        id: true
                    }
                }
            }
        })

        if(!existisCorrida) throw new HttpError(404, 'Corrida não encontrada')
        
        const corridaInvertida = data.some(
            user => user.corridaId !== Number(req.params.corridaId)
        )

        if(corridaInvertida){
            throw new HttpError(400, 'Dados inconsistentes')
        }

        const existisCamp = await prisma.campeonato.findFirst({
            where: {
                id: Number(req.params.campeonatoId)
            }
        })

        const existisCampECorddia = existisCorrida?.campeonatoId === existisCamp?.id

        if(!existisCampECorddia) throw new HttpError(404, 'Campeonato não encontrado')

        const pilotosAssociados = data.some(user => !existisCorrida.userId.some(piloto => piloto.id === user.userId))

        if(pilotosAssociados) throw new HttpError(404, 'Piloto não associado enviado!')

         const idsList = data.map(id => {
            return id.userId
        })

        const posicaoList = data.map(posicao => {
            return posicao.posicao
        })

        const idRepeat = new Set(idsList).size !== idsList.length
        const posicaoRepeat = new Set(posicaoList).size !== posicaoList.length

        if(idRepeat) throw new HttpError(400, 'Ids repetidos enviados')
        if(posicaoRepeat) throw new HttpError(400, 'Posições repetidos enviados')

        const resultado = data.map(user =>( {
            ...user,
            pontos: calculaPontos(user.posicao)
            })
        )

        await prisma.$transaction(async (tx) =>{
             await tx.resultadoCorrida.createManyAndReturn({
            data: resultado
        })

          await criaLog(tx,{
            descricao: 'Cria Resultado',
            entidade: 'resultadoCorrida',
            acao: 'create',
            userId: Number(req.authenticatedUser?.id),
            newData: resultado
        })
        })


        return res.redirect(
    `/campeonato/${req.params.campeonatoId}/corrida/${req.params.corridaId}`
)
    }

    show: Handler = async(req, res, next) => {
        try {
            const resultado = await prisma.resultadoCorrida.findUnique({
                where:{
                    corridaId_userId: {
                        userId: Number(req.params.userId),
                        corridaId: Number(req.params.corridaId)
                    }
                }
            })

             if(!resultado) throw new HttpError(404, 'Não localizado')

            res.status(200).json({data: resultado})
        } catch (error) {
            next(error)
        }
    }

    update: Handler = async(req, res, next) => {
        try {
            const resultadoExists = await prisma.resultadoCorrida.findUnique({
                where: {
                corridaId_userId: {
                    corridaId: Number(req.params.corridaId),
                    userId: Number(req.params.userId)
                }
            }
        })


            if(!resultadoExists) throw new HttpError(404, 'Não localizado')

            const data = updatedResultSchema.parse(req.body)

            const points = data.posicao ?? resultadoExists.posicao

            const updatedPoints = calculaPontos(points)

            const queryUpdated = await prisma.$transaction(async (tx) =>{
                    const updatedResultado = await tx.resultadoCorrida.update({
                        data: {...data, pontos: updatedPoints},
                        where:{
                            corridaId_userId: {
                                userId: Number(req.params.userId),
                                corridaId: Number(req.params.corridaId)
                            }
                        }
                    })

                    await criaLog(tx,{
                        descricao: 'Atualiza Resultado',
                        entidade: 'resultadoCorrida',
                        acao: 'update',
                        dataOld: resultadoExists,
                        newData: updatedResultado
                })
                return updatedResultado
            })

            res.status(200).json({data: queryUpdated})
        } catch (error) {
            next(error)
        }
    }

    updateManyJson: Handler = async(req, res, next) =>{
        try{
        const data = updatedResultManySchema.parse(req.body)

        if(!data) throw new HttpError(404, 'Resultados não encontrados')

        const existisCorrida = await corridaExist(Number(req.params.corridaId))
        
        if(!existisCorrida) throw new HttpError(404, 'Corrida não encontrada')

        const resultadoCorrida = await prisma.resultadoCorrida.findMany({
            where:{
                corridaId: Number(req.params.corridaId),
            }
        })
        
        const corridaDuplicat = await corridaDuplicate(data, Number(req.params.corridaId))

        if(!corridaDuplicat) throw new HttpError(404, 'Parametros incorretos')

        const existisCamp = await campExiste(Number(req.params.campeonatoId))

        const existisCampECorddia = existisCamp?.camp.id === existisCorrida.existisCorrida.campeonatoId

        if(!existisCampECorddia) throw new HttpError(404, 'Campeonato não encontrado')

        const dadosSeparadosId = data.flatMap(dados => dados.userId)
        const dadosSeparadosPosicao = data.flatMap(dados => dados.posicao)
        const idRepeat = new Set(dadosSeparadosId).size !== dadosSeparadosId.length
        const posicaoRepeat = new Set(dadosSeparadosPosicao).size !== dadosSeparadosPosicao.length

        if(idRepeat || posicaoRepeat) throw new HttpError(400, 'requisição contém pilotos/posições duplicados')


        const resultado = data.map(result =>( {
            ...result,
            pontos: calculaPontos(result.posicao)
        
        }))


        const newResult = await prisma.$transaction(async (tx) =>{
            for (const user of resultado){
              
              await  tx.resultadoCorrida.update({
                    where:{
                        corridaId_userId:{
                            userId: user.userId,
                            corridaId: user.corridaId
                        }
                    },
                    data: {
                        posicao: user.posicao + 10,
                        pontos: 0
                    }
                })
                
            }

            let resultadoFinal = []

             for (const user of resultado){
              
             const result = await  tx.resultadoCorrida.update({
                    where:{
                        corridaId_userId:{
                            userId: user.userId,
                            corridaId: user.corridaId
                        }
                    },
                    data: {
                        posicao: user.posicao,
                        pontos: user.pontos
                    }
                })
                resultadoFinal.push(result)
                
            }

            await criaLog(tx,{
                descricao: 'Atualiza Resultado',
                entidade: 'resultadoCorrida',
                acao: 'update',
                dataOld: resultadoCorrida,
                newData: resultadoFinal
        })


            return resultadoFinal
        }

    )

        res.status(201).json({data: newResult})
    } catch(error){
        next(error)
    }
    }

    updateMany: Handler = async(req, res, next) =>{
        try{
        const data = updatedResultManySchema.parse(req.body)

        if(!data) throw new HttpError(404, 'Resultados não encontrados')

        const existisCorrida = await corridaExist(Number(req.params.corridaId))
        
        if(!existisCorrida) throw new HttpError(404, 'Corrida não encontrada')

        const resultadoCorrida = await prisma.resultadoCorrida.findMany({
            where:{
                corridaId: Number(req.params.corridaId),
            }
        })

        const corridaDuplicat = await corridaDuplicate(data, Number(req.params.corridaId))

        if(!corridaDuplicat) throw new HttpError(404, 'Parametros incorretos')

        const existisCamp = await campExiste(Number(req.params.campeonatoId))

        const existisCampECorddia = existisCamp?.camp.id === existisCorrida.existisCorrida.campeonatoId

        if(!existisCampECorddia) throw new HttpError(404, 'Campeonato não encontrado')

        const dadosSeparadosId = data.flatMap(dados => dados.userId)
        const dadosSeparadosPosicao = data.flatMap(dados => dados.posicao)
        const idRepeat = new Set(dadosSeparadosId).size !== dadosSeparadosId.length
        const posicaoRepeat = new Set(dadosSeparadosPosicao).size !== dadosSeparadosPosicao.length

        if(idRepeat || posicaoRepeat) throw new HttpError(400, 'requisição contém pilotos/posições duplicados')


        const resultado = data.map(result =>( {
            ...result,
            pontos: calculaPontos(result.posicao)
        
        }))


        const newResult = await prisma.$transaction(async (tx) =>{
            for (const user of resultado){
              
              await tx.resultadoCorrida.update({
                    where:{
                        corridaId_userId:{
                            userId: user.userId,
                            corridaId: user.corridaId
                        }
                    },
                    data: {
                        posicao: user.posicao + 10,
                        pontos: 0
                    }
                })
                
            }

            let resultadoFinal = []

             for (const user of resultado){
              
             const result = await  tx.resultadoCorrida.update({
                    where:{
                        corridaId_userId:{
                            userId: user.userId,
                            corridaId: user.corridaId
                        }
                    },
                    data: {
                        posicao: user.posicao,
                        pontos: user.pontos
                    }
                })
                resultadoFinal.push(result)
                
            }

            await criaLog(tx,{
                descricao: 'Atualiza Resultado',
                entidade: 'resultadoCorrida',
                acao: 'update',
                dataOld: resultadoCorrida,
                newData: resultadoFinal
        })


            return resultadoFinal
        }

    )
        res.status(201).render("corridas", {data: newResult})
    } catch(error){
        next(error)
    }
    }

    delete: Handler = async(req, res, next) => {

        try {
            const corridaId = Number(req.params.corridaId)

            const resultadoExists = await prisma.resultadoCorrida.findUnique({
                where: {
                    corridaId_userId:{
                    corridaId: corridaId,
                    userId: Number(req.params.userId)
                    }
                }
            })


            if(!resultadoExists) throw new HttpError(404, 'Não localizado')

            await prisma.$transaction (async (tx) => {
            await  tx.resultadoCorrida.delete({
                where: { corridaId_userId:{
                    userId: Number(req.params.userId),
                    corridaId: Number(req.params.corridaId)
                } }
             })

            await criaLog(tx,{
                descricao: 'Deleta resultado',
                entidade: 'resultadoCorrida',
                acao: 'delete',
                userId: req.authenticatedUser?.id,
                dataOld:{
                    corridaId: corridaId,
                    resultadoCorrida: resultadoExists
                    }
                }
            )
            }
        )

            res.status(200).json({message: "Resultado deletado com sucesso"})
        } catch (error) {
            next(error)
        }
    }

    deleteMany: Handler = async(req, res, next) => {

        try {
            const corridaId = Number(req.params.corridaId)

            const resultadoExists = await prisma.resultadoCorrida.findMany({
                where: {
                    corridaId:corridaId
                    }
                }
            )

            if(resultadoExists.length === 0) throw new HttpError(404, 'Não localizado')

           await prisma.$transaction (async (tx) => {
            await tx.resultadoCorrida.deleteMany({
                where: {
                 corridaId: corridaId
                 }
                }
            )

                const resultado = resultadoExists.map(resultado => ({
                userId: resultado.userId,
                posicao: resultado.posicao,
                pontos: resultado.pontos,
                corrida: resultado.corridaId
            }))

            await criaLog(tx,{
                descricao: 'Deleta resultado',
                entidade: 'resultadoCorrida',
                acao: 'delete',
                userId: req.authenticatedUser?.id,
                dataOld:{
                    corridaId: corridaId,
                    resultadoCorrida: resultado
                    }
                }
            )
            })

            res.status(200).json({message: "Resultado deletado com sucesso"})
        } catch (error) {
            next(error)
        }
    }
}

