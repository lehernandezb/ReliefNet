import { HttpError } from './errorHandler.js';

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, `Requires role: ${roles.join(' or ')}`);
    }
    next();
  };
}
