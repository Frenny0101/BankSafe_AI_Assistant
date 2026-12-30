// =====================================================================
// BankSafe AI — Server Entry Point
// =====================================================================

import { app } from './app.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'
import { env } from './config/env.js'
import { logger } from './utils/logger.js'

const start = async () => {
  try {
    await connectDatabase(env.MONGODB_URI)

    const server = app.listen(env.PORT, () => {
      logger.info('BankSafe AI backend started', {
        port: env.PORT,
        nodeEnv: env.NODE_ENV,
        corsOrigins: env.corsOrigins
      })
    })

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}, shutting down gracefully`)
      server.close(async () => {
        await disconnectDatabase()
        process.exit(0)
      })
    }

    process.on('SIGINT', () => shutdown('SIGINT'))
    process.on('SIGTERM', () => shutdown('SIGTERM'))
  } catch (err) {
    logger.error('Failed to start server', { errorMessage: err.message })
    process.exit(1)
  }
}

start()
