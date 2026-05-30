import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Users, Target, Zap, Trophy, TrendingUp, Calendar } from 'lucide-react';

interface DashboardStats {
  overview: {
    totalUsers: number;
    totalTasksCompleted: number;
    totalPointsDistributed: number;
    totalReferrals: number;
    activeCampaigns: number;
  };
  growth: {
    newUsersToday: number;
    newUsersThisWeek: number;
    newUsersThisMonth: number;
    tasksToday: number;
    pointsToday: number;
  };
  recentActivity: Array<{
    id: number;
    user: string;
    amount: number;
    type: string;
    source: string;
    description: string;
    createdAt: string;
  }>;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    api.get('/stats/dashboard').then(res => setStats(res.data.data)).catch(console.error);
  }, []);

  if (!stats) return <div className="text-center py-12">加载中...</div>;

  const overviewCards = [
    { label: '总用户', value: stats.overview.totalUsers, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: '已完成任务', value: stats.overview.totalTasksCompleted, icon: Target, color: 'text-green-600', bg: 'bg-green-50' },
    { label: '已发放积分', value: stats.overview.totalPointsDistributed, icon: Zap, color: 'text-yellow-600', bg: 'bg-yellow-50' },
    { label: '总邀请数', value: stats.overview.totalReferrals, icon: Trophy, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: '进行中的活动', value: stats.overview.activeCampaigns, icon: Calendar, color: 'text-pink-600', bg: 'bg-pink-50' },
    { label: '今日新增用户', value: stats.growth.newUsersToday, icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">仪表盘</h1>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {overviewCards.map(card => (
          <div key={card.label} className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{card.label}</p>
                <p className="text-2xl font-bold mt-1">{card.value.toLocaleString()}</p>
              </div>
              <div className={`p-3 rounded-lg ${card.bg}`}>
                <card.icon className={`w-6 h-6 ${card.color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="font-bold text-lg mb-4">增长数据</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">本周新增用户</span>
              <span className="font-bold text-lg">{stats.growth.newUsersThisWeek}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">本月新增用户</span>
              <span className="font-bold text-lg">{stats.growth.newUsersThisMonth}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">今日完成任务</span>
              <span className="font-bold text-lg">{stats.growth.tasksToday}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">今日发放积分</span>
              <span className="font-bold text-lg text-primary-600">{stats.growth.pointsToday}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="font-bold text-lg mb-4">最近活动</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {stats.recentActivity.map(activity => (
              <div key={activity.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">
                    {activity.user.slice(0, 6)}...{activity.user.slice(-4)}
                  </div>
                  <div className="text-xs text-gray-500">{activity.description}</div>
                </div>
                <div className="text-sm font-semibold text-green-600 ml-4">
                  +{activity.amount}
                </div>
              </div>
            ))}
            {stats.recentActivity.length === 0 && (
              <div className="text-center text-gray-500 py-8">暂无活动</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
