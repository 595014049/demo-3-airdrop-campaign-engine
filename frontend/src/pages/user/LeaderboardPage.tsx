import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Medal } from 'lucide-react';

interface LeaderboardUser {
  rank: number;
  id: number;
  walletAddress: string;
  ensName?: string;
  avatar?: string;
  totalPoints: number;
  completedTasks: number;
}

export default function LeaderboardPage() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    loadLeaderboard();
  }, [page]);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/users/leaderboard?page=${page}&limit=50`);
      setUsers(res.data.data.users);
      setTotalPages(res.data.data.pagination.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  const getRankStyle = (rank: number) => {
    if (rank === 1) return 'bg-yellow-50 border-yellow-200';
    if (rank === 2) return 'bg-gray-50 border-gray-200';
    if (rank === 3) return 'bg-orange-50 border-orange-200';
    return 'bg-white border-gray-100';
  };

  if (loading && users.length === 0) return <div className="text-center py-12">加载中...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-2">积分排行榜</h1>
        <p className="text-gray-500">查看全站用户的积分排名</p>
      </div>

      <div className="space-y-3">
        {users.map(user => (
          <div key={user.id} className={`card flex items-center space-x-4 border ${getRankStyle(user.rank)}`}>
            <div className="w-10 text-center">
              {user.rank <= 3 ? (
                <Medal className={`w-6 h-6 mx-auto ${
                  user.rank === 1 ? 'text-yellow-500' : user.rank === 2 ? 'text-gray-400' : 'text-orange-500'
                }`} />
              ) : (
                <span className="text-lg font-bold text-gray-400">{user.rank}</span>
              )}
            </div>
            <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">
              {user.ensName?.[0]?.toUpperCase() || user.walletAddress[2]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">
                {user.ensName || formatAddress(user.walletAddress)}
              </div>
              <div className="text-sm text-gray-500">{user.completedTasks} 个任务</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-primary-600">{user.totalPoints.toLocaleString()}</div>
              <div className="text-xs text-gray-500">积分</div>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center space-x-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn-secondary disabled:opacity-50"
          >
            上一页
          </button>
          <span className="px-4 py-2">{page} / {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="btn-secondary disabled:opacity-50"
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
