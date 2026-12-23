require('dotenv').config();
const mongoose = require('mongoose');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');
const LessonProgress = require('../models/LessonProgress');
const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Certificate = require('../models/Certificate');
const { removeStored } = require('../utils/fileStorage');

// Titles used by the automatic test scripts
const TEST_TITLE =
  /^(Catalog Test|Draft Course|Sequential Course|Free Order Course|Quiz Test Course|Assignment Test Course|Certificate Test Course|Notify Test|Unapproved Course)/;

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const courses = await Course.find({ title: TEST_TITLE }).select('_id');
  const ids = courses.map((c) => c._id);

  if (!ids.length) {
    console.log('No test courses found.');
  } else {
    const subs = await Submission.find({ course: { $in: ids } }).select('storedName');
    await Promise.all(subs.map((s) => removeStored(s.storedName)));
    const models = [Submission, Assignment, Attempt, Quiz, LessonProgress, Enrollment, Certificate, Lesson, Module];
    await Promise.all(models.map((M) => M.deleteMany({ course: { $in: ids } })));
    await Course.deleteMany({ _id: { $in: ids } });
    console.log(`Removed ${ids.length} test course(s) and all their data.`);
  }
  await mongoose.disconnect();
})();