import mongoose from 'mongoose'

const BirdSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    ageMonths: { type: Number, required: true, min: 0 },
    careLevel: { type: String, required: true, trim: true },
    foodType: { type: String, required: true, trim: true },
    personality: { type: String, default: '', trim: true },
    feedNotes: { type: String, default: '', trim: true },
    feedSchedule: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    gender: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    mapUrl: { type: String, default: '', trim: true },
    handTamed: { type: String, default: 'Wild', trim: true },
    vaccinated: { type: Boolean, default: false },
    soldOut: { type: Boolean, default: false },
    dnaStatus: { type: String, default: '', trim: true },
    ringedLegs: { type: Number, default: 0, min: 0, max: 2 },
    breedingPair: { type: Boolean, default: false },
    amount: { type: Number, default: 0, min: 0 },
    thumbnailUrl: { type: String, default: '', trim: true },
    images: { type: [String], default: [] },
    videoUrl: { type: String, default: '', trim: true },
    imageUrl: { type: String, default: '', trim: true },
  },
  { timestamps: true },
)

export const Bird = mongoose.models.Bird || mongoose.model('Bird', BirdSchema)
