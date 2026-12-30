// =====================================================================
// MongoDB Connection Helper (Mongoose)
// ---------------------------------------------------------------------
// Supports both local MongoDB and MongoDB Atlas SRV connection strings.
// Disables Mongoose auto-sanitization surprises and enforces strictQuery.
// =====================================================================

import mongoose from 'mongoose'
import { logger } from '../utils/logger.js'

mongoose.set('strictQuery', true)

export const connectDatabase = async (mongoUri) => {
  if (!mongoUri) {
    throw new Error('MongoDB connection URI is missing.')
  }

  await mongoose.connect(mongoUri, {
    autoIndex: true
  })

  logger.info('Connected to MongoDB')
  return mongoose.connection
}

export const disconnectDatabase = async () => {
  await mongoose.disconnect()
  logger.info('Disconnected from MongoDB')
}
