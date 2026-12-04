import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/volunteers.controller.js';

const router = Router();
const staff = requireRole('Dispatcher', 'Admin');

router.get('/', staff, c.list);
router.post('/', staff, c.create);
router.patch('/:personId', staff, c.update);
router.post('/:personId/emergencies', staff, c.assign);
router.delete('/:personId/emergencies/:emergencyId', staff, c.unassign);

export default router;
