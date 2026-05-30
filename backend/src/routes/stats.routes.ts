import { Router } from 'express';
import { adminAuthMiddleware } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';

const router = Router();

// Public overview endpoint for homepage
router.get('/overview', async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalTasksCompleted,
      totalPointsDistributed,
      activeCampaigns,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.taskCompletion.count({ where: { status: 'COMPLETED' } }),
      prisma.pointsHistory.aggregate({ _sum: { amount: true }, where: { type: { in: ['EARNED', 'BONUS'] } } }),
      prisma.campaign.count({ where: { status: 'ACTIVE' } }),
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        totalTasksCompleted,
        totalPointsDistributed: totalPointsDistributed._sum.amount || 0,
        activeCampaigns,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/dashboard', adminAuthMiddleware, async (req, res, next) => {
  try {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalUsers,
      totalTasksCompleted,
      totalPointsDistributed,
      totalReferrals,
      activeCampaigns,
      newUsersToday,
      newUsersThisWeek,
      newUsersThisMonth,
      tasksToday,
      pointsToday,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.taskCompletion.count({ where: { status: 'COMPLETED' } }),
      prisma.pointsHistory.aggregate({ _sum: { amount: true }, where: { type: { in: ['EARNED', 'BONUS'] } } }),
      prisma.referral.count(),
      prisma.campaign.count({ where: { status: 'ACTIVE' } }),
      prisma.user.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.user.count({ where: { createdAt: { gte: startOfWeek } } }),
      prisma.user.count({ where: { createdAt: { gte: startOfMonth } } }),
      prisma.taskCompletion.count({ where: { status: 'COMPLETED', completedAt: { gte: startOfDay } } }),
      prisma.pointsHistory.aggregate({
        _sum: { amount: true },
        where: { createdAt: { gte: startOfDay }, type: { in: ['EARNED', 'BONUS'] } },
      }),
    ]);

    const taskTypeDistribution = await prisma.task.groupBy({
      by: ['taskType'],
      _count: { id: true },
    });

    const recentActivity = await prisma.pointsHistory.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { walletAddress: true } },
      },
    });

    res.json({
      success: true,
      data: {
        overview: {
          totalUsers,
          totalTasksCompleted,
          totalPointsDistributed: totalPointsDistributed._sum.amount || 0,
          totalReferrals,
          activeCampaigns,
        },
        growth: {
          newUsersToday,
          newUsersThisWeek,
          newUsersThisMonth,
          tasksToday,
          pointsToday: pointsToday._sum.amount || 0,
        },
        taskTypeDistribution: taskTypeDistribution.map((t) => ({
          type: t.taskType,
          count: t._count.id,
        })),
        recentActivity: recentActivity.map((a) => ({
          id: a.id,
          user: a.user.walletAddress,
          amount: a.amount,
          type: a.type,
          source: a.source,
          description: a.description,
          createdAt: a.createdAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user-growth', adminAuthMiddleware, async (req, res, next) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const result: { date: string; count: number }[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const count = await prisma.user.count({
        where: { createdAt: { gte: date, lt: nextDate } },
      });

      result.push({ date: date.toISOString().split('T')[0], count });
    }

    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

export const statsRoutes = router;
