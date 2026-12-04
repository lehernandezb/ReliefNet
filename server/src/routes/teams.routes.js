import { Router } from 'express';
import { requireRole } from '../middleware/requireRole.js';
import * as c from '../controllers/teams.controller.js';

const router = Router();

router.get('/', requireRole('Admin', 'Dispatcher'), c.list);
router.post('/', requireRole('Admin'), c.create);
router.patch('/:id', requireRole('Admin', 'Dispatcher'), c.update);
router.get('/:id/members', requireRole('Admin', 'Dispatcher'), c.listMembers);
router.post('/:id/members', requireRole('Admin'), c.addMember);
router.delete('/:id/members/:personId', requireRole('Admin'), c.removeMember);
router.patch('/:id/leader', requireRole('Admin'), c.setLeader);

export default router;
