import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { actorOf, requireCapability } from '../../middleware/auth.js';
import { importEmployees } from './import.service.js';
import { parseWorkbook } from './import.parser.js';
import { buildTemplate } from './import.template.js';

export const importRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.EMPLOYEE_IMPORT_MAX_FILE_BYTES } });

importRouter.use(requireCapability('SUPER_ADMIN'));

importRouter.get('/import-template', async (_req, res) => {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="employee-import-template.xlsx"');
  res.send(await buildTemplate());
});

importRouter.post('/import', upload.single('file'), async (req, res) => {
  if (!req.file) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field: 'file', message: 'Attach the workbook as the "file" field.' }]);
  const rows = await parseWorkbook(req.file.buffer, env.EMPLOYEE_IMPORT_MAX_ROWS);
  res.json(await importEmployees(rows, actorOf(req).id));
});
