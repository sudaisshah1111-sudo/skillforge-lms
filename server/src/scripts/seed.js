require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Quiz = require('../models/Quiz');
const Assignment = require('../models/Assignment');
const Enrollment = require('../models/Enrollment');
const LessonProgress = require('../models/LessonProgress');
const Attempt = require('../models/Attempt');
const Submission = require('../models/Submission');
const Certificate = require('../models/Certificate');
const Notification = require('../models/Notification');
const EmailJob = require('../models/EmailJob');
const { removeStored } = require('../utils/fileStorage');

// Usage:
//   npm run seed                      creates the demo data (safe to run again)
//   npm run seed -- --with-activity   also enrolls the demo student and completes 2 lessons
//   npm run seed:reset                deletes the demo instructor, student and courses first, then creates them again
const RESET = process.argv.includes('--reset');
const WITH_ACTIVITY = process.argv.includes('--with-activity');

const ADMIN = {
  name: 'Platform Admin',
  email: process.env.ADMIN_EMAIL || 'admin@skillforge.com',
  password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  role: 'admin',
};
const INSTRUCTOR = { name: 'Sara Khan', email: 'instructor@skillforge.com', password: 'Instructor@123', role: 'instructor' };
const STUDENT = { name: 'Ali Ahmed', email: 'student@skillforge.com', password: 'Student@123', role: 'student' };

const PDF_SAMPLE = 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';

const tf = (text, answer) => ({
  text,
  type: 'truefalse',
  points: 1,
  options: [
    { text: 'True', isCorrect: answer === true },
    { text: 'False', isCorrect: answer === false },
  ],
});

