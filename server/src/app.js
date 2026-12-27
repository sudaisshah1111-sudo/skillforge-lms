const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const { rateLimit } = require('express-rate-limit');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const openapi = require('./docs/openapi');

const app = express();

// API documentation (Swagger UI). Mounted before helmet so its page scripts are not blocked.
app.get('/api/docs.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'SkillForge API Docs' }));

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// Limit repeated login/register attempts (basic brute-force protection)
app.use(
  '/api/auth',
  rateLimit({ windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false })
);

// The public verify page needs no login, so it gets its own limit against ID guessing
const verifyLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });

app.get('/api/health', (req, res) => res.json({ success: true, message: 'LMS API is running' }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/instructor', require('./routes/instructorRoutes'));
app.use('/api/courses', require('./routes/catalogRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));
app.use('/api/verify', verifyLimiter, require('./routes/verifyRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;