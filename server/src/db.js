import mongoose from 'mongoose'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { config } from './config.js'

let sqliteDb = null

function getSqlitePath() {
  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  return path.join(__dirname, 'db', 'birds.db')
}

function getFavSqlitePath() {
  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  return path.join(__dirname, 'db', 'favourites.db')
}

function getEnquirySqlitePath() {
  const __filename = fileURLToPath(import.meta.url)
  const __dirname = path.dirname(__filename)
  return path.join(__dirname, 'db', 'enquiry.db')
}

let favDb = null
let enquiryDb = null

export function getFavDb() {
  if (favDb) return favDb
  const dbPath = getFavSqlitePath()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  favDb = new Database(dbPath)
  favDb.pragma('journal_mode = WAL')
  favDb.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
      birdId TEXT PRIMARY KEY,
      count INTEGER DEFAULT 0,
      updatedAt TEXT
    );
  `)
  return favDb
}

export function getEnquiryDb() {
  if (enquiryDb) return enquiryDb
  const dbPath = getEnquirySqlitePath()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  enquiryDb = new Database(dbPath)
  enquiryDb.pragma('journal_mode = WAL')
  enquiryDb.exec(`
    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS inquiries_createdAt_idx ON inquiries(createdAt);
    CREATE INDEX IF NOT EXISTS inquiries_status_idx ON inquiries(status);
  `)
  return enquiryDb
}

function initSqlite() {
  if (sqliteDb) return sqliteDb
  const dbPath = getSqlitePath()
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  sqliteDb = new Database(dbPath)
  sqliteDb.pragma('journal_mode = WAL')
  sqliteDb.pragma('foreign_keys = ON')
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS birds (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inquiries (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      passwordSalt TEXT NOT NULL,
      passwordHash TEXT NOT NULL,
      active INTEGER NOT NULL,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `)
  return sqliteDb
}

export function getSqliteDb() {
  if (!sqliteDb) initSqlite()
  return sqliteDb
}

export async function connectDb() {
  if (!config.mongoUrl) {
    initSqlite()
    return { mode: 'sqlite' }
  }

  try {
    mongoose.set('strictQuery', true)
    await mongoose.connect(config.mongoUrl, { serverSelectionTimeoutMS: 5000 })
    console.log('Connected to MongoDB')
    return { mode: 'mongo' }
  } catch (err) {
    console.error('MongoDB connection failed, falling back to SQLite:', err.message)
    initSqlite()
    return { mode: 'sqlite' }
  }
}