const COURSES = [
  {
    title: 'Web Development Fundamentals',
    description:
      'Build your first websites from scratch. You will learn the structure of web pages with HTML, make them beautiful with CSS and bring them to life with JavaScript.',
    category: 'Programming',
    level: 'beginner',
    thumbnail: 'https://picsum.photos/seed/skillforge-web/600/400',
    sequentialUnlock: false,
    modules: [
      {
        title: 'HTML & CSS Basics',
        lessons: [
          {
            title: 'Welcome and course roadmap',
            type: 'text',
            content:
              '# Welcome!\n\nIn this course you will build real web pages step by step.\n\n## What you will learn\n- The structure of an HTML page\n- Styling with CSS\n- Adding behaviour with JavaScript\n\n> Tip: type every example yourself instead of copying it.',
          },
          { title: 'HTML in one video', type: 'video', videoUrl: 'https://www.youtube.com/watch?v=UB1O30fR-EE' },
          { title: 'HTML & CSS cheat sheet', type: 'file', fileUrl: PDF_SAMPLE },
        ],
      },
      {
        title: 'JavaScript Essentials',
        lessons: [
          {
            title: 'Variables and data types',
            type: 'text',
            content:
              '# Variables\n\nUse `let` for values that change and `const` for values that do not.\n\n```js\nconst name = "Sara";\nlet score = 10;\nscore = score + 5;\n```\n\n## Common data types\n1. String\n2. Number\n3. Boolean\n4. Array and Object',
          },
          { title: 'JavaScript crash course', type: 'video', videoUrl: 'https://www.youtube.com/watch?v=hdI2bqOjy3c' },
        ],
      },
    ],
    quiz: {
      title: 'Web Basics Quiz',
      timeLimitMinutes: 10,
      passingScore: 60,
      maxAttempts: 3,
      questions: [
        {
          text: 'Which HTML tag creates a hyperlink?',
          type: 'single',
          points: 1,
          options: [{ text: '<a>', isCorrect: true }, { text: '<link>' }, { text: '<href>' }, { text: '<url>' }].map((o) => ({ isCorrect: false, ...o })),
        },
        {
          text: 'Which of these are CSS properties?',
          type: 'multiple',
          points: 2,
          options: [
            { text: 'color', isCorrect: true },
            { text: 'margin', isCorrect: true },
            { text: 'href', isCorrect: false },
            { text: 'padding', isCorrect: true },
          ],
        },
        tf('CSS is used to describe how an HTML document looks.', true),
        {
          text: 'Which symbol starts a single-line comment in JavaScript?',
          type: 'single',
          points: 1,
          options: [{ text: '//', isCorrect: true }, { text: '<!--' }, { text: '#' }, { text: '/*' }].map((o) => ({ isCorrect: false, ...o })),
        },
        tf('JavaScript and Java are the same language.', false),
      ],
    },
    assignment: {
      title: 'Build a personal profile page',
      description:
        'Create a one-page personal profile using HTML and CSS. It must include a heading, a photo, a short biography and a list of your skills. Upload your work as a ZIP file or a PDF with screenshots.',
      passingMarks: 50,
    },
  },
  {
    title: 'UI/UX Design Principles',
    description:
      'Learn how designers think. This course covers visual hierarchy, accessibility, wireframing and how to test a design with real people. Lessons unlock one by one.',
    category: 'Design',
    level: 'intermediate',
    thumbnail: 'https://picsum.photos/seed/skillforge-design/600/400',
    sequentialUnlock: true,
    modules: [
      {
        title: 'Design Foundations',
        lessons: [
          {
            title: 'What is UX?',
            type: 'text',
            content:
              '# User experience (UX)\n\nUX is how a person **feels** while using a product.\n\n## Good UX is\n- Useful\n- Easy to learn\n- Pleasant to use\n\nUI (user interface) is only the visible part of UX.',
          },
          {
            title: 'Visual hierarchy',
            type: 'text',
            content:
              '# Visual hierarchy\n\nHierarchy tells the eye where to look first.\n\n| Tool | Effect |\n|------|--------|\n| Size | Bigger things look more important |\n| Contrast | Strong contrast attracts attention |\n| Spacing | Space groups related items |',
          },
          { title: 'Accessibility checklist', type: 'file', fileUrl: PDF_SAMPLE },
        ],
      },
      {
        title: 'Prototyping and Testing',
        lessons: [
          {
            title: 'From sketch to wireframe',
            type: 'text',
            content:
              '# Wireframes\n\nA wireframe is a simple, low-detail layout of a screen.\n\n1. Sketch ideas on paper\n2. Pick the best layout\n3. Draw it in a tool such as Figma\n\nDo not think about colours yet.',
          },
          {
            title: 'Testing with real users',
            type: 'text',
            content:
              '# Usability testing\n\nWatch 5 people try to finish a task with your design.\n\n- Do not help them\n- Write down where they hesitate\n- Fix the biggest problem first',
          },
        ],
      },
    ],
    quiz: {
      title: 'Design Principles Quiz',
      timeLimitMinutes: 8,
      passingScore: 60,
      maxAttempts: 3,
      questions: [
        {
          text: 'What does UX stand for?',
          type: 'single',
          points: 1,
          options: [{ text: 'User Experience', isCorrect: true }, { text: 'User Extension' }, { text: 'Universal Exchange' }, { text: 'Unified Experience' }].map((o) => ({ isCorrect: false, ...o })),
        },
        {
          text: 'Which of these help create a clear visual hierarchy?',
          type: 'multiple',
          points: 2,
          options: [
            { text: 'Size', isCorrect: true },
            { text: 'Contrast', isCorrect: true },
            { text: 'Spacing', isCorrect: true },
            { text: 'Random placement', isCorrect: false },
          ],
        },
        tf('Accessible design improves usability for everyone, not only for people with disabilities.', true),
        {
          text: 'What is a wireframe?',
          type: 'single',
          points: 1,
          options: [{ text: 'A low-detail layout of a screen', isCorrect: true }, { text: 'The final production code' }, { text: 'A marketing video' }, { text: 'A database diagram' }].map((o) => ({ isCorrect: false, ...o })),
        },
      ],
    },
    assignment: {
      title: 'Design a login screen wireframe',
      description:
        'Draw a wireframe of a login screen for a mobile app (paper sketch or a design tool). Add short notes explaining your layout choices. Upload one image or a PDF.',
      passingMarks: 60,
    },
  },
];

// Creates a user only if the email is not taken yet
const ensureUser = async (def) => {
  const existing = await User.findOne({ email: def.email });
  if (existing) {
    console.log(`  = user exists: ${def.email}`);
    return existing;
  }
  const user = await User.create({ ...def, isApproved: true, isActive: true });
  console.log(`  + user created: ${def.email} (${def.role})`);
  return user;
};

