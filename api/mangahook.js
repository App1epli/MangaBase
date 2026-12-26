const {
    getMangaList,
    getMangaDetail,
    searchManga,
    getChapter
} = require("../mangahook-api/server/services/mangadex")
const { streamImage } = require("../mangahook-api/server/services/imageProxy")

const sendJson = (res, status, body, cacheSeconds = 0) => {
    res.statusCode = status
    res.setHeader("Content-Type", "application/json; charset=utf-8")

    if (status === 200 && cacheSeconds > 0) {
        res.setHeader(
            "Cache-Control",
            `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}`
        )
    }

    res.end(JSON.stringify(body))
}

const fail = (res, error, message) => {
    const status = error.status || 500

    sendJson(res, status, {
        state: status,
        message: status === 422 ? error.message : message,
        externalUrl: error.externalUrl,
        details: error.message
    })
}

module.exports = async (req, res) => {
    if (req.method !== "GET") {
        return sendJson(res, 405, { state: 405, message: "Method not allowed" })
    }

    const url = new URL(req.url, "http://localhost")
    const query = Object.fromEntries(url.searchParams)
    const [resource, first, second] = String(query.path || "")
        .split("/")
        .filter(Boolean)
        .map(decodeURIComponent)

    try {
        if (resource === "image") {
            return await streamImage(query.url, res)
        }

        if (resource === "mangaList") {
            const response = await getMangaList({
                page: query.page,
                type: query.type,
                state: query.state,
                category: query.category
            })
            return sendJson(res, 200, response, 300)
        }

        if (resource === "search" && first) {
            return sendJson(res, 200, await searchManga({ title: first, page: query.page }), 300)
        }

        if (resource === "manga" && first && second) {
            return sendJson(res, 200, await getChapter(first, second), 300)
        }

        if (resource === "manga" && first) {
            return sendJson(res, 200, await getMangaDetail(first), 300)
        }

        sendJson(res, 404, { state: 404, message: "Unknown MangaHook route" })
    } catch (error) {
        fail(res, error, `Could not load ${resource || "resource"}`)
    }
}
