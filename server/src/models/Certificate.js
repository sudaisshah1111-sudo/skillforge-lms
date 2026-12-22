const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema(
  {
    
    certificateId: { type: String, required: true, unique: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },

   
    studentName: { type: String, required: true },
    courseTitle: { type: String, required: true },
    instructorName: { type: String, required: true },
    completedAt: { type: Date, default: Date.now },

    status: { type: String, enum: ['valid', 'revoked'], default: 'valid' },
    revokedAt: { type: Date },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    revokeReason: { type: String, default: '' },
  },
  { timestamps: true }
);


certificateSchema.index({ student: 1, course: 1 }, { unique: true });
certificateSchema.index({ course: 1 });

module.exports = mongoose.model('Certificate', certificateSchema);