import app from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.PORT, () => {
  console.log(`\n  Student Health API running at http://localhost:${env.PORT}`);
  console.log(`  Health check:  http://localhost:${env.PORT}/api/status`);
  console.log(`  Allowed CORS origin(s): ${env.FRONTEND_ORIGIN}\n`);
});

function shutdown(signal: string): void {
  console.log(`\n${signal} received, shutting down.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
