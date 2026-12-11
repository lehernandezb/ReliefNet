import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/facilities.controller.js';

const router = Router();

// Clients can find shelters
router.get('/', c.list);

router.patch('/:id/occupancy', requireRole('Admin', 'Dispatcher'), c.adjustOccupancy);
router.post('/', requireRole('Admin'), c.create);
router.patch('/:id/hospital', requireRole('Admin', 'Dispatcher'), c.updateHospital);

export default router;
