const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema(
  {
    assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    originalName: { type: String, required: true },
    storedName: { type: String, required: true }, 
    mimeType: { type: String, required: true }, 
    size: { type: Number, required: true },

    status: { type: String, enum: ['submitted', 'graded'], default: 'submitted' },
    marks: { type: Number, min: 0, max: 100, default: null },
    feedback: { type: String, default: '', maxlength: 2000 },
    submittedAt: { type: Date, default: Date.now },
    gradedAt: { type: Date },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);


submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });
submissionSchema.index({ course: 1 });

module.exports = mongoose.model('Submission', submissionSchema);