// Deletes courses and everything that belongs to them (files included)
const removeCourses = async (courseIds) => {
  if (!courseIds.length) return;
  const subs = await Submission.find({ course: { $in: courseIds } }).select('storedName');
  await Promise.all(subs.map((s) => removeStored(s.storedName)));
  const byCourse = { course: { $in: courseIds } };
  await Promise.all(
    [Submission, Assignment, Attempt, Quiz, LessonProgress, Enrollment, Certificate, Lesson, Module].map((M) => M.deleteMany(byCourse))
  );
  await Course.deleteMany({ _id: { $in: courseIds } });
};

const createCourse = async (def, instructor) => {
  const exists = await Course.findOne({ title: def.title, instructor: instructor._id });
  if (exists) {
    console.log(`  = course exists: ${def.title}`);
    return exists;
  }

  const course = await Course.create({
    title: def.title,
    description: def.description,
    category: def.category,
    level: def.level,
    thumbnail: def.thumbnail,
    sequentialUnlock: def.sequentialUnlock,
    instructor: instructor._id,
    status: 'published',
  });

  for (let m = 0; m < def.modules.length; m++) {
    const mod = await Module.create({ course: course._id, title: def.modules[m].title, order: m + 1 });
    for (let l = 0; l < def.modules[m].lessons.length; l++) {
      await Lesson.create({ course: course._id, module: mod._id, order: l + 1, ...def.modules[m].lessons[l] });
    }
  }
  await Quiz.create({ course: course._id, ...def.quiz });
  await Assignment.create({ course: course._id, ...def.assignment });

  console.log(`  + course created: ${def.title} (published)`);
  return course;
};

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log(`Connected to database "${mongoose.connection.name}"`);

    if (RESET) {
      console.log('Resetting demo data...');
      const instructor = await User.findOne({ email: INSTRUCTOR.email });
      const student = await User.findOne({ email: STUDENT.email });
      if (instructor) {
        const courses = await Course.find({ instructor: instructor._id }).select('_id');
        await removeCourses(courses.map((c) => c._id));
      }
      const demoIds = [instructor, student].filter(Boolean).map((u) => u._id);
      await Enrollment.deleteMany({ student: { $in: demoIds } });
      await LessonProgress.deleteMany({ student: { $in: demoIds } });
      await Notification.deleteMany({ user: { $in: demoIds } });
      await EmailJob.deleteMany({ to: { $in: [INSTRUCTOR.email, STUDENT.email] } });
      await User.deleteMany({ _id: { $in: demoIds } });
      console.log('  - old demo data removed');
    }

    console.log('Seeding...');
    await ensureUser(ADMIN);
    const instructor = await ensureUser(INSTRUCTOR);
    const student = await ensureUser(STUDENT);
    const courses = [];
    for (const def of COURSES) courses.push(await createCourse(def, instructor));

    if (WITH_ACTIVITY) {
      const first = courses[0];
      const lessons = await Lesson.find({ course: first._id }).sort('order');
      const modules = await Module.find({ course: first._id }).sort('order');
      const ordered = modules.flatMap((m) => lessons.filter((l) => String(l.module) === String(m._id)));

      const enrollment = await Enrollment.findOneAndUpdate(
        { student: student._id, course: first._id },
        { $setOnInsert: { student: student._id, course: first._id } },
       { upsert: true, returnDocument: 'after' }
      );
      for (const lesson of ordered.slice(0, 2)) {
        await LessonProgress.updateOne(
          { student: student._id, lesson: lesson._id },
          { $setOnInsert: { course: first._id, completedAt: new Date() } },
          { upsert: true }
        );
      }
      enrollment.lastLesson = ordered[1]._id;
      await enrollment.save();
      console.log(`  + activity: ${student.name} is enrolled in "${first.title}" with 2 lessons completed`);
    }

    console.log('\nDemo accounts');
    console.log('  Admin       ', ADMIN.email, '/', ADMIN.password);
    console.log('  Instructor  ', INSTRUCTOR.email, '/', INSTRUCTOR.password);
    console.log('  Student     ', STUDENT.email, '/', STUDENT.password);
    console.log('\nDone.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();