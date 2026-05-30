import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Plus, Pencil, Trash2, Calendar, CheckCircle, XCircle, PauseCircle } from 'lucide-react';

interface Campaign {
  id: number;
  title: string;
  description: string;
  imageUrl?: string;
  startDate: string;
  endDate: string;
  status: string;
  taskCount: number;
  isActive: boolean;
}

export default function AdminCampaigns() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    imageUrl: '',
    startDate: '',
    endDate: '',
  });

  useEffect(() => {
    loadCampaigns();
  }, []);

  const loadCampaigns = async () => {
    setLoading(true);
    try {
      const res = await api.get('/campaigns');
      setCampaigns(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/campaigns/${editing.id}`, formData);
      } else {
        await api.post('/campaigns', formData);
      }
      setShowForm(false);
      setEditing(null);
      resetForm();
      loadCampaigns();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个活动吗？')) return;
    try {
      await api.delete(`/campaigns/${id}`);
      loadCampaigns();
    } catch (err: any) {
      alert(err.response?.data?.error || '删除失败');
    }
  };

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await api.patch(`/campaigns/${id}`, { status });
      loadCampaigns();
    } catch (err: any) {
      alert(err.response?.data?.error || '更新失败');
    }
  };

  const resetForm = () => {
    setFormData({ title: '', description: '', imageUrl: '', startDate: '', endDate: '' });
  };

  const openEdit = (campaign: Campaign) => {
    setEditing(campaign);
    setFormData({
      title: campaign.title,
      description: campaign.description,
      imageUrl: campaign.imageUrl || '',
      startDate: campaign.startDate.slice(0, 16),
      endDate: campaign.endDate.slice(0, 16),
    });
    setShowForm(true);
  };

  const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
    DRAFT: { label: '草稿', color: 'bg-gray-100 text-gray-600', icon: <PauseCircle className="w-4 h-4" /> },
    ACTIVE: { label: '进行中', color: 'bg-green-100 text-green-700', icon: <CheckCircle className="w-4 h-4" /> },
    PAUSED: { label: '已暂停', color: 'bg-yellow-100 text-yellow-700', icon: <PauseCircle className="w-4 h-4" /> },
    ENDED: { label: '已结束', color: 'bg-red-100 text-red-700', icon: <XCircle className="w-4 h-4" /> },
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">活动管理</h1>
        <button
          onClick={() => { setShowForm(true); setEditing(null); resetForm(); }}
          className="btn-primary flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>新建活动</span>
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">加载中...</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map(campaign => {
            const status = statusConfig[campaign.status] || statusConfig.DRAFT;
            return (
              <div key={campaign.id} className="card">
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-bold text-lg">{campaign.title}</h3>
                  <span className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                    {status.icon}
                    <span>{status.label}</span>
                  </span>
                </div>
                <p className="text-gray-600 text-sm mb-4 line-clamp-2">{campaign.description}</p>
                <div className="flex items-center text-sm text-gray-500 mb-4">
                  <Calendar className="w-4 h-4 mr-1" />
                  {new Date(campaign.startDate).toLocaleDateString()} - {new Date(campaign.endDate).toLocaleDateString()}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">{campaign.taskCount} 个任务</span>
                  <div className="flex items-center space-x-2">
                    {campaign.status === 'DRAFT' && (
                      <button
                        onClick={() => handleStatusChange(campaign.id, 'ACTIVE')}
                        className="text-sm text-green-600 hover:text-green-700 font-medium"
                      >
                        启动
                      </button>
                    )}
                    {campaign.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleStatusChange(campaign.id, 'PAUSED')}
                        className="text-sm text-yellow-600 hover:text-yellow-700 font-medium"
                      >
                        暂停
                      </button>
                    )}
                    {campaign.status === 'PAUSED' && (
                      <button
                        onClick={() => handleStatusChange(campaign.id, 'ACTIVE')}
                        className="text-sm text-green-600 hover:text-green-700 font-medium"
                      >
                        恢复
                      </button>
                    )}
                    <button onClick={() => openEdit(campaign)} className="text-gray-400 hover:text-primary-600">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(campaign.id)} className="text-gray-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {campaigns.length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-500">暂无活动</div>
          )}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-xl p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? '编辑活动' : '新建活动'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">活动名称 *</label>
                <input value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="input" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">活动描述 *</label>
                <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="input h-24" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">图片 URL</label>
                <input value={formData.imageUrl} onChange={e => setFormData({...formData, imageUrl: e.target.value})} className="input" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">开始时间 *</label>
                  <input type="datetime-local" value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})} className="input" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">结束时间 *</label>
                  <input type="datetime-local" value={formData.endDate} onChange={e => setFormData({...formData, endDate: e.target.value})} className="input" required />
                </div>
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
