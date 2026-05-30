import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function main() {
  // Create default admin
  const existingAdmin = await prisma.admin.findUnique({
    where: { username: 'admin' },
  });

  if (!existingAdmin) {
    await prisma.admin.create({
      data: {
        username: 'admin',
        password: hashPassword('admin123'),
        role: 'SUPER_ADMIN',
      },
    });
    console.log('Default admin created: admin / admin123');
  }

  // Create sample campaign
  const now = new Date();
  const endDate = new Date(now);
  endDate.setMonth(endDate.getMonth() + 1);

  let campaign = await prisma.campaign.findFirst({
    where: { title: '新手任务活动' },
  });

  if (!campaign) {
    campaign = await prisma.campaign.create({
      data: {
        title: '新手任务活动',
        description: '完成新手任务，赢取积分奖励！包含钱包连接、社交关注和链上交互等任务。',
        imageUrl: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800',
        startDate: now,
        endDate,
        status: 'ACTIVE',
      },
    });
    console.log('Sample campaign created');
  }

  // Create sample tasks
  const taskData = [
    {
      title: '连接钱包',
      description: '连接你的 EVM 钱包到平台',
      taskType: 'WALLET_CONNECT' as const,
      points: 50,
      sortOrder: 1,
      config: null,
    },
    {
      title: '关注 Twitter',
      description: '关注我们的官方 Twitter 账号 @CampaignEngine',
      taskType: 'SOCIAL_FOLLOW' as const,
      points: 30,
      sortOrder: 2,
      config: JSON.stringify({ url: 'https://twitter.com/CampaignEngine', platform: 'twitter' }),
    },
    {
      title: '加入 Discord',
      description: '加入我们的 Discord 社区，参与讨论',
      taskType: 'SOCIAL_JOIN' as const,
      points: 30,
      sortOrder: 3,
      config: JSON.stringify({ url: 'https://discord.gg/campaignengine', platform: 'discord' }),
    },
    {
      title: 'Uniswap Swap 兑换',
      description: '使用 Uniswap Widget 完成任意代币兑换，交易成功后自动获得积分',
      taskType: 'CHAIN_ACTION' as const,
      points: 100,
      sortOrder: 4,
      config: JSON.stringify({ actionType: 'swap', tokenOut: 'USDC', amount: '0.01' }),
    },

    {
      title: '转发推文',
      description: '转发我们的置顶推文',
      taskType: 'SOCIAL_RETWEET' as const,
      points: 20,
      sortOrder: 8,
      config: JSON.stringify({ url: 'https://twitter.com/CampaignEngine/status/1234567890', platform: 'twitter' }),
    },
    {
      title: '邀请好友',
      description: '邀请好友加入并完成任务',
      taskType: 'REFERRAL' as const,
      points: 50,
      sortOrder: 9,
      config: null,
    },
  ];

  for (const task of taskData) {
    const existing = await prisma.task.findFirst({
      where: { title: task.title, campaignId: campaign.id },
    });

    if (!existing) {
      await prisma.task.create({
        data: {
          ...task,
          campaignId: campaign.id,
          isActive: true,
        },
      });
    }
  }
  console.log('Sample tasks created');

  console.log('\nSeed completed!');
  console.log('Admin login: admin / admin123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
