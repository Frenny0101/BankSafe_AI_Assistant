// =====================================================================
// Password Service (Argon2id)
// ---------------------------------------------------------------------
// Uses Argon2id (memory-hard, resistant to GPU/ASIC cracking) so
// plaintext passwords are never stored or compared directly.
// =====================================================================

import argon2 from 'argon2'

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB (OWASP minimum recommendation)
  timeCost: 2,
  parallelism: 1
}

export const hashPassword = async (plainPassword) => {
  return argon2.hash(plainPassword, ARGON2_OPTIONS)
}

export const verifyPassword = async (passwordHash, plainPassword) => {
  try {
    return await argon2.verify(passwordHash, plainPassword)
  } catch {
    return false
  }
}
