import { useState, useMemo } from "react";
import { useWallets } from "@privy-io/react-auth";
import { parseUnits } from "viem";
import { ChevronDown, X, ExternalLink, Loader2 } from "lucide-react";
import api from "../../lib/api";

interface Props {
  taskId: number;
  points: number;
  chainId: number;
  config: { actionType?: string; recipient?: string };
  onComplete: () => void;
  onCancel: () => void;
}

interface Token {
  symbol: string;
  address: string;
  decimals: number;
  name: string;
}

interface ChainConfig {
  chainId: number;
  name: string;
  nativeToken: Token;
  tokens: Token[];
}

const CHAIN_CONFIGS: ChainConfig[] = [
  {
    chainId: 1,
    name: "Ethereum",
    nativeToken: { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
      { symbol: "USDC", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6, name: "Tether USD" },
    ],
  },
  {
    chainId: 137,
    name: "Polygon",
    nativeToken: { symbol: "MATIC", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "MATIC" },
    tokens: [
      { symbol: "MATIC", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "MATIC" },
      { symbol: "USDC", address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6, name: "Tether USD" },
    ],
  },
  {
    chainId: 42161,
    name: "Arbitrum",
    nativeToken: { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
      { symbol: "USDC", address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6, name: "Tether USD" },
    ],
  },
  {
    chainId: 10,
    name: "Optimism",
    nativeToken: { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
      { symbol: "USDC", address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6, name: "USD Coin" },
    ],
  },
  {
    chainId: 8453,
    name: "Base",
    nativeToken: { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "ETH", address: "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", decimals: 18, name: "Ether" },
      { symbol: "USDC", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6, name: "USD Coin" },
    ],
  },
];

