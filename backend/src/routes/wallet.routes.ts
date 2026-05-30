import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const wallets = await prisma.wallet.findMany({
      where: { userId: req.user!.userId },
    });
    res.json({ success: true, data: wallets });
  } catch (error) {
    next(error);
  }
});

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { address, chainId, chainName } = req.body;
    if (!address || !chainId || !chainName) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    const existing = await prisma.wallet.findUnique({
      where: {
        userId_address: {
          userId: req.user!.userId,
          address: address.toLowerCase(),
        },
      },
    });

    if (existing) {
      return res.status(409).json({ success: false, error: 'Wallet already connected' });
    }

    const wallet = await prisma.wallet.create({
      data: {
        userId: req.user!.userId,
        address: address.toLowerCase(),
        chainId,
        chainName,
      },
    });

    res.status(201).json({ success: true, data: wallet });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/primary', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const walletId = parseInt(req.params.id);

    await prisma.wallet.updateMany({
      where: { userId: req.user!.userId },
      data: { isPrimary: false },
    });

    const wallet = await prisma.wallet.update({
      where: { id: walletId },
      data: { isPrimary: true },
    });

    res.json({ success: true, data: wallet });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const walletId = parseInt(req.params.id);
    await prisma.wallet.delete({
      where: { id: walletId },
    });
    res.json({ success: true, message: 'Wallet disconnected' });
  } catch (error) {
    next(error);
  }
});

export const walletRoutes = router;
