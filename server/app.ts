import express, { type Request, type Response } from 'express';
import { createAccountsRouter } from './accounts/routes.ts';
import { createAdminRouter } from './admin/routes.ts';
import { createAgreementsRouter } from './agreements/routes.ts';
import { db } from './common/db.ts';
import { createDisputesRouter } from './disputes/routes.ts';
import { createLegalResourcesRouter } from './legal_resources/routes.ts';
import { createMediationRouter } from './mediation/routes.ts';
import { createMessagingRouter } from './messaging/routes.ts';
import { createNotificationsRouter } from './notifications/routes.ts';
import { createPaymentsRouter } from './payments/routes.ts';
import { createPropertiesRouter } from './properties/routes.ts';
import { createRentalRequestsRouter } from './rental_requests/routes.ts';
import { createUserProfilesRouter } from './user_profiles/routes.ts';
import { createVerificationRouter } from './verification.ts';

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    const row = db.prepare('SELECT 1 AS ok').get() as { ok: number };
    res.json({ status: 'ok', database: row.ok === 1 });
  });

  router.use(createAccountsRouter());
  router.use(createUserProfilesRouter());
  router.use(createVerificationRouter());
  router.use(createLegalResourcesRouter());
  router.use(createPropertiesRouter());
  router.use(createRentalRequestsRouter());
  router.use(createAgreementsRouter());
  router.use(createPaymentsRouter());
  router.use(createDisputesRouter());
  router.use(createMediationRouter());
  router.use(createMessagingRouter());
  router.use(createNotificationsRouter());
  router.use(createAdminRouter());

  return router;
}
