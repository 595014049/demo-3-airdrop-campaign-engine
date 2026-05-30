import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { adminAuthMiddleware } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';
import { TaskType } from '@prisma/client';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const campaignId = req.query.campaignId ? parseInt(req.query.campaignId as string) : undefined;
    const taskType = req.query.type as TaskType | undefined;

    const tasks = await prisma.task.findMany({
      where: {
        isActive: true,
        ...(campaignId && { campaignId }),
        ...(taskType && { taskType }),
      },
      include: {
        campaign: {
          select: { id: true, title: true, status: true },
        },
        _count: {
          select: { completions: { where: { status: 'COMPLETED' } } },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    res.json({
      success: true,
      data: tasks.map(t => ({
        ...t,
        completedCount: t._count.completions,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/my-tasks', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { isActive: true },
      include: {
        completions: {
          where: { userId: req.user!.userId },
        },
        campaign: {
          select: { id: true, title: true, status: true },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    res.json({
      success: true,
      data: tasks.map(t => ({
        ...t,
        myCompletion: t.completions[0] || null,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/complete', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const taskId = parseInt(req.params.id);
    const { proof } = req.body;
    const userId = req.user!.userId;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { campaign: true },
    });

    if (!task || !task.isActive) {
      return res.status(404).json({ success: false, error: 'Task not found or inactive' });
    }

    if (task.campaign.status !== 'ACTIVE') {
      return res.status(400).json({ success: false, error: 'Campaign is not active' });
    }

    // 检查是否已存在完成记录（在事务外先检查，减少冲突概率）
    const existing = await prisma.taskCompletion.findUnique({
      where: { userId_taskId: { userId, taskId } },
    });

    if (existing?.status === 'COMPLETED') {
      return res.status(409).json({ success: false, error: 'Task already completed' });
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        // 在事务内再次检查，防止并发问题
        const current = await tx.taskCompletion.findUnique({
          where: { userId_taskId: { userId, taskId } },
        });

        if (current?.status === 'COMPLETED') {
          throw new Error('Task already completed');
        }

        const completion = await tx.taskCompletion.upsert({
          where: { userId_taskId: { userId, taskId } },
          update: {
            status: 'COMPLETED',
            proof,
            pointsEarned: task.points,
            completedAt: new Date(),
          },
          create: {
            userId,
            taskId,
            status: 'COMPLETED',
            proof,
            pointsEarned: task.points,
            completedAt: new Date(),
          },
        });

        await tx.user.update({
          where: { id: userId },
          data: { totalPoints: { increment: task.points } },
        });

        await tx.pointsHistory.create({
          data: {
            userId,
            amount: task.points,
            type: 'EARNED',
            source: 'task',
            sourceId: taskId,
            description: `Completed task: ${task.title}`,
          },
        });

        return completion;
      });

      res.json({ success: true, data: result });
    } catch (error: any) {
      if (error.message === 'Task already completed') {
        return res.status(409).json({ success: false, error: 'Task already completed' });
      }
      // 捕获并发导致的唯一约束冲突（P2002）
      if (error.code === 'P2002') {
        return res.status(409).json({ success: false, error: 'Task already completed' });
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

// Admin routes
router.post('/', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { campaignId, title, description, taskType, points, config, sortOrder } = req.body;

    const task = await prisma.task.create({
      data: {
        campaignId,
        title,
        description,
        taskType,
        points,
        config: config ? JSON.stringify(config) : null,
        sortOrder: sortOrder || 0,
      },
    });

    res.status(201).json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const taskId = parseInt(req.params.id);
    const { title, description, points, isActive, sortOrder, config } = req.body;

    const task = await prisma.task.update({
      where: { id: taskId },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(points !== undefined && { points }),
        ...(isActive !== undefined && { isActive }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(config && { config: JSON.stringify(config) }),
      },
    });

    res.json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const taskId = parseInt(req.params.id);
    await prisma.task.delete({ where: { id: taskId } });
    res.json({ success: true, message: 'Task deleted' });
  } catch (error) {
    next(error);
  }
});

export const taskRoutes = router;
