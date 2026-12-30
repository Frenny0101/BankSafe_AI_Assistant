// =====================================================================
// Administrator Controller
// ---------------------------------------------------------------------
// Allows verified administrators to list users and activate/deactivate
// accounts or adjust roles. Every mutation writes a sanitized
// SecurityEvent audit record.
// =====================================================================

import { SecurityEvent, User } from '../models/index.js'
import { AppError } from '../utils/AppError.js'

const toSafeUser = (userDoc) => ({
  id: userDoc._id.toString(),
  name: userDoc.name,
  email: userDoc.email,
  role: userDoc.role,
  isActive: userDoc.isActive,
  createdAt: userDoc.createdAt,
  updatedAt: userDoc.updatedAt
})

export const listUsers = async (req, res, next) => {
  try {
    const { role, isActive, limit, page } = req.query
    const filter = {}

    if (role) filter.role = role
    if (isActive !== undefined) filter.isActive = isActive === 'true'

    const skip = (page - 1) * limit
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter)
    ])

    return res.status(200).json({
      success: true,
      users: users.map(toSafeUser),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    })
  } catch (err) {
    return next(err)
  }
}

export const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params
    const { isActive, role } = req.body

    const targetUser = await User.findById(id)
    if (!targetUser) {
      return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'))
    }

    // Prevent an administrator from locking themselves out accidentally.
    if (targetUser._id.equals(req.user._id) && isActive === false) {
      return next(
        new AppError('Administrators cannot deactivate their own account.', 400, 'SELF_DEACTIVATE')
      )
    }

    const changes = []
    if (isActive !== undefined && isActive !== targetUser.isActive) {
      targetUser.isActive = isActive
      changes.push({
        category: 'account_status_change',
        detail: `isActive set to ${isActive}`
      })
    }

    if (role !== undefined && role !== targetUser.role) {
      const previousRole = targetUser.role
      targetUser.role = role
      changes.push({
        category: 'role_change',
        detail: `role changed from ${previousRole} to ${role}`
      })
    }

    await targetUser.save()

    for (const change of changes) {
      await SecurityEvent.create({
        userId: req.user._id,
        category: change.category,
        severity: change.category === 'role_change' ? 'high' : 'medium',
        actionTaken: 'logged',
        sanitizedDetails: `Admin updated user ${targetUser._id.toString()}: ${change.detail}.`
      })
    }

    return res.status(200).json({
      success: true,
      user: toSafeUser(targetUser)
    })
  } catch (err) {
    return next(err)
  }
}
