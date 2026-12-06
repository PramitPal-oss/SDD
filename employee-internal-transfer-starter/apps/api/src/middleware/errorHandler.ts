import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { AppError } from '../lib/errors.js';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({ code: error.code, message: error.message, ...(error.errors ? { errors: error.errors } : {}) });
    return;
  }
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({ code: tooLarge ? 'FILE_TOO_LARGE' : 'VALIDATION_ERROR', message: tooLarge ? 'The file is larger than the upload limit.' : error.message });
    return;
  }
  if (error && typeof error === 'object' && 'type' in error && (error as { type: string }).type === 'entity.parse.failed') {
    res.status(400).json({ code: 'VALIDATION_ERROR', message: 'The request body is not valid JSON.' });
    return;
  }
  console.error('Unhandled application error', error instanceof Error ? `${error.name}: ${error.message}` : 'UnknownError');
  res.status(500).json({ code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' });
};
