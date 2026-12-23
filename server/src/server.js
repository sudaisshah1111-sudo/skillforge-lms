require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { startEmailWorker } = require('./utils/emailWorker');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  // Sends queued emails in the background. Set EMAIL_WORKER=off in .env to disable it.
  if (process.env.EMAIL_WORKER !== 'off') startEmailWorker();
});
