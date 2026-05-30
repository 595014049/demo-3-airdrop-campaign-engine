import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Copy, Share2, Users } from 'lucide-react';

interface ReferralData {
  code: string;
  totalReferrals: number;
  totalPointsFromReferrals: number;
  referrals: Array<{
    referee: { walletAddress: string; createdAt: string };
    pointsEarned: number;
    createdAt: string;
  }>;
}

export default function ReferralPage() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [copied, setCopied] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);

  useEffect(() => {
    loadReferralData();
  }, []);

  const loadReferralData = async () => {
    try {
      const res = await api.get('/referrals/my-code');
      setData(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const copyCode = () => {
    if (!data) return;
    navigator.clipboard.writeText(data.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareUrl = () => {
    if (!data) return;
    const url = `${window.location.origin}?ref=${data.code}`;
    navigator.clipboard.writeText(url);
    alert('邀请链接已复制');
  };

  const claimReferral = async () => {
    if (!inputCode.trim()) return;
    setClaimLoading(true);
    try {
      await api.post('/referrals/claim', { code: inputCode.trim() });
      alert('邀请码兑换成功！');
      setInputCode('');
      loadReferralData();
    } catch (err: any) {
      alert(err.response?.data?.error || '兑换失败');
    } finally {
      setClaimLoading(false);
    }
  };

  if (!data) return <div className="text-center py-12">加载中...</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-2">邀请好友</h1>
        <p className="text-gray-500">邀请好友加入，双方均可获得积分奖励</p>
      </div>

      <div className="card bg-gradient-to-br from-primary-50 to-primary-100 border-primary-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">我的邀请码</h2>
          <Share2 className="w-5 h-5 text-primary-600" />
        </div>
        <div className="bg-white rounded-lg p-4 flex items-center justify-between mb-4">
          <span className="text-2xl font-mono font-bold text-primary-700 tracking-wider">{data.code}</span>
          <button onClick={copyCode} className="btn-secondary text-sm flex items-center space-x-1">
            <Copy className="w-4 h-4" />
            <span>{copied ? '已复制' : '复制'}</span>
          </button>
        </div>
        <button onClick={shareUrl} className="w-full btn-primary">
          复制邀请链接
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card text-center">
          <Users className="w-8 h-8 mx-auto text-primary-600 mb-2" />
          <div className="text-2xl font-bold">{data.totalReferrals}</div>
          <div className="text-sm text-gray-500">已邀请好友</div>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-primary-600">{data.totalPointsFromReferrals}</div>
          <div className="text-sm text-gray-500">邀请获得积分</div>
        </div>
      </div>

      <div className="card">
        <h2 className="font-bold text-lg mb-4">兑换邀请码</h2>
        <div className="flex space-x-2">
          <input
            type="text"
            value={inputCode}
            onChange={e => setInputCode(e.target.value)}
            placeholder="输入好友的邀请码"
            className="input flex-1"
          />
          <button
            onClick={claimReferral}
            disabled={claimLoading || !inputCode.trim()}
            className="btn-primary disabled:opacity-50"
          >
            {claimLoading ? '兑换中...' : '兑换'}
          </button>
        </div>
      </div>

      {data.referrals.length > 0 && (
        <div className="card">
          <h2 className="font-bold text-lg mb-4">邀请记录</h2>
          <div className="space-y-3">
            {data.referrals.map((ref, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div>
                  <div className="font-medium">{ref.referee.walletAddress.slice(0, 6)}...{ref.referee.walletAddress.slice(-4)}</div>
                  <div className="text-sm text-gray-500">{new Date(ref.createdAt).toLocaleDateString()}</div>
                </div>
                <div className="text-green-600 font-semibold">+{ref.pointsEarned}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
