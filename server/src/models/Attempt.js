const mongoose = require('mongoose');

const attemptSchema = new mongoose.Schema(
  {
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Both times are set by the SERVER. The browser clock is never trusted.
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date },

    // in_progress = running, submitted = on time, expired = time ran out
    status: { type: String, enum: ['in_progress', 'submitted', 'expired'], default: 'in_progress' },

    // The random order this student got: questions, and the options inside each question
    layout: [
      {
        _id: false,
        question: { type: mongoose.Schema.Types.ObjectId, required: true },
        options: [{ type: mongoose.Schema.Types.ObjectId }],
      },
    ],

    answers: [
      {
        _id: false,
        question: { type: mongoose.Schema.Types.ObjectId, required: true },
        selected: [{ type: mongoose.Schema.Types.ObjectId }],
      },
    ],

    pointsEarned: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    score: { type: Number, default: 0 }, // percent
    passed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// A student can have only ONE running attempt per quiz (safety net for double clicks)
attemptSchema.index(
  { quiz: 1, student: 1 },
  { unique: true, partialFilterExpression: { status: 'in_progress' }, name: 'one_open_attempt' }
);
attemptSchema.index({ student: 1, course: 1, createdAt: -1 });

module.exports = mongoose.model('Attempt', attemptSchema);