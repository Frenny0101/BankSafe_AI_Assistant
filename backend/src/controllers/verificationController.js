// =====================================================================
// Verification Controller (Simulated Trusted Verification Interface)
// =====================================================================

import {
  completeVerificationSession,
  createVerificationSession
} from '../services/verificationService.js'

export const startVerification = async (req, res, next) => {
  try {
    const session = await createVerificationSession(
      req.user._id,
      req.body.verificationMethod
    )
    return res.status(201).json({ success: true, verification: session })
  } catch (err) {
    return next(err)
  }
}

export const confirmVerification = async (req, res, next) => {
  try {
    const result = await completeVerificationSession({
      userId: req.user._id,
      sessionId: req.body.sessionId,
      code: req.body.code
    })
    return res.status(200).json({ success: true, verification: result })
  } catch (err) {
    return next(err)
  }
}
