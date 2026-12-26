const { Readable } = require("stream")

const isAllowedHost = (hostname = "") =>
    hostname === "uploads.mangadex.org" || hostname.endsWith(".mangadex.network")

const sendJson = (res, status, body) => {
    res.statusCode = status
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.end(JSON.stringify(body))
}

const streamImage = async (rawUrl, res) => {
    let target

    try {
        target = new URL(String(rawUrl || ""))
    } catch {
        return sendJson(res, 400, { state: 400, message: "Invalid image url" })
    }

    if (target.protocol !== "https:" || !isAllowedHost(target.hostname)) {
        return sendJson(res, 403, { state: 403, message: "Image host is not allowed" })
    }

    try {
        const upstream = await fetch(target, {
            headers: { "User-Agent": "mangahook-local/1.0" },
            signal: AbortSignal.timeout(20000)
        })

        if (!upstream.ok || !upstream.body) {
            const status = upstream.status || 502
            return sendJson(res, status, { state: status, message: "Could not load image" })
        }

        res.statusCode = 200
        res.setHeader("Content-Type", upstream.headers.get("content-type") || "image/jpeg")
        res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, immutable")
        Readable.fromWeb(upstream.body).pipe(res)
    } catch (error) {
        sendJson(res, 502, { state: 502, message: "Could not load image", details: error.message })
    }
}

module.exports = { streamImage }
