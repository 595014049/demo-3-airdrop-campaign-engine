import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';
import jwt from 'jsonwebtoken';
import { ethers } from 'ethers';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

router.post('/nonce', async (req, res, next) => {
  try {
    const { walletAddress } = req.body;
    if (!walletAddress) {
      return res.status(400).json({ success: false, error: 'Wallet address required' });
    }

    const nonce = `Sign this message to authenticate: ${Date.now()}-${Math.random().toString(36).substring(2)}`;
    
    res.json({ success: true, nonce });
  } catch (error) {
    next(error);
  }
});

router.post('/auth', async (req, res, next) => {
  try {
    const { walletAddress, signature, nonce } = req.body;
    if (!walletAddress || !signature || !nonce) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    const message = `Sign this message to authenticate your wallet:\n\n${nonce}`;
    const recoveredAddress = ethers.verifyMessage(message, signature);

    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      return res.status(401).json({ success: false, error: 'Invalid signature' });
    }

    let user = await prisma.user.findUnique({
      where: { walletAddress: walletAddress.toLowerCase() },
    });

    if (!user) {
      user = await prisma.user.create({
        data: { walletAddress: walletAddress.toLowerCase() },
      });
    }

    const token = jwt.sign(
      { userId: user.id, walletAddress: user.walletAddress },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          walletAddress: user.walletAddress,
          totalPoints: user.totalPoints,
          ensName: user.ensName,
          avatar: user.avatar,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/me', authMiddleware, async (req: any, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        wallets: true,
        _count: {
          select: {
            taskCompletions: { where: { status: 'COMPLETED' } },
            referralsSent: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        walletAddress: user.walletAddress,
        ensName: user.ensName,
        avatar: user.avatar,
        totalPoints: user.totalPoints,
        wallets: user.wallets,
        completedTasks: user._count.taskCompletions,
        referralCount: user._count.referralsSent,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/leaderboard', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const page = parseInt(req.query.page as string) || 1;
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        orderBy: { totalPoints: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          walletAddress: true,
          ensName: true,
          avatar: true,
          totalPoints: true,
          _count: {
            select: {
              taskCompletions: { where: { status: 'COMPLETED' } },
            },
          },
        },
      }),
      prisma.user.count(),
    ]);

    res.json({
      success: true,
      data: {
        users: users.map((u, i) => ({
          rank: skip + i + 1,
          ...u,
          completedTasks: u._count.taskCompletions,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

export const userRoutes = router;
