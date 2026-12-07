import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { allowedOrigins, isProd } from './config/env.js';
import { ApiError } from './lib/errors.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRouter from './routes/auth.js';
import profileRouter from './routes/profile.js';
import dashboardRouter from './routes/dashboard.js';
import healthRouter from './routes/health.js';
import trackingRouter from './routes/tracking.js';
import goalsRouter from './routes/goals.js';
import challengesRouter from './routes/challenges.js';
import achievementsRouter from './routes/achievements.js';
import analyticsRouter from './routes/analytics.js';
import notificationsRouter from './routes/notifications.js';
import assistantRouter from './routes/assistant.js';
import adminRouter from './routes/admin.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new ApiError(403, 'This origin is not allowed to call the API.', 'FORBIDDEN'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }),
);

app.use(express.json({ limit: '1mb' }));

if (!isProd) {
  app.use(
    pinoHttp({
      autoLogging: { ignore: (req) => req.url === '/api/status' },
      redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password'],
      quietReqLogger: true,
    }),
  );
}

app.get('/api/status', (_req, res) => {
  res.json({ data: { ok: true, service: 'student-health-api' } });
});

app.use('/api', apiLimiter);

app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/health', healthRouter);
app.use('/api/tracking', trackingRouter);
app.use('/api/goals', goalsRouter);
app.use('/api/challenges', challengesRouter);
app.use('/api/achievements', achievementsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/assistant', assistantRouter);
app.use('/api/admin', adminRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
