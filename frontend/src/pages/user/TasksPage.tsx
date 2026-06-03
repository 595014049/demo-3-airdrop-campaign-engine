import { useEffect, useState, useCallback, useRef } from "react";
import { useChainId } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";
import api from "../../lib/api";
import {
  CheckCircle,
  Circle,
  Wallet,
  Link2,
  Twitter,
  MessageCircle,
  Share2,
  Star,
  ExternalLink,
} from "lucide-react";
import SwapTaskWidget from "../../components/tasks/SwapTaskWidget";
import TransferTaskWidget from "../../components/tasks/TransferTaskWidget";

interface Task {
  id: number;
  title: string;
  description: string;
  taskType: string;
  points: number;
  config?: string;
  myCompletion: { status: string; pointsEarned: number; proof?: string } | null;
}

const taskIcons: Record<string, React.ReactNode> = {
  WALLET_CONNECT: <Wallet className="w-5 h-5" />,
  CHAIN_ACTION: <Link2 className="w-5 h-5" />,
  SOCIAL_FOLLOW: <Twitter className="w-5 h-5" />,
  SOCIAL_LIKE: <Star className="w-5 h-5" />,
  SOCIAL_RETWEET: <Share2 className="w-5 h-5" />,
  SOCIAL_JOIN: <MessageCircle className="w-5 h-5" />,
  REFERRAL: <Share2 className="w-5 h-5" />,
  CUSTOM: <Star className="w-5 h-5" />,
};

const taskTypeLabels: Record<string, string> = {
  WALLET_CONNECT: "钱包连接",
  CHAIN_ACTION: "链上任务",
  SOCIAL_FOLLOW: "关注社交账号",
  SOCIAL_LIKE: "点赞",
  SOCIAL_RETWEET: "转发",
  SOCIAL_JOIN: "加入社群",
  REFERRAL: "邀请好友",
  CUSTOM: "自定义任务",
};

