const { Readable, pipeline } = require("stream")

const isAllowedHost = (hostname = "") =>
    hostname === "uploads.mangadex.org" || hostname.endsWith(".mangadex.network")

const sendJson = (res, status, body) => {
    res.statusCode = status
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.end(JSON.stringify(body))
}

const fetchOnce = async (target) => {
    const controller = new AbortController()
    const headerTimeout = setTimeout(() => controller.abort(), 12000)

    try {
        return await fetch(target, {
            headers: { "User-Agent": "mangahook-local/1.0" },
            signal: controller.signal
        })
    } finally {
        clearTimeout(headerTimeout)
    }
}

const fetchImage = async (target) => {
    try {
        const response = await fetchOnce(target)

        if (response.status < 500) {
            return response
        }
    } catch {
        // retried below
    }

    return fetchOnce(target)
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
        const upstream = await fetchImage(target)

        if (!upstream.ok || !upstream.body) {
            const status = upstream.status || 502
            return sendJson(res, status, { state: status, message: "Could not load image" })
        }

        res.statusCode = 200
        res.setHeader("Content-Type", upstream.headers.get("content-type") || "image/jpeg")
        res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, immutable")
        const body = Readable.fromWeb(upstream.body)
        body.on("error", () => res.destroy())

        pipeline(body, res, (error) => {
            if (error && !res.headersSent) {
                sendJson(res, 502, { state: 502, message: "Could not load image" })
            } else if (error) {
                res.destroy()
            }
        })
    } catch (error) {
        if (!res.headersSent) {
            sendJson(res, 502, { state: 502, message: "Could not load image", details: error.message })
        }
    }
}

module.exports = { streamImage }
