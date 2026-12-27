const EmailJob = require('../models/EmailJob');
const { sendMail } = require('../config/mail');
const { backoffMs, shouldRetry } = require('./emailLogic');

const POLL_MS = 3000; 
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60 * 1000; 

let timer = null;
let busy = false;


const claimNext = () => {
  const now = new Date();
  return EmailJob.findOneAndUpdate(
    {
      $or: [
        { status: 'pending', nextAttemptAt: { $lte: now } },
        { status: 'processing', lockedUntil: { $lt: now } }, 
      ],
    },
    {
      $set: { status: 'processing', lockedUntil: new Date(now.getTime() + LOCK_MS) },
      $inc: { attempts: 1 },
    },
   { nextAttemptAt: 1 }, returnDocument: 'after' }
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