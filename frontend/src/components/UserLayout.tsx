import { Outlet, Link, useLocation } from "react-router-dom";
import { useEffect, useState, useRef, useCallback } from "react";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import api from "../lib/api";
import { LogOut, Wallet } from "lucide-react";

interface UserData {
  id: number;
  walletAddress: string;
  totalPoints: number;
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
    connectWallet,
    logout: privyLogout,
  } = usePrivy();
  const { wallets } = useWallets();

  const [user, setUser] = useState<UserData | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const pendingLogin = useRef(false);

  // 从多个来源获取钱包地址（按优先级）
  const walletFromLinked = privyUser?.linkedAccounts?.find(
    (a): a is any => a.type === "wallet"
  );
  const walletFromWallets = wallets[0];
  const walletFromBackend = user?.walletAddress;

  // 优先使用 linkedAccounts，其次 wallets 数组，最后后端数据
  const walletAddress =
    (walletFromLinked?.address as string | undefined) ||
    walletFromWallets?.address ||
    walletFromBackend;

  const walletSource =
    walletSourceMap[(walletFromLinked as any)?.walletClientType ?? ""] ??
    (walletFromLinked as any)?.walletClientType ??
    walletFromWallets?.walletClientType ??
    "Wallet";

  // 追踪钱包地址变化，切换钱包时自动刷新页面
  const previousWalletAddress = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!walletAddress) {
      previousWalletAddress.current = walletAddress;
      return;
    }

    // 首次获取钱包地址，记录但不处理
    if (!previousWalletAddress.current) {
      previousWalletAddress.current = walletAddress;
      return;
    }

    // 钱包地址发生变化，清除旧 token 并刷新页面
    if (previousWalletAddress.current.toLowerCase() !== walletAddress.toLowerCase()) {
      console.log("[Auth] Wallet changed from", previousWalletAddress.current, "to", walletAddress, "reloading...");
      localStorage.removeItem("token");
      previousWalletAddress.current = walletAddress;
      window.location.reload();
    }
  }, [walletAddress]);

  // 向后端认证（nonce + sign + verify）
  const doBackendAuth = useCallback(
    async (address: string) => {
      console.log("[Auth] doBackendAuth called with:", address);
      if (localStorage.getItem("token")) {
        console.log("[Auth] Already have token, skipping auth");
        return;
      }

      setAuthLoading(true);
      try {
        const addr = address.toLowerCase();
        console.log("[Auth] Requesting nonce...");
        const { data: nonceRes } = await api.post("/users/nonce", {
          walletAddress: addr,
        });
        console.log("[Auth] Nonce received, requesting signature...");
        const message = `Sign this message to authenticate your wallet:\n\n${nonceRes.nonce}`;

        // 使用 personal_sign 签名（优先使用 Privy user 中的钱包）
        let signature = "";
        const wallet = wallets.find((w) => w.address.toLowerCase() === addr);

        if (wallet) {
          const ethProvider = await wallet.getEthereumProvider();
          signature = await ethProvider.request({
            method: "personal_sign",
            params: [message, address],
          });
        } else {
          // 等待钱包准备好后重试
          for (let i = 0; i < 10; i++) {
            await new Promise(resolve => setTimeout(resolve, 500));
            const foundWallet = wallets.find((w) => w.address.toLowerCase() === addr);
            if (foundWallet) {
              const ethProvider = await foundWallet.getEthereumProvider();
              signature = await ethProvider.request({
                method: "personal_sign",
                params: [message, address],
              });
              break;
            }
          }
          if (!signature) {
            throw new Error("Wallet not ready, please try again");
          }
        }
        console.log("[Auth] Signature received, verifying with backend...");

        const { data: authRes } = await api.post("/users/auth", {
          walletAddress: addr,
          signature,
          nonce: nonceRes.nonce,
        });
        console.log("[Auth] Backend verified, token received");

        localStorage.setItem("token", authRes.data.token);
        setUser(authRes.data.user);
        console.log("[Auth] User state updated");
      } catch (err: any) {
        console.error("后端认证失败:", err);
      } finally {
        setAuthLoading(false);
      }
    },
    [wallets],
  );

  // 恢复 localStorage token 中的后端会话
  useEffect(() => {
    const token = localStorage.getItem("token");
    console.log("[Auth] refreshUser effect, token exists:", !!token);

    if (!token) return;

    const refreshUser = () => {
      console.log("[Auth] Calling /users/me to refresh user...");
      api
        .get("/users/me")
        .then((res) => {
          console.log("[Auth] /users/me success:", res.data.data);
          setUser(res.data.data);
        })
        .catch((err) => {
          console.error("[Auth] /users/me failed:", err);
          localStorage.removeItem("token");
        });
    };

    refreshUser();

    // 监听任务完成事件，刷新用户信息
    window.addEventListener('user-refresh', refreshUser);

    return () => {
      window.removeEventListener('user-refresh', refreshUser);
    };
  }, []);

  // 页面加载时：如果 Privy 已恢复会话，不自动触发签名
  // 只在用户点击"连接钱包"按钮时才签名
  useEffect(() => {
    console.log("[Auth] Effect triggered:", { ready, authenticated, walletAddress, hasToken: !!localStorage.getItem("token") });
    // 不再自动触发签名，避免每次刷新都弹出签名请求
  }, [ready, authenticated, walletAddress]);

  // 仅在用户点击"连接钱包"按钮后，Privy 认证完成时触发后端认证
  useEffect(() => {
    if (!pendingLogin.current) return;
    if (!authenticated || !walletAddress) return;

    pendingLogin.current = false;
    doBackendAuth(walletAddress);
  }, [authenticated, walletAddress, doBackendAuth]);

  const handleLogin = () => {
    if (!ready) return;

    // Privy 已认证且有钱包 → 直接走后端认证
    if (authenticated && walletAddress) {
      doBackendAuth(walletAddress);
      return;
    }

    // Privy 已认证但无钱包 → 打开连接钱包弹窗
    if (authenticated && !walletAddress) {
      pendingLogin.current = true;
      connectWallet();
      return;
    }

    // 未认证 → 打开 Privy 登录弹窗，等待认证完成后触发后端认证
    pendingLogin.current = true;
    login();
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setUser(null);
    pendingLogin.current = false;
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
              {user && (
                <div className="hidden sm:flex items-center space-x-2 bg-primary-50 px-3 py-1.5 rounded-lg">
                  <span className="text-primary-700 font-semibold">
                    {user.totalPoints} 积分
                  </span>
                </div>
              )}

              {authLoading ? (
                <div className="flex items-center space-x-2 bg-yellow-50 px-3 py-1.5 rounded-lg">
                  <span className="text-sm text-yellow-700">签名确认中...</span>
                </div>
              ) : user ? (
                <div className="flex items-center space-x-3">
                  {walletAddress ? (
                    <div className="flex items-center space-x-2 bg-gray-100 px-3 py-1.5 rounded-lg">
                      <Wallet className="w-4 h-4 text-gray-500" />
                      <span className="text-[10px] font-medium bg-white/60 rounded px-1.5 py-0.5 text-gray-500">
                        {walletSource}
                      </span>
                      <span className="text-sm font-medium text-gray-700">
                        {user.ensName || getShortAddress(walletAddress)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-2 bg-gray-100 px-3 py-1.5 rounded-lg">
                      <span className="text-sm text-gray-500">钱包连接中...</span>
                    </div>
                  )}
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