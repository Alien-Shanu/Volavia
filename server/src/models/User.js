import mongoose from 'mongoose'

const UserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true, unique: true },
    role: { type: String, enum: ['admin', 'moderator'], default: 'moderator' },
    passwordHash: { type: String, required: true },
    passwordSalt: { type: String, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export const User = mongoose.models.User || mongoose.model('User', UserSchema)

