// =====================================================================
// Operation Approval Controller
// =====================================================================

import { createOperationApproval } from '../services/approvalService.js'

export const requestApproval = async (req, res, next) => {
  try {
    const approval = await createOperationApproval({
      userId: req.user._id,
      operation: req.body.operation,
      args: req.body.arguments,
      verificationSessionId: req.body.verificationSessionId
    })
    return res.status(201).json({ success: true, approval })
  } catch (err) {
    return next(err)
  }
}
