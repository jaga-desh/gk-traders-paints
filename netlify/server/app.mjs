import express from 'express'
import { fileURLToPath, URL } from 'node:url'
import { createApp } from '../../backend/src/app.js'
import { handleError, notFound } from '../../backend/src/middleware/errors.js'

const distDirectory = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
const indexFile = fileURLToPath(new URL('../../frontend/dist/index.html', import.meta.url))

export function createNetlifyApp() {
  const app = createApp(undefined, undefined, undefined, undefined, { allowUnmatched: true })
  app.use('/api', notFound)
  app.use(express.static(distDirectory, { index: false }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    return res.sendFile(indexFile, error => {
      if (error) next(error)
    })
  })
  app.use(notFound, handleError)
  return app
}
