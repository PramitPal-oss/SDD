import type { ErrorRequestHandler } from 'express';
import multer from 'multer';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ success: false, error: 'FILE_TOO_LARGE', message: 'The workbook exceeds the configured upload limit.' });
    return;
  }
  console.error('Unhandled application error', {
    name: error instanceof Error ? error.name : 'UnknownError'
  });

  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred.'
  });
};
