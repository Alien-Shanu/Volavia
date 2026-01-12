import dotenv from 'dotenv'

dotenv.config()

function requiredEnv(name) {
  const value = process.env[name]
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing required env: ${name}`)
  return value
}

export const config = {
  port: Number(process.env.PORT || 5000),
  mongoUrl: process.env.MONGO_URL || '',
  adminUsername: process.env.ADMIN_USERNAME || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  jwtSecret: requiredEnv('JWT_SECRET'),
  corsOrigin: process.env.CORS_ORIGIN || '',
}
