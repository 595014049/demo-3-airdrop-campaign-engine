import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

interface User {
  id: number;
  walletAddress: string;
  ensName?: string;
  totalPoints: number;
  createdAt: string;
  completedTasks: number;
  referralsCount: number;
  wallets: Array<{ address: string; chainName: string }>;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [pointsAmount, setPointsAmount] = useState('');
  const [pointsReason, setPointsReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    loadUsers();
  }, [page, search]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (search) params.set('search', search);
      const res = await api.get(`/admin/users?${params}`);
      setUsers(res.data.data.users);
      setTotalPages(res.data.data.pagination.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const adjustPoints = async () => {
    if (!selectedUser || !pointsAmount) return;
    setAdjusting(true);
    try {
      await api.patch(`/admin/users/${selectedUser.id}/points`, {
        amount: parseInt(pointsAmount),
        reason: pointsReason,
      });
      setSelectedUser(null);
      setPointsAmount('');
      setPointsReason('');
      loadUsers();
    } catch (err: any) {
      alert(err.response?.data?.error || '调整失败');
    } finally {
      setAdjusting(false);
    }
  };

  const formatAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">用户管理</h1>
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="搜索钱包地址或ENS"
            className="input pl-10 w-64"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">用户</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">钱包</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">积分</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">任务/邀请</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">注册时间</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={6} className="text-center py-8">加载中...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-8 text-gray-500">暂无用户</td></tr>
            ) : (
              users.map(user => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="font-medium">{user.ensName || formatAddress(user.walletAddress)}</div>
                    {user.ensName && <div className="text-xs text-gray-500">{formatAddress(user.walletAddress)}</div>}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {user.wallets.map((w, i) => (
                        <span key={i} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                          {w.chainName}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-bold text-primary-600">{user.totalPoints.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {user.completedTasks} / {user.referralsCount}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => setSelectedUser(user)}
                      className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                    >
                      调整积分
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center items-center space-x-4">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm">第 {page} / {totalPages} 页</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedUser(null)}>
          <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">调整积分 - {formatAddress(selectedUser.walletAddress)}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">积分数值（正数为增加，负数为扣除）</label>
                <input
                  type="number"
                  value={pointsAmount}
                  onChange={e => setPointsAmount(e.target.value)}
                  className="input"
                  placeholder="例如：100 或 -50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">原因</label>
                <input
                  type="text"
                  value={pointsReason}
                  onChange={e => setPointsReason(e.target.value)}
                  className="input"
                  placeholder="调整原因"
                />
              </div>
              <div className="flex space-x-2">
                <button onClick={adjustPoints} disabled={adjusting} className="flex-1 btn-primary">
                  {adjusting ? '处理中...' : '确认调整'}
                </button>
                <button onClick={() => setSelectedUser(null)} className="flex-1 btn-secondary">取消</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
