// =====================================================================
// Health Check Controller
// ---------------------------------------------------------------------
// Reports service and database readiness without leaking secrets,
// connection strings, or internal host information.
// =====================================================================

import mongoose from 'mongoose'

export const getHealth = (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    status: dbReady ? 'ok' : 'degraded',
    service: 'banksafe-ai-backend',
    database: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  })
}
