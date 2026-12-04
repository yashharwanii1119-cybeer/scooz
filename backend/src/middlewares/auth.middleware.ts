import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { config } from '../config';
import { AppError } from './error.middleware';
import prisma from '../db/prisma';

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  email: string;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Missing token.', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwtSecret) as {
      id: string;
      tokenVersion?: number;
    };

    const userRecord = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        tokenVersion: true,
      },
    });

    if (!userRecord || !userRecord.active) {
      throw new AppError('Account is deactivated or does not exist.', 401);
    }

    if (
      typeof decoded.tokenVersion !== 'number' ||
      decoded.tokenVersion !== userRecord.tokenVersion
    ) {
      throw new AppError('Session has expired or was invalidated. Please log in again.', 401);
    }

    req.user = {
      id: userRecord.id,
      role: userRecord.role,
      name: userRecord.name,
      email: userRecord.email,
      tokenVersion: userRecord.tokenVersion,
    };

    next();
  } catch (err: any) {
    if (err instanceof AppError) {
      return next(err);
    }
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expired. Please log in again.', 401));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid authentication token.', 401));
    }
    next(err);
  }
}

export function requireRole(allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access forbidden. Role '${req.user.role}' is not authorized for this action.`,
          403
        )
      );
    }

    next();
  };
}
