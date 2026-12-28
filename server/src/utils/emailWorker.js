const EmailJob = require('../models/EmailJob');
const { sendMail } = require('../config/mail');
const { backoffMs, shouldRetry } = require('./emailLogic');

const POLL_MS = 3000; // how often the worker looks for work
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60 * 1000; // a job stuck "processing" longer than this is picked up again

let timer = null;
let busy = false;

// Atomically takes ONE job, so two workers can never send the same email twice
const claimNext = () => {
  const now = new Date();
  return EmailJob.findOneAndUpdate(
    {
      $or: [
        { status: 'pending', nextAttemptAt: { $lte: now } },
        { status: 'processing', lockedUntil: { $lt: now } }, // recovers jobs after a crash
      ],
    },
    {
      $set: { status: 'processing', lockedUntil: new Date(now.getTime() + LOCK_MS) },
      $inc: { attempts: 1 },
    },
    { sort: { nextAttemptAt: 1 }, returnDocument: 'after' }
  );
};

const processJob = async (job) => {
  try {
    await sendMail(job);
    job.status = 'sent';
    job.sentAt = new Date();
    job.lastError = '';
  } catch (err) {
    job.lastError = String(err.message || err).slice(0, 300);
    if (shouldRetry(job.attempts, MAX_ATTEMPTS)) {
      job.status = 'pending';
      job.nextAttemptAt = new Date(Date.now() + backoffMs(job.attempts));
    } else {
      job.status = 'failed';
    }
  }
  job.lockedUntil = undefined;
  await job.save();
};

const tick = async () => {
  if (busy) return;
  busy = true;
  try {
    for (let i = 0; i < 10; i++) {
      const job = await claimNext();
      if (!job) break;
      await processJob(job);
    }
  } catch (err) {
    console.error('Email worker error:', err.message);
  } finally {
    busy = false;
  }
};

exports.startEmailWorker = () => {
  if (timer) return;
  timer = setInterval(tick, POLL_MS);
  if (timer.unref) timer.unref();
  console.log('Email worker started');
};

exports.stopEmailWorker = () => {
  if (timer) clearInterval(timer);
  timer = null;
};