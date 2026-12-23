const mongoose = require('mongoose');


const emailJobSchema = new mongoose.Schema(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    text: { type: String, default: '' },
    html: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'processing', 'sent', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lockedUntil: { type: Date }, 
    lastError: { type: String, default: '' },
    sentAt: { type: Date },
  },
  { timestamps: true }
);

emailJobSchema.index({ status: 1, nextAttemptAt: 1 });

emailJobSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = mongoose.model('EmailJob', emailJobSchema);