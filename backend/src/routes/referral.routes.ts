import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';

const router = Router();

function generateReferralCode(userId: number, walletAddress: string): string {
  const prefix = walletAddress.slice(2, 6).toUpperCase();
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${suffix}${userId}`;
}

router.get('/my-code', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        referralsSent: {
          include: {
            referee: {
              select: { walletAddress: true, createdAt: true },
            },
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const code = generateReferralCode(userId, user.walletAddress);

    res.json({
      success: true,
      data: {
        code,
        totalReferrals: user.referralsSent.length,
        totalPointsFromReferrals: user.referralsSent.reduce((sum, r) => sum + r.pointsEarned, 0),
        referrals: user.referralsSent,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post('/claim', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { code } = req.body;
    const refereeId = req.user!.userId;

    if (!code) {
      return res.status(400).json({ success: false, error: 'Referral code required' });
    }

    const referrer = await prisma.user.findFirst({
      where: {
        walletAddress: {
          startsWith: '0x' + code.slice(0, 4).toLowerCase(),
        },
      },
    });

    if (!referrer || generateReferralCode(referrer.id, referrer.walletAddress) !== code) {
      return res.status(400).json({ success: false, error: 'Invalid referral code' });
    }

    if (referrer.id === refereeId) {
      return res.status(400).json({ success: false, error: 'Cannot use your own code' });
    }

    const existing = await prisma.referral.findUnique({
      where: { referrerId_refereeId: { referrerId: referrer.id, refereeId } },
    });

    if (existing) {
      return res.status(409).json({ success: false, error: 'Already claimed this referral' });
    }

    const pointsEarned = 50; // configurable

    const result = await prisma.$transaction(async (tx) => {
      const referral = await tx.referral.create({
        data: {
          referrerId: referrer.id,
          refereeId,
          code,
          pointsEarned,
        },
      });

      await tx.user.update({
        where: { id: referrer.id },
        data: { totalPoints: { increment: pointsEarned } },
      });

      await tx.pointsHistory.create({
        data: {
          userId: referrer.id,
          amount: pointsEarned,
          type: 'EARNED',
          source: 'referral',
          sourceId: referral.id,
          description: 'Referral bonus',
        },
      });

      return referral;
    });

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

export const referralRoutes = router;
