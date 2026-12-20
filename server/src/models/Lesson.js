const mongoose = require('mongoose');

const lessonSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    module: { type: mongoose.Schema.Types.ObjectId, ref: 'Module', required: true },
    title: { type: String, required: [true, 'Lesson title is required'], trim: true, maxlength: 120 },
    type: { type: String, enum: ['text', 'video', 'file'], required: true },
    content: { type: String, default: '' }, // Markdown text (type = text)
    videoUrl: { type: String, default: '' }, // YouTube or Drive link (type = video)
    fileUrl: { type: String, default: '' }, // downloadable file link (type = file)
    order: { type: Number, required: true },
  },
  { timestamps: true }
);

lessonSchema.index({ module: 1, order: 1 });
lessonSchema.index({ course: 1 });

module.exports = mongoose.model('Lesson', lessonSchema);