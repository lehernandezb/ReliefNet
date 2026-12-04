import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/medical.controller.js';

// Mounted at /api/people: medical records belong to a Person (weak entity owner)
const router = Router();

router.get('/:personId/medical', requireRole('Dispatcher', 'Admin'), c.list);
router.post('/:personId/medical', requireRole('Dispatcher', 'Admin'), c.create);
router.delete('/:personId/medical/:infoNumber', requireRole('Admin'), c.remove);

export default router;
