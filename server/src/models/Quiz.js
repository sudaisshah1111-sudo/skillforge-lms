const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  isCorrect: { type: Boolean, default: false },
});

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },

  type: { type: String, enum: ['single', 'multiple', 'truefalse'], required: true },
  options: { type: [optionSchema], default: [] },
  points: { type: Number, default: 1, min: 1 },
});

const quizSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    title: { type: String, required: [true, 'Quiz title is required'], trim: true, maxlength: 120 },
    // Decimals allowed (0.1 = 6 seconds) so the timer can be tested quickly
    timeLimitMinutes: { type: Number, required: [true, 'Time limit is required'], min: 0.1, max: 240 },
    passingScore: { type: Number, default: 60, min: 0, max: 100 }, // percent
    maxAttempts: { type: Number, default: 3, min: 1, max: 20 },
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true }
);

quizSchema.index({ course: 1 });

module.exports = mongoose.model('Quiz', quizSchema);