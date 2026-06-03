import { Outlet, Link, useLocation } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useSignMessage } from "wagmi";
import api from "../lib/api";
import { LogOut, Wallet } from "lucide-react";

interface UserData {
  id: number;
  walletAddress: string;
  ensName?: string;
}

function getShortAddress(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

const walletSourceMap: Record<string, string> = {
  metamask: "MetaMask",
  wallet_connect: "WalletConnect",
  coinbase_wallet: "Coinbase",
  okx_wallet: "OKX",
  detected_wallet: "Wallet",
};

export default function UserLayout() {
  const location = useLocation();
  const {
    ready,
    authenticated,
    user: privyUser,
    login,
    logout: privyLogout,
  } = usePrivy();
  const { signMessageAsync } = useSignMessage();

  const [user, setUser] = useState<UserData | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  // 标记是否正在等待登录完成后触发后端认证
  const pendingAuth = useRef(false);

  // 钱包地址：直接从 Privy linkedAccounts 获取，稳定无延迟
  const walletAccount = privyUser?.linkedAccounts?.find(
    (a): a is any => a.type === "wallet"
  );
  const walletAddress = (walletAccount?.address as string | undefined);

  const walletSource =
    walletSourceMap[(walletAccount as any)?.walletClientType ?? ""] ??
    (walletAccount as any)?.walletClientType ??
    "Wallet";

  // 恢复 localStorage token 中的后端会话
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const refreshUser = () => {
      api
        .get("/users/me")
        .then((res) => setUser(res.data.data))
        .catch(() => localStorage.removeItem("token"));
    };

    refreshUser();
    window.addEventListener('user-refresh', refreshUser);
    return () => window.removeEventListener('user-refresh', refreshUser);
  }, []);

  // Privy 登录完成后自动走后端认证（nonce + sign + verify）
  useEffect(() => {
    if (!pendingAuth.current) return;
    if (!authenticated || !walletAddress) return;

    pendingAuth.current = false;
    doBackendAuth(walletAddress);
  }, [authenticated, walletAddress]);

  // 向后端认证（nonce + sign + verify）
  const doBackendAuth = async (address: string) => {
    if (localStorage.getItem("token")) return;

    setAuthLoading(true);
    try {
      const addr = address.toLowerCase();
      const { data: nonceRes } = await api.post("/users/nonce", {
        walletAddress: addr,
      });
      const message = `Sign this message to authenticate your wallet:\n\n${nonceRes.nonce}`;
      const signature = await signMessageAsync({ message });

      const { data: authRes } = await api.post("/users/auth", {
        walletAddress: addr,
        signature,
        nonce: nonceRes.nonce,
      });

      localStorage.setItem("token", authRes.data.token);
      setUser(authRes.data.user);
      window.dispatchEvent(new CustomEvent('auth-complete'));
    } catch (err: any) {
      console.error("后端认证失败:", err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = () => {
    if (!ready) return;

    // Privy 已有会话（如刷新页面后恢复）→ 直接走后端认证（签名弹窗）
    if (authenticated && walletAddress) {
      doBackendAuth(walletAddress);
      return;
    }

    // 未认证 → 打开 Privy 登录弹窗
    pendingAuth.current = true;
    login();
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setUser(null);
    pendingAuth.current = false;
    privyLogout();
  };

  const navItems = [
    { path: "/", label: "首页" },
    { path: "/tasks", label: "任务中心" },
    { path: "/leaderboard", label: "排行榜" },
    { path: "/referral", label: "邀请好友" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-8">
              <Link to="/" className="text-xl font-bold text-primary-600">
                Campaign Engine
              </Link>
              <div className="hidden md:flex space-x-4">
                {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      location.pathname === item.path
                        ? "bg-primary-50 text-primary-700"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {authLoading ? (
                <div className="flex items-center space-x-2 bg-yellow-50 px-3 py-1.5 rounded-lg">
                  <span className="text-sm text-yellow-700">签名确认中...</span>
                </div>
              ) : user && walletAddress ? (
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2 bg-gray-100 px-3 py-1.5 rounded-lg">
                    <Wallet className="w-4 h-4 text-gray-500" />
                    <span className="text-[10px] font-medium bg-white/60 rounded px-1.5 py-0.5 text-gray-500">
                      {walletSource}
                    </span>
                    <span className="text-sm font-medium text-gray-700">
                      {user.ensName || getShortAddress(walletAddress)}
                    </span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center space-x-1 text-sm text-red-600 hover:text-red-700 font-medium px-2 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
                    title="退出登录"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>退出</span>
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleLogin}
                  disabled={!ready}
                  className="btn-primary disabled:opacity-60"
                >
                  {ready ? "连接钱包" : "加载中…"}
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}