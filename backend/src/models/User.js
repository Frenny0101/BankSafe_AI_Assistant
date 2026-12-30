import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120
    },
    passwordHash: {
      type: String,
      required: true,
      // Never return passwordHash in normal queries unless explicitly selected.
      select: false
    },
    role: {
      type: String,
      enum: ['customer', 'administrator'],
      default: 'customer',
      required: true
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true
    }
  },
  {
    timestamps: true,
    // Strip passwordHash and __v whenever a user document is serialized to JSON.
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash
        delete ret.__v
        return ret
      }
    }
  }
)

userSchema.index({ role: 1, isActive: 1 })

export const User = mongoose.model('User', userSchema)
