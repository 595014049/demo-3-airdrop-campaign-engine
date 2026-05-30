import { Router } from 'express';
import { adminAuthMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const status = req.query.status as string | undefined;
    const now = new Date();

    const campaigns = await prisma.campaign.findMany({
      where: {
        ...(status && { status }),
      },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: campaigns.map(c => ({
        ...c,
        taskCount: c._count.tasks,
        isActive: c.status === 'ACTIVE' && c.startDate <= now && c.endDate >= now,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const campaignId = parseInt(req.params.id);
    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
      include: {
        tasks: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    res.json({ success: true, data: campaign });
  } catch (error) {
    next(error);
  }
});

// Admin routes
router.post('/', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { title, description, imageUrl, startDate, endDate } = req.body;

    const campaign = await prisma.campaign.create({
      data: {
        title,
        description,
        imageUrl,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        status: 'DRAFT',
      },
    });

    res.status(201).json({ success: true, data: campaign });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const campaignId = parseInt(req.params.id);
    const { title, description, imageUrl, startDate, endDate, status } = req.body;

    const campaign = await prisma.campaign.update({
      where: { id: campaignId },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(imageUrl && { imageUrl }),
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(status && { status }),
      },
    });

    res.json({ success: true, data: campaign });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', adminAuthMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const campaignId = parseInt(req.params.id);
    await prisma.campaign.delete({ where: { id: campaignId } });
    res.json({ success: true, message: 'Campaign deleted' });
  } catch (error) {
    next(error);
  }
});

export const campaignRoutes = router;
