import path from 'node:path';
import pino from 'pino';

const logDirectory = path.join(process.cwd(), 'logs');

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: {
    target: 'pino-roll',
    options: {
      file: path.join(logDirectory, 'esms'),
      extension: '.log',
      frequency: 'daily',
      mkdir: true,
    },
  },
});
