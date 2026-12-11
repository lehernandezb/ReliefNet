import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/victims.controller.js';

const router = Router();
const staff = requireRole('Dispatcher', 'Admin');

router.get('/', staff, c.list);

// New person + victim
router.post('/', staff, c.create);

// Existing person becomes a victim
router.post('/:personId', staff, c.createFromPerson);

router.patch('/:personId', staff, c.update);

// Takes a space, Admitted
router.post('/:personId/admit', staff, c.admit);

// Frees the space, Evacuated
router.post('/:personId/discharge', staff, c.discharge);

export default router;
