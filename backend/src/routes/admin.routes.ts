import { Router } from 'express';
import { adminAuthMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const router = Router();
const ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'fallback-admin-secret';

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password required' });
    }

    const admin = await prisma.admin.findUnique({
      where: { username },
    });

    if (!admin || !admin.isActive || admin.password !== hashPassword(password)) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { adminId: admin.id, username: admin.username, role: admin.role },
      ADMIN_JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({
      success: true,
      data: {
        token,
        admin: {
          id: admin.id,
          username: admin.username,
          role: admin.role,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/me', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const admin = await prisma.admin.findUnique({
      where: { id: req.admin!.adminId },
      select: { id: true, username: true, role: true, isActive: true, createdAt: true },
    });

    if (!admin) {
      return res.status(404).json({ success: false, error: 'Admin not found' });
    }

    res.json({ success: true, data: admin });
  } catch (error) {
    next(error);
  }
});

router.get('/users', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const skip = (page - 1) * limit;
    const search = req.query.search as string | undefined;

    const where = search
      ? {
          OR: [
            { walletAddress: { contains: search, mode: 'insensitive' as const } },
            { ensName: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          wallets: true,
          _count: {
            select: {
              taskCompletions: { where: { status: 'COMPLETED' } },
              referralsSent: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        users: users.map((u) => ({
          ...u,
          completedTasks: u._count.taskCompletions,
          referralsCount: u._count.referralsSent,
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id/points', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const userId = parseInt(req.params.id);
    const { amount, reason } = req.body;

    if (amount === undefined) {
      return res.status(400).json({ success: false, error: 'Amount required' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error('User not found');
      }

      await tx.pointsHistory.create({
        data: {
          userId,
          amount,
          type: amount >= 0 ? 'BONUS' : 'DEDUCTED',
          source: 'admin',
          description: reason || 'Admin adjustment',
        },
      });

      return user;
    });

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

export const adminRoutes = router;
