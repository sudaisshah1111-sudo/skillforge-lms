const EmailJob = require('../models/EmailJob');


exports.enqueueEmail = ({ to, subject, text, html }) => EmailJob.create({ to, subject, text, html });