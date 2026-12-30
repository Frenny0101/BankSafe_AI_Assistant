// =====================================================================
// Banking Policy Read Controller
// =====================================================================

import { getPolicyConfig } from '../services/policyService.js'

export const getActiveBankingPolicies = (_req, res) => {
  return res.status(200).json({
    success: true,
    policies: getPolicyConfig()
  })
}
