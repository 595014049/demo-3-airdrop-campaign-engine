import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Plus, Pencil, Trash2 } from 'lucide-react';

interface Task {
  id: number;
  title: string;
  description: string;
  taskType: string;
  points: number;
  isActive: boolean;
  sortOrder: number;
  campaign: { id: number; title: string };
  completedCount: number;
}

interface Campaign {
  id: number;
  title: string;
}

const taskTypeLabels: Record<string, string> = {
  WALLET_CONNECT: '钱包连接',
  CHAIN_ACTION: '链上任务',
  SOCIAL_FOLLOW: '关注社交账号',
  SOCIAL_LIKE: '点赞',
  SOCIAL_RETWEET: '转发',
  SOCIAL_JOIN: '加入社群',
  REFERRAL: '邀请好友',
  CUSTOM: '自定义任务',
};

export default function AdminTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [formData, setFormData] = useState({
    campaignId: '',
    title: '',
    description: '',
    taskType: 'WALLET_CONNECT',
    points: 10,
    sortOrder: 0,
    config: '',
  });

  useEffect(() => {
    loadTasks();
    loadCampaigns();
  }, []);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tasks');
      setTasks(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadCampaigns = async () => {
    try {
      const res = await api.get('/campaigns');
      setCampaigns(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        campaignId: parseInt(formData.campaignId),
        points: parseInt(String(formData.points)),
        sortOrder: parseInt(String(formData.sortOrder)),
        config: formData.config ? JSON.parse(formData.config) : undefined,
      };
      if (editing) {
        await api.patch(`/tasks/${editing.id}`, payload);
      } else {
        await api.post('/tasks', payload);
      }
      setShowForm(false);
      setEditing(null);
      resetForm();
      loadTasks();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个任务吗？')) return;
    try {
      await api.delete(`/tasks/${id}`);
      loadTasks();
    } catch (err: any) {
      alert(err.response?.data?.error || '删除失败');
    }
  };

  const handleToggleActive = async (task: Task) => {
    try {
      await api.patch(`/tasks/${task.id}`, { isActive: !task.isActive });
      loadTasks();
    } catch (err: any) {
      alert(err.response?.data?.error || '更新失败');
    }
  };

  const resetForm = () => {
    setFormData({
      campaignId: '',
      title: '',
      description: '',
      taskType: 'WALLET_CONNECT',
      points: 10,
      sortOrder: 0,
      config: '',
    });
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setFormData({
      campaignId: String(task.campaign.id),
      title: task.title,
      description: task.description,
      taskType: task.taskType,
      points: task.points,
      sortOrder: task.sortOrder,
      config: '',
    });
    setShowForm(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">任务管理</h1>
        <button
          onClick={() => { setShowForm(true); setEditing(null); resetForm(); }}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>新建任务</span>
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">加载中...</div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">任务</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">类型</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">积分</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">活动</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">完成数</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tasks.map(task => (
                <tr key={task.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="font-medium">{task.title}</div>
                    <div className="text-xs text-gray-500 truncate max-w-xs">{task.description}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                      {taskTypeLabels[task.taskType] || task.taskType}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-primary-600">{task.points}</td>
                  <td className="px-6 py-4 text-sm">{task.campaign.title}</td>
                  <td className="px-6 py-4 text-sm">{task.completedCount}</td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleToggleActive(task)}
                      className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                        task.isActive
                          ? 'bg-green-100 text-green-700 hover:bg-green-200'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {task.isActive ? '启用' : '禁用'}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-2">
                      <button onClick={() => openEdit(task)} className="text-gray-400 hover:text-primary-600">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(task.id)} className="text-gray-400 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {tasks.length === 0 && (
                <tr><td colSpan={7} className="text-center py-8 text-gray-500">暂无任务</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? '编辑任务' : '新建任务'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">所属活动 *</label>
                <select
                  value={formData.campaignId}
                  onChange={e => setFormData({...formData, campaignId: e.target.value})}
                  className="input"
                  required
                >
                  <option value="">选择活动</option>
                  {campaigns.map(c => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">任务名称 *</label>
                <input value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="input" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">任务描述 *</label>
                <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="input h-20" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">任务类型 *</label>
                  <select value={formData.taskType} onChange={e => setFormData({...formData, taskType: e.target.value})} className="input" required>
                    {Object.entries(taskTypeLabels).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">积分奖励 *</label>
                  <input type="number" value={formData.points} onChange={e => setFormData({...formData, points: parseInt(e.target.value) || 0})} className="input" required min={0} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">配置 (JSON)</label>
                <textarea value={formData.config} onChange={e => setFormData({...formData, config: e.target.value})} className="input h-20 font-mono text-sm" placeholder='{"url": "https://...", "target": "..."}' />
              </div>
              <div className="flex space-x-2 pt-2">
                <button type="submit" className="flex-1 btn-primary">{editing ? '保存' : '创建'}</button>
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 btn-secondary">取消</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