export default function TasksPage() {
  const chainId = useChainId();
  const { authenticated, user: privyUser } = usePrivy();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState<number | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [txHashInput, setTxHashInput] = useState("");
  const [activeTaskId, setActiveTaskId] = useState<number | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      const hasToken = !!localStorage.getItem("token");
      const endpoint = hasToken ? "/tasks/my-tasks" : "/tasks";
      console.log("[Tasks] Loading tasks from:", endpoint, "hasToken:", hasToken);
      const res = await api.get(endpoint);
      const data = res.data.data;
      console.log("[Tasks] Loaded", data.length, "tasks");
      data.forEach((t: Task) => {
        console.log(`[Tasks] Task ${t.id} (${t.title}): completion=`, t.myCompletion);
      });
      setTasks(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // Privy 认证状态变化时重新加载（可能在 UserLayout 完成登录后拿到 token）
  useEffect(() => {
    if (authenticated) {
      loadTasks();
    }
  }, [authenticated, loadTasks]);

  // 后端认证完成事件：重新加载任务列表
  useEffect(() => {
    const onAuthComplete = () => {
      loadTasks();
    };
    window.addEventListener('auth-complete', onAuthComplete);
    return () => window.removeEventListener('auth-complete', onAuthComplete);
  }, [loadTasks]);

  // 已登录 + 有钱包地址：自动完成钱包连接任务
  const walletAccount = privyUser?.linkedAccounts?.find(
    (a) => a.type === "wallet",
  );
  const walletAddress =
    (walletAccount as any)?.address as string | undefined;

  // 防止重复完成钱包任务
  const completedWalletTask = useRef(false);

  // 切换钱包时重置标记，允许新钱包自动完成连接任务
  const prevWalletRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (walletAddress !== prevWalletRef.current) {
      prevWalletRef.current = walletAddress;
      completedWalletTask.current = false;
    }
  }, [walletAddress]);

  const maybeCompleteWalletTask = useCallback(async () => {
    // 必须同时满足：已认证、有钱包地址、有后端token、有任务列表
    console.log("[WalletTask] Checking conditions:", { authenticated, walletAddress, tasksLength: tasks.length, hasToken: !!localStorage.getItem("token"), completed: completedWalletTask.current });
    if (!authenticated || !walletAddress || tasks.length === 0) {
      console.log("[WalletTask] Skipping: missing auth/wallet/tasks");
      return;
    }
    if (!localStorage.getItem("token")) {
      console.log("[WalletTask] Skipping: no token, will retry when token is available");
      return;
    }
    // 防止重复调用
    if (completedWalletTask.current) {
      console.log("[WalletTask] Skipping: already completed");
      return;
    }
    
    const walletTasks = tasks.filter((t) => t.taskType === "WALLET_CONNECT");
    console.log("[WalletTask] All wallet tasks:", walletTasks.map(t => ({ id: t.id, status: t.myCompletion?.status })));
    const walletTask = tasks.find(
      (t) => t.taskType === "WALLET_CONNECT" && t.myCompletion?.status !== "COMPLETED",
    );
    console.log("[WalletTask] Found wallet task:", walletTask?.id, "status:", walletTask?.myCompletion?.status);
    if (walletTask) {
      console.log("[WalletTask] Completing task...");
      try {
        await completeTask(walletTask.id, { walletAddress });
        completedWalletTask.current = true;
        console.log("[WalletTask] Task completed successfully");
      } catch (err: any) {
        console.error("[WalletTask] Failed to complete task:", err);
        // 如果任务已经由其他请求完成（409），也标记为已处理
        if (err.response?.status === 409) {
          completedWalletTask.current = true;
          console.log("[WalletTask] Task already completed (409), marking as done");
        }
      }
    } else {
      console.log("[WalletTask] No uncompleted WALLET_CONNECT task found");
      completedWalletTask.current = true;
    }
  }, [authenticated, walletAddress, tasks]);

  useEffect(() => {
    maybeCompleteWalletTask();
  }, [maybeCompleteWalletTask]);

  const completeTask = async (taskId: number, proof?: any) => {
    if (!localStorage.getItem("token")) {
      alert("请先在顶部导航栏连接钱包");
      return;
    }
    setCompleting(taskId);
    try {
      await api.post(`/tasks/${taskId}/complete`, {
        proof: proof ? JSON.stringify(proof) : undefined,
      });
      await loadTasks();
      window.dispatchEvent(new Event('user-refresh'));
    } catch (err: any) {
      if (err.response?.status === 409) {
        // 任务已完成，直接刷新状态即可，不需要报错
        await loadTasks();
        window.dispatchEvent(new Event('user-refresh'));
      } else {
        alert(err.response?.data?.error || "任务提交失败");
      }
    } finally {
      setCompleting(null);
      setActiveTaskId(null);
      setTxHashInput("");
    }
  };

  // 链上任务：展开面板
  const handleChainAction = (task: Task) => {
    setActiveTaskId(task.id);
    setTxHashInput("");
  };

  // 提交链上哈希（verify 类型）
  const submitTxHashTask = (task: Task) => {
    if (!txHashInput.trim()) {
      alert("请输入交易哈希 (0x...)");
      return;
    }
    completeTask(task.id, { txHash: txHashInput.trim(), chainId });
  };

  // 社交任务入口
  const handleSocialTask = (task: Task) => {
    const config = task.config ? JSON.parse(task.config) : {};
    if (config.url) {
      window.open(config.url, "_blank", "noopener");
    }
    setActiveTaskId(task.id);
  };

  const filteredTasks =
    filter === "ALL"
      ? tasks
      : tasks.filter((t) => t.taskType === filter);
  const completedCount = tasks.filter(
    (t) => t.myCompletion?.status === "COMPLETED",
  ).length;
  const totalPoints = tasks.reduce(
    (sum, t) => sum + (t.myCompletion?.pointsEarned || 0),
    0,
  );

  if (loading) return <div className="text-center py-12">加载中...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">任务中心</h1>
          <p className="text-gray-500">完成任务赚取积分</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="bg-primary-50 px-4 py-2 rounded-lg">
            <span className="text-primary-700 font-semibold">
              {completedCount}/{tasks.length} 已完成
            </span>
          </div>
          <div className="bg-green-50 px-4 py-2 rounded-lg">
            <span className="text-green-700 font-semibold">
              {totalPoints} 积分
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilter("ALL")}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            filter === "ALL"
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          全部
        </button>
        {Object.entries(taskTypeLabels).map(([type, label]) => (
          <button
            key={type}
            onClick={() => setFilter(type)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === type
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filteredTasks.map((task) => {
          const isCompleted = task.myCompletion?.status === "COMPLETED";
          const config = task.config ? JSON.parse(task.config) : {};
          const isExpanded = activeTaskId === task.id;
          console.log(`[Render] Task ${task.id} isCompleted=${isCompleted}, myCompletion=`, task.myCompletion);

          return (
            <div
              key={task.id}
              className={`card ${isCompleted ? "bg-green-50/50" : ""}`}
            >
              <div className="flex items-start space-x-4">
                <div
                  className={`p-3 rounded-lg ${isCompleted ? "bg-green-100 text-green-600" : "bg-primary-50 text-primary-600"}`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                    taskIcons[task.taskType] || (
                      <Circle className="w-5 h-5" />
                    )
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <h3 className="font-bold">{task.title}</h3>
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                      {taskTypeLabels[task.taskType] || task.taskType}
                    </span>
                  </div>
                  <p className="text-gray-600 text-sm mb-3">
                    {task.description}
                  </p>

                  {/* 链上任务面板 */}
                  {task.taskType === "CHAIN_ACTION" &&
                    !isCompleted &&
                    isExpanded &&
                    (config.actionType === "verify" ? (
                      <div className="mb-3 p-4 bg-gray-900 text-white rounded-lg">
                        <div className="space-y-3">
                          <p className="text-sm">请输入链上交易哈希</p>
                          <input
                            value={txHashInput}
                            onChange={(e) => setTxHashInput(e.target.value)}
                            placeholder="0x..."
                            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 text-sm"
                          />
                          <div className="flex space-x-2">
                            <button
                              onClick={() => submitTxHashTask(task)}
                              disabled={completing === task.id}
                              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
                            >
                              {completing === task.id ? "验证中..." : "提交验证"}
                            </button>
                            <button onClick={() => setActiveTaskId(null)}
                              className="bg-gray-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-700">
                              取消
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : config.actionType === "transfer" ? (
                      <TransferTaskWidget
                        taskId={task.id}
                        points={task.points}
                        chainId={chainId}
                        config={config}
                        onComplete={() => loadTasks()}
                        onCancel={() => setActiveTaskId(null)}
                      />
                    ) : (
                      <SwapTaskWidget key={chainId}
                        taskId={task.id}
                        points={task.points}
                        chainId={chainId}
                        config={config}
                        onComplete={() => loadTasks()}
                        onCancel={() => setActiveTaskId(null)}
                      />
                    ))}

                  {/* 社交任务面板 */}
                  {task.taskType === "SOCIAL_FOLLOW" &&
                    !isCompleted &&
                    isExpanded && (
                      <div className="mb-3 p-4 bg-sky-50 border border-sky-200 rounded-lg">
                        <p className="text-sm text-gray-700 mb-3">
                          请在新打开的页面中关注账号
                        </p>
                        <div className="flex space-x-2">
                          <button
                            onClick={() =>
                              completeTask(task.id, {
                                action: "followed",
                              })
                            }
                            disabled={completing === task.id}
                            className="bg-sky-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-sky-700 disabled:opacity-50"
                          >
                            我已关注，验证任务
                          </button>
                          <button
                            onClick={() => setActiveTaskId(null)}
                            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-300"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}

                  {task.taskType === "SOCIAL_JOIN" &&
                    !isCompleted &&
                    isExpanded && (
                      <div className="mb-3 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                        <p className="text-sm text-gray-700 mb-3">
                          请在新打开的页面中加入社群
                        </p>
                        <div className="flex space-x-2">
                          <button
                            onClick={() =>
                              completeTask(task.id, { action: "joined" })
                            }
                            disabled={completing === task.id}
                            className="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50"
                          >
                            我已加入，验证任务
                          </button>
                          <button
                            onClick={() => setActiveTaskId(null)}
                            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-300"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}

                  {task.taskType === "SOCIAL_RETWEET" &&
                    !isCompleted &&
                    isExpanded && (
                      <div className="mb-3 p-4 bg-sky-50 border border-sky-200 rounded-lg">
                        <p className="text-sm text-gray-700 mb-3">
                          请在新打开的页面中转发推文
                        </p>
                        <div className="flex space-x-2">
                          <button
                            onClick={() =>
                              completeTask(task.id, {
                                action: "retweeted",
                              })
                            }
                            disabled={completing === task.id}
                            className="bg-sky-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-sky-700 disabled:opacity-50"
                          >
                            我已转发，验证任务
                          </button>
                          <button
                            onClick={() => setActiveTaskId(null)}
                            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-300"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}

                  {/* 底部操作栏 */}
                  <div className="flex items-center justify-between">
                    <span className="text-primary-600 font-semibold">
                      +{task.points} 积分
                    </span>
                    {isCompleted ? (
                      <span className="text-green-600 text-sm font-medium">
                        已完成
                      </span>
                    ) : (
                      <div className="flex items-center space-x-2">
                        {config.url && (
                          <a
                            href={config.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-primary-600 hover:text-primary-700 flex items-center space-x-1"
                          >
                            <ExternalLink className="w-4 h-4" />
                            <span>打开链接</span>
                          </a>
                        )}

                        {task.taskType === "WALLET_CONNECT" ? (
                          <span className="text-sm text-gray-500">
                            连接钱包自动完成
                          </span>
                        ) : task.taskType === "CHAIN_ACTION" ? (
                          <button
                            onClick={() => handleChainAction(task)}
                            disabled={
                              completing === task.id || isExpanded
                            }
                            className="btn-primary text-sm"
                          >
                            {isExpanded ? "进行中..." : "开始任务"}
                          </button>
                        ) : task.taskType.startsWith("SOCIAL_") ? (
                          <button
                            onClick={() => handleSocialTask(task)}
                            disabled={
                              completing === task.id || isExpanded
                            }
                            className="btn-primary text-sm"
                          >
                            {isExpanded ? "进行中..." : "开始任务"}
                          </button>
                        ) : (
                          <button
                            onClick={() => completeTask(task.id)}
                            disabled={completing === task.id}
                            className="btn-primary text-sm"
                          >
                            {completing === task.id
                              ? "提交中..."
                              : "完成任务"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {filteredTasks.length === 0 && (
          <div className="text-center py-12 text-gray-500">暂无任务</div>
        )}
      </div>
    </div>
  );
}