const { getMangaDetail, getChapter } = require("../services/mangadex")

const manga = require("express").Router()

manga.get("/:id", async (req, res) => {
    try {
        const response = await getMangaDetail(req.params.id)
        res.json(response)
    } catch (error) {
        res.status(500).json({
            state: 500,
            message: "Could not load manga details",
            details: error.message
        })
    }
})

manga.get("/:id/:ch", async (req, res) => {
    try {
        const response = await getChapter(req.params.id, req.params.ch)
        res.json(response)
    } catch (error) {
        const status = error.status || 500

        res.status(status).json({
            state: status,
            message: status === 422 ? error.message : "Could not load chapter",
            externalUrl: error.externalUrl,
            details: error.message
        })
    }
})

module.exports = manga
