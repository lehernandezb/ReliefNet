import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/resources.controller.js';

const router = Router();

router.get('/', requireRole('Admin'), c.owners);

export default router;
