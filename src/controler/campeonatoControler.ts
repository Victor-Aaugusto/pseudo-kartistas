import { Handler } from "express";
import { prisma } from "../database";
import { createCampeonatoSchema, updateCampeonatoSchema } from "../schemas/cmapeonatoSchema";
import { HttpError } from "../error/httpError";
import { ordenaRanking } from "../service/pontuacao";
import { recuperaSession } from "../service/recuperaSessao";
import { criaLog } from "../service/serviceLog";

export class ControlerCampeonato {
    home: Handler = async (_req, res, next) => {
        try {
            const campeonatos = await prisma.campeonato.findMany({
                include: {
                CorridaList: {
                    select:{
                        id:true,
                        name: true,
                        campeonatoId: true
                    }
                }, 
                _count: { select: { CorridaList: true } } },
                orderBy: { id: "desc" }
            })

            res.render("home", { campeonatos })
        } catch (error) {
            next(error)
        }
    }

    campeonatosPage: Handler = async (_req, res, next) => {
        try {
            const campeonatos = await prisma.campeonato.findMany({
                include: { _count: { select: { CorridaList: true } } },
                orderBy: { id: "desc" }
            })

            res.render("campeonatos", { campeonatos })
        } catch (error) {
            next(error)
        }
    }

    index: Handler = async (req, res, next) =>{
        try {
        const campeonatos = await prisma.campeonato.findMany({
            select:{
                id: true,
                name: true
            }
        })
        res.status(200).json({
            data: campeonatos
        })
        } catch (error) {
            next(error)
        }
    }

    createJson: Handler = async (req, res, next) =>{
        try {
        const userId = req.authenticatedUser?.id
        
        if(!userId) throw new HttpError(401, 'Usuário nãoa autenticado')

        const data = createCampeonatoSchema.parse(req.body) 

        const queryCreateJson = await prisma.$transaction(async (tx) =>{
            const newCampeonato = await tx.campeonato.create({
            data: {...data, userCamp:{connect: {id: userId}}}
        })

        await criaLog(tx,
            {
            descricao: "Campeonato criado",
            userId: req.authenticatedUser?.id,
            acao: "create",
            entidade: "campeonato",
            newData: {
                id: newCampeonato.id,
                name: newCampeonato.name
            }
        }
        )
        return newCampeonato
    })


        if(!queryCreateJson) throw new HttpError(400, 'Erro ao criar usuário')

        res.status(201).json({data: queryCreateJson})
        } catch (error) {
            next(error)
        }
    }

    create: Handler = async (req, res, next) =>{
        try {

        const userId = req.authenticatedUser?.id
        
        if(!userId) throw new HttpError(401, 'Usuário nãoa autenticado')

        const data = createCampeonatoSchema.parse(req.body) 

        const queryCreateJson = await prisma.$transaction(async (tx) =>{
            const newCampeonato = await tx.campeonato.create({
            data: {...data, userCamp:{connect: {id: userId}}}
        })

        await criaLog(tx,
            {
            descricao: "Campeonato criado",
            userId: req.authenticatedUser?.id,
            acao: "create",
            entidade: "campeonato",
            newData: {
                id: newCampeonato.id,
                name: newCampeonato.name
            }
        }
        )
        return newCampeonato
    })

        if(!queryCreateJson) throw new HttpError(400, 'Erro ao criar usuário')

        res.status(201).redirect("/campeonatos")
        } catch (error) {
            next(error)
        }
    }
    
    updateJson: Handler = async (req, res, next) =>{
        try {
            const data = updateCampeonatoSchema.parse(req.body) 
            
            const queryUpdate = await prisma.$transaction(async (tx) =>{
                const campeonatoExistis = await tx.campeonato.findUnique({
                    where: {
                id: Number(req.params.id)
            }
        })
        
        if(!campeonatoExistis) throw new HttpError(404, 'Campeonato não existe')
            
            
            const updatedCampeonato = await tx.campeonato.update({
                data: data,
            where: {
                id: Number(req.params.id)
            }
        })
        
        await criaLog(tx,{
            descricao: "Atualiza Campeonato",
            userId: req.authenticatedUser?.id,
            acao: "update",
            entidade: "campeonato",
            dataOld: {
                id: campeonatoExistis.id,
                name: campeonatoExistis.name
            },
            newData:{
                id: updatedCampeonato.id,
                name: updatedCampeonato.name
            }
          })

          return updatedCampeonato
        })

          res.status(200).json({data:queryUpdate})
        } catch (error) {
            next(error)
        }
    }
    
    update: Handler = async (req, res, next) =>{
        try {

            const data = updateCampeonatoSchema.parse(req.body) 
            
            const queryUpdate = await prisma.$transaction(async (tx) =>{
                const campeonatoExistis = await tx.campeonato.findUnique({
                    where: {
                        id: Number(req.params.id)
                    }
          })
          
          if(!campeonatoExistis) throw new HttpError(404, 'Campeonato não existe')
            
            
            const updatedCampeonato = await tx.campeonato.update({
            data: data,
            where: {
                id: Number(req.params.id)
            }
        })
        
        await criaLog(tx,{
            descricao: "Atualiza Campeonato",
            userId: req.authenticatedUser?.id,
            acao: "update",
            entidade: "campeonato",
            dataOld: {
                id: campeonatoExistis.id,
                name: campeonatoExistis.name
            },
            newData:{
                id: updatedCampeonato.id,
                name: updatedCampeonato.name
            }
        })
        
        return updatedCampeonato
    })

    res.status(200).render('campeonatos', {data: queryUpdate
          })
        } catch (error) {
            next(error)
        }
    }
    
    
    deleteJson: Handler = async (req, res, next) =>{
        try {
            const deleteQuery = await prisma.$transaction(async (tx) =>{
            const campeonatoExistis = await tx.campeonato.findUnique({
                where: {
                    id: Number(req.params.id)
            }, select:{
                id: true,
                name: true
            }
            })
            
            if(!campeonatoExistis) throw new HttpError(404, 'Campeonato não existe')
                
                await tx.campeonato.deleteMany({
            where: {
                id: Number(req.params.id)
            }
        })
        
        const campeonatos = await tx.campeonato.findMany({
            select:{
                id: true,
                name: true,
                _count: {select: {CorridaList: true}}
            },
               orderBy: { id: "desc" }
            })
            
            
            await criaLog(tx,{
                descricao: "Campeonato deletado",
            userId: req.authenticatedUser?.id,
            acao: "delete",
            entidade: "campeonato",
            dataOld:{
                id: campeonatoExistis.id,
                name: campeonatoExistis.name
            }
        })
        
        return campeonatos
    })

    
    res.status(200).json({message: 'Campeonato excluido com sucesso!'})
        } catch (error) {
            next(error)
        }
    }

