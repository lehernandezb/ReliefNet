import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/helpRequests.controller.js';

const router = Router();

// Clients see only their own
router.get('/', c.list);

router.post('/', requireRole('Client'), c.create);
router.patch('/:id/status', requireRole('Dispatcher', 'Admin'), c.updateStatus);

export default router;
