import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Trophy, Target, Users, Zap } from 'lucide-react';

interface Stats {
  totalUsers: number;
  totalTasksCompleted: number;
  totalPointsDistributed: number;
  activeCampaigns: number;
}

interface Campaign {
  id: number;
  title: string;
  description: string;
  imageUrl?: string;
  taskCount: number;
  isActive: boolean;
}

export default function HomePage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    api.get('/stats/overview').then(res => setStats(res.data.data)).catch(() => {});
    api.get('/campaigns?status=ACTIVE').then(res => setCampaigns(res.data.data)).catch(() => {});
  }, []);

  const statCards = [
    { label: '总用户', value: stats?.totalUsers || 0, icon: Users },
    { label: '已完成任务', value: stats?.totalTasksCompleted || 0, icon: Target },
    { label: '已发放积分', value: stats?.totalPointsDistributed || 0, icon: Zap },
    { label: '进行中的活动', value: stats?.activeCampaigns || 0, icon: Trophy },
  ];

  return (
    <div className="space-y-8">
      <section className="text-center py-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">完成任务，赚取积分</h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-8">
          连接钱包，完成链上和社交任务，邀请好友，赢取丰厚奖励
        </p>
        <div className="flex justify-center space-x-4">
          <Link to="/tasks" className="btn-primary text-lg px-8 py-3">开始任务</Link>
          <Link to="/leaderboard" className="btn-secondary text-lg px-8 py-3">查看排行榜</Link>
        </div>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map(card => (
          <div key={card.label} className="card text-center">
            <card.icon className="w-8 h-8 mx-auto text-primary-600 mb-2" />
            <div className="text-2xl font-bold text-gray-900">{card.value.toLocaleString()}</div>
            <div className="text-sm text-gray-500">{card.label}</div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-6">进行中的活动</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map(campaign => (
            <Link key={campaign.id} to="/tasks" className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-bold text-lg">{campaign.title}</h3>
                <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                  进行中
                </span>
              </div>
              <p className="text-gray-600 text-sm mb-4 line-clamp-2">{campaign.description}</p>
              <div className="flex items-center text-sm text-gray-500">
                <Target className="w-4 h-4 mr-1" />
                {campaign.taskCount} 个任务
              </div>
            </Link>
          ))}
          {campaigns.length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-500">
              暂无进行中的活动
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
