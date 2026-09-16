import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { EmployeeImportError } from './employee-import.errors.js';
import type { EmployeeImportService } from './employee-import.service.js';
import { generateEmployeeImportTemplate } from './employee-import.template.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function createEmployeeImportRouter(service: EmployeeImportService, authentication: RequestHandler[], maxFileBytes: number) {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(), limits: { fileSize: maxFileBytes, files: 1 },
    fileFilter: (_req, file, callback) => callback(null, file.originalname.toLowerCase().endsWith('.xlsx') && file.mimetype === XLSX_MIME)
  });
  router.post('/import', ...authentication, upload.single('file'), async (req, res, next) => {
    if (!req.file) {
      res.status(400).json({ success: false, error: 'INVALID_FILE', message: 'A supported .xlsx file is required.' });
      return;
    }
    try {
      const summary = await service.import(req.file.buffer, req.portalIdentity!.userId);
      res.status(200).json({ success: true, message: 'Employee data imported successfully', summary });
    } catch (error) {
      if (error instanceof EmployeeImportError) {
        res.status(error.status).json({ success: false, message: error.message, summary: { totalRows: error.totalRows, importedRows: 0, failedRows: error.failedRows }, ...(error.errors.length ? { errors: error.errors } : {}), error: error.code });
        return;
      }
      next(error);
    }
  });
  router.get('/import-template', ...authentication, async (_req, res, next) => {
    try {
      const workbook = await generateEmployeeImportTemplate();
      res.setHeader('Content-Type', XLSX_MIME);
      res.setHeader('Content-Disposition', 'attachment; filename="employee-import-template.xlsx"');
      res.status(200).send(workbook);
    } catch (error) {
      next(error);
    }
  });
  return router;
}
