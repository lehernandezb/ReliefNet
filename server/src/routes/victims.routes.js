import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/victims.controller.js';

const router = Router();
const staff = requireRole('Dispatcher', 'Admin');

router.get('/', staff, c.list);
router.post('/', staff, c.create);                    // new person + victim
router.post('/:personId', staff, c.createFromPerson); // existing person becomes a victim
router.patch('/:personId', staff, c.update);
router.post('/:personId/admit', staff, c.admit);         // #8: takes a space, Admitted
router.post('/:personId/discharge', staff, c.discharge); // #8: frees the space, Evacuated

export default router;
