import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/resources.controller.js';

const router = Router();

// Supports ?available=true
router.get('/', requireRole('Admin', 'Dispatcher'), c.list);

router.post('/', requireRole('Admin'), c.create);

export default router;
