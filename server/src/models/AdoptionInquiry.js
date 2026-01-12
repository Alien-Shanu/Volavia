import mongoose from 'mongoose'

const AdoptionInquirySchema = new mongoose.Schema(
  {
    birdId: { type: String, default: '' },
    birdName: { type: String, default: '' },
    message: { type: String, default: '' },
    inquiryToken: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    status: { type: String, default: 'pending' },
    userAgent: { type: String, default: '' },
    referrer: { type: String, default: '' },
  },
  { timestamps: true },
)

export const AdoptionInquiry =
  mongoose.models.AdoptionInquiry || mongoose.model('AdoptionInquiry', AdoptionInquirySchema)
