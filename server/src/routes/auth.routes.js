import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as c from '../controllers/auth.controller.js';

const router = Router();

router.post('/login', c.login);

// Public sign-up -> Client
router.post('/register', c.register);

router.get('/me', authenticate, c.me);

export default router;
