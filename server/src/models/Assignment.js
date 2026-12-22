const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    title: { type: String, required: [true, 'Assignment title is required'], trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 5000 },

    dueDate: { type: Date, default: null },
    
    passingMarks: { type: Number, default: 50, min: 0, max: 100 },
  },
  { timestamps: true }
);

assignmentSchema.index({ course: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);