export default function TransferTaskWidget({
  taskId,
  points,
  chainId: defaultChainId,
  config,
  onComplete,
  onCancel,
}: Props) {
  const { wallets } = useWallets();
  const recipient = config.recipient || "";

  const [selectedChainId, setSelectedChainId] = useState(defaultChainId);
  const [showChainSelector, setShowChainSelector] = useState(false);
  const [selectedToken, setSelectedToken] = useState<Token | null>(null);
  const [showTokenSelector, setShowTokenSelector] = useState(false);
  const [amount, setAmount] = useState("");
  const [recipientInput, setRecipientInput] = useState(recipient);
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [step, setStep] = useState<"input" | "confirm" | "success">("input");

  const chainConfig = useMemo(
    () => CHAIN_CONFIGS.find((c) => c.chainId === selectedChainId) || CHAIN_CONFIGS[0],
    [selectedChainId]
  );

  const wallet = useMemo(
    () => wallets.find((w) => w.chainId === `eip155:${selectedChainId}`),
    [wallets, selectedChainId]
  );

  const isNativeToken = selectedToken?.address === "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE";

  const handleTransfer = async () => {
    if (!wallet || !selectedToken || !amount || !recipientInput) {
      setError("请填写所有字段");
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError("请输入有效金额");
      return;
    }

    if (!recipientInput.startsWith("0x") || recipientInput.length !== 42) {
      setError("请输入有效的以太坊地址");
      return;
    }

    setLoading(true);
    setError("");
    setStep("confirm");

    try {
      const provider = await wallet.getEthereumProvider();
      const amountWei = parseUnits(amount, selectedToken.decimals);

      let txHashValue: string;

      if (isNativeToken) {
        txHashValue = await provider.request({
          method: "eth_sendTransaction",
          params: [
            {
              from: wallet.address,
              to: recipientInput,
              value: `0x${amountWei.toString(16)}`,
            },
          ],
        });
      } else {
        txHashValue = await provider.request({
          method: "eth_sendTransaction",
          params: [
            {
              from: wallet.address,
              to: selectedToken.address,
              value: "0x0",
              data: `0xa9059cbb${recipientInput.slice(2).padStart(64, "0")}${amountWei.toString(16).padStart(64, "0")}`,
            },
          ],
        });
      }

      setTxHash(txHashValue);

      await waitForTransaction(provider, txHashValue);

      await api.post(`/tasks/${taskId}/complete`, {
        proof: JSON.stringify({
          txHash: txHashValue,
          chainId: selectedChainId,
          token: selectedToken.symbol,
          amount,
          recipient: recipientInput,
        }),
      });

      setStep("success");
      window.dispatchEvent(new Event('user-refresh'));
      onComplete();
    } catch (err: any) {
      setError(err.message || "转账失败");
      setStep("input");
    } finally {
      setLoading(false);
    }
  };

  const waitForTransaction = async (provider: any, hash: string) => {
    return new Promise<void>((resolve, reject) => {
      const checkReceipt = async () => {
        try {
          const receipt = await provider.request({
            method: "eth_getTransactionReceipt",
            params: [hash],
          });

          if (receipt) {
            if (receipt.status === "0x1") {
              resolve();
            } else {
              reject(new Error("交易失败"));
            }
          } else {
            setTimeout(checkReceipt, 2000);
          }
        } catch (err) {
          reject(err);
        }
      };

      checkReceipt();
    });
  };

  const getExplorerUrl = (txHash: string) => {
    const explorers: Record<number, string> = {
      1: "https://etherscan.io",
      137: "https://polygonscan.com",
      42161: "https://arbiscan.io",
      10: "https://optimistic.etherscan.io",
      8453: "https://basescan.org",
    };
    return `${explorers[selectedChainId] || explorers[1]}/tx/${txHash}`;
  };

  if (step === "success") {
    return (
      <div className="mb-3 p-4 bg-green-50 border border-green-200 rounded-lg">
        <div className="text-center">
          <div className="text-green-600 font-semibold text-lg mb-2">转账成功！</div>
          <div className="text-sm text-gray-600 mb-3">
            获得 {points} 积分
          </div>
          <a
            href={getExplorerUrl(txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center text-blue-600 hover:text-blue-700 text-sm mb-4"
          >
            查看交易 <ExternalLink className="w-3 h-3 ml-1" />
          </a>
          <div>
            <button
              onClick={onCancel}
              className="bg-gray-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-gray-700"
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      <div className="mb-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="text-center">
          <Loader2 className="w-8 h-8 mx-auto text-blue-600 animate-spin mb-3" />
          <div className="text-blue-600 font-semibold mb-1">交易确认中...</div>
          <div className="text-sm text-gray-500 mb-3">
            请在钱包中确认交易
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-3 p-4 bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-semibold text-gray-900">链上转账任务</h3>
        <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-3">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">选择网络</label>
          <div className="relative">
            <button
              onClick={() => setShowChainSelector(!showChainSelector)}
              className="w-full flex items-center justify-between px-3 py-2 bg-white border border-gray-200 rounded-lg text-left hover:bg-gray-50"
            >
              <span>{chainConfig.name}</span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>
            {showChainSelector && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto">
                {CHAIN_CONFIGS.map((chain) => (
                  <button
                    key={chain.chainId}
                    onClick={() => {
                      setSelectedChainId(chain.chainId);
                      setSelectedToken(null);
                      setShowChainSelector(false);
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-gray-50 ${
                      chain.chainId === selectedChainId ? "bg-blue-50 text-blue-600" : ""
                    }`}
                  >
                    {chain.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">选择 Token</label>
          <div className="relative">
            <button
              onClick={() => setShowTokenSelector(!showTokenSelector)}
              className="w-full flex items-center justify-between px-3 py-2 bg-white border border-gray-200 rounded-lg text-left hover:bg-gray-50"
            >
              <span>{selectedToken?.symbol || "选择 Token"}</span>
              <ChevronDown className="w-4 h-4 text-gray-400" />
            </button>
            {showTokenSelector && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto">
                {chainConfig.tokens.map((token) => (
                  <button
                    key={token.address}
                    onClick={() => {
                      setSelectedToken(token);
                      setShowTokenSelector(false);
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-gray-50 ${
                      selectedToken?.address === token.address ? "bg-blue-50 text-blue-600" : ""
                    }`}
                  >
                    <div className="font-medium">{token.symbol}</div>
                    <div className="text-xs text-gray-500">{token.name}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">接收地址</label>
          <input
            type="text"
            value={recipientInput}
            onChange={(e) => setRecipientInput(e.target.value)}
            placeholder="0x..."
            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">转账金额</label>
          <div className="relative">
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              className="w-full px-3 py-2 pr-16 bg-white border border-gray-200 rounded-lg text-sm"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
              {selectedToken?.symbol || ""}
            </span>
          </div>
        </div>

        <div className="flex space-x-2 pt-2">
          <button
            onClick={handleTransfer}
            disabled={loading || !wallet || !selectedToken || !amount || !recipientInput}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "处理中..." : "确认转账"}
          </button>
          <button
            onClick={onCancel}
            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-300"
          >
            取消
          </button>
        </div>

        {!wallet && (
          <div className="text-sm text-amber-600 text-center">
            请先在顶部连接 {chainConfig.name} 网络的钱包
          </div>
        )}
      </div>
    </div>
  );
}
