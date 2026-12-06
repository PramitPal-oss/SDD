import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './openapi.js';

export const docsRouter = Router();

docsRouter.get('/docs.json', (_req, res) => { res.json(openApiDocument); });
docsRouter.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, { customSiteTitle: 'Internal Job Mobility API', swaggerOptions: { persistAuthorization: true } }));