    delete: Handler = async (req, res, next) =>{
        try {
            
            const deleteQuery = await prisma.$transaction(async (tx) =>{
                  const campeonatoExistis = await tx.campeonato.findUnique({
            where: {
                id: Number(req.params.id)
            }, select:{
                id: true,
                name: true
            }
        })
        
        if(!campeonatoExistis) throw new HttpError(404, 'Campeonato não existe')

            await tx.campeonato.deleteMany({
                where: {
                    id: Number(req.params.id)
            }
        })
        
        const campeonatos = await tx.campeonato.findMany({
            select:{
                id: true,
                name: true,
                _count: {select: {CorridaList: true}}
            },
            orderBy: { id: "desc" }
        })

        
        await criaLog(tx,{
            descricao: "Campeonato deletado",
            userId: req.authenticatedUser?.id,
            acao: "delete",
            entidade: "campeonato",
            dataOld:{
                id: campeonatoExistis.id,
                name: campeonatoExistis.name
            }
        })
    
        return campeonatos
    })

    
    res.status(200).render("campeonatos", {data: deleteQuery})
} catch (error) {
    next(error)
}
}

    classificacao: Handler = async (_req, res, next) => {
        try {
            const campeonatos = await prisma.campeonato.findMany({
                orderBy: { id: "desc" }
            })

            res.render("classificacao", {
                campeonatos,
                campeonatoSelecionado: null,
                ranking: []
            })
        } catch (error) {
            next(error)
        }
    }

    classificacaoPorCampeonato: Handler = async (req, res, next) => {
        try {
            const id = Number(req.params.id)
            if (!Number.isInteger(id) || id < 1) {
                throw new HttpError(400, "ID de campeonato inválido")
            }

            const [campeonatos, campeonato] = await Promise.all([
                prisma.campeonato.findMany({ orderBy: { id: "desc" } }),
                prisma.campeonato.findUnique({
                    where: { id },
                    include: {
                        CorridaList: {
                            include: {
                                resultadoCorridas: {
                                    include: {
                                        user: { select: { name: true} }
                                    }
                                }
                            }
                        }
                    }
                })
            ])

            if (!campeonato) throw new HttpError(404, "Campeonato não localizado")

            const ranking = ordenaRanking(campeonato)
            res.render("classificacao", { campeonatos, campeonatoSelecionado: campeonato, ranking })
        } catch (error) {
            next(error)
        }
    }

    showJson: Handler = async (req, res, next) =>{
        try {
            const campeonato = await prisma.campeonato.findUnique({
            where: {
                id: Number(req.params.id)
            },
            include: {
                CorridaList: true,
                userCamp: {
                    select: {
                        name: true
                    }
                }
            }
        })
        res.status(200).json({data: campeonato})
        } catch (error) {
            next(error)
        }
    }

    show: Handler = async (req, res, next) =>{
        try {
            const campeonato = await prisma.campeonato.findUnique({
            where: {
                id: Number(req.params.id)
            },
            include: {
                CorridaList: true,
                userCamp: {
                    select: {
                        name: true
                    }, 
                }, 
            }
        })

        const sessao = await recuperaSession(req.cookies?.token)

        if(!sessao) throw new HttpError(404, 'token não localizado')

        res.status(200).render("campeonato-detalhe", {data: campeonato})
        } catch (error) {
            next(error)
        }
    }

    showEditar: Handler = async (req, res, next) =>{
            try {
                const campeonato = await prisma.campeonato.findUnique({
                where: {
                    id: Number(req.params.id)
                },
                include: {
                    CorridaList: true,
                    userCamp: {
                        select: {
                            name: true
                        }, 
                    }, 
                }
            })

            const sessao = await recuperaSession(req.cookies?.token)
            
            if(!sessao) throw new HttpError(404, 'token não localizado')

            res.status(200).render("campeonato-editar", {data: campeonato})
            } catch (error) {
                next(error)
            }
        }
        
    ranking: Handler = async (req, res, next) =>{
            try {
                const campeonato = await prisma.campeonato.findUnique({
                    where: {
                        id: Number(req.params.id)
                    },
                    include: {
                        CorridaList: {
                            include:{
                                resultadoCorridas: {
                            include:{
                                user:{
                                    select: {
                                    name: true,
                                    id: false
                                }
                            }
                            }
                        }                    
                    }
                }
            }
        })
        
        if(!campeonato) throw new HttpError(404, 'Campeonato não localizado')
            
            const ranking = ordenaRanking(campeonato)
            
            const rankingShow = ranking.map(({userId, ...piloto}) => piloto) 
            res.status(200).json({data: rankingShow})
            
        } catch (error) {
            next(error)
            }
        }

}



