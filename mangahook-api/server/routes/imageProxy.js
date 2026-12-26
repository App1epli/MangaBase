const { streamImage } = require("../services/imageProxy")

const imageProxy = require("express").Router()

imageProxy.get("/", (req, res) => streamImage(req.query.url, res))

module.exports = imageProxy
