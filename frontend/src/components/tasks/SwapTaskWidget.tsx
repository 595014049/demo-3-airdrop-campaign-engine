import { useState, useMemo, useEffect } from "react";
import { useAccount, useBalance, useReadContract, useWriteContract, useSwitchChain, useWaitForTransactionReceipt } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";
import { parseUnits, formatUnits } from "viem";
import { ChevronDown, ArrowDownUp, Search, X, ExternalLink } from "lucide-react";
import api from "../../lib/api";

// ─── Types ───
interface Props {
  taskId: number;
  points: number;
  chainId: number;
  config: { actionType?: string; tokenOut?: string; amount?: string };
  onComplete: (proof: any) => void;
  onCancel: () => void;
}

interface Token {
  symbol: string;
  address: string;
  decimals: number;
  name: string;
}

interface ChainConfig {
  nativeToken: Token;
  tokens: Token[];
}

// ─── Multi-Chain Token Config ───
const CHAIN_CONFIGS: Record<number, ChainConfig> = {
  // ── Ethereum Mainnet ──
  1: {
    nativeToken: { symbol: "ETH", address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "USDC", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6, name: "Tether USD" },
      { symbol: "DAI", address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "WBTC", address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", decimals: 8, name: "Wrapped BTC" },
      { symbol: "LINK", address: "0x514910771AF9Ca656af840dff83E8264EcF986CA", decimals: 18, name: "ChainLink" },
      { symbol: "UNI", address: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984", decimals: 18, name: "Uniswap" },
      { symbol: "AAVE", address: "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9", decimals: 18, name: "Aave" },
      { symbol: "PEPE", address: "0x6982508145454Ce325dDbE47a25d4ec3d2311933", decimals: 18, name: "Pepe" },
      { symbol: "SHIB", address: "0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE", decimals: 18, name: "Shiba Inu" },
      { symbol: "CRV", address: "0xD533a949740bb3306d119CC777fa900bA034cd52", decimals: 18, name: "Curve DAO" },
      { symbol: "MKR", address: "0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2", decimals: 18, name: "Maker" },
      { symbol: "LDO", address: "0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32", decimals: 18, name: "Lido DAO" },
    ],
  },
  // ── Polygon ──
  137: {
    nativeToken: { symbol: "POL", address: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270", decimals: 18, name: "Polygon Ecosystem Token" },
    tokens: [
      { symbol: "USDC", address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6, name: "Tether USD" },
      { symbol: "DAI", address: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "WETH", address: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", decimals: 18, name: "Wrapped Ether" },
      { symbol: "WBTC", address: "0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6", decimals: 8, name: "Wrapped BTC" },
      { symbol: "LINK", address: "0x53E0bca35eC356BD5ddDFebbD1Fc0fD03FaBad39", decimals: 18, name: "ChainLink" },
      { symbol: "UNI", address: "0xb33EaAd8d922B1083446DC23f610c2567fB5180f", decimals: 18, name: "Uniswap" },
      { symbol: "AAVE", address: "0xD6DF932A45C0f255f85145f286eA0b292B21C90B", decimals: 18, name: "Aave" },
      { symbol: "CRV", address: "0x172370d5Cd63279eFa6d502DAB29171933a610AF", decimals: 18, name: "Curve DAO" },
    ],
  },
  // ── Arbitrum ──
  42161: {
    nativeToken: { symbol: "ETH", address: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "USDC", address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6, name: "Tether USD" },
      { symbol: "DAI", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "WBTC", address: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", decimals: 8, name: "Wrapped BTC" },
      { symbol: "LINK", address: "0xf97f4df75117a78c1A5a0DBb814Af92458539FB4", decimals: 18, name: "ChainLink" },
      { symbol: "UNI", address: "0xFa7F8980b0f1E64A2062791cc3b0871572f1F7f0", decimals: 18, name: "Uniswap" },
      { symbol: "ARB", address: "0x912CE59144191C1204E64559FE8253a0e49E6548", decimals: 18, name: "Arbitrum" },
    ],
  },
  // ── Optimism ──
  10: {
    nativeToken: { symbol: "ETH", address: "0x4200000000000000000000000000000000000006", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "USDC", address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6, name: "Tether USD" },
      { symbol: "DAI", address: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "WBTC", address: "0x68f180fcCe6836688e9084f035309E29Bf0A2095", decimals: 8, name: "Wrapped BTC" },
      { symbol: "LINK", address: "0x350a791Bfc2C21F9Ed5d10980Dad2e2638ffa7f6", decimals: 18, name: "ChainLink" },
      { symbol: "UNI", address: "0x6fd9d7AD17242c41f7131d257212c54A0e816691", decimals: 18, name: "Uniswap" },
      { symbol: "OP", address: "0x4200000000000000000000000000000000000042", decimals: 18, name: "Optimism" },
    ],
  },
  // ── Base ──
  8453: {
    nativeToken: { symbol: "ETH", address: "0x4200000000000000000000000000000000000006", decimals: 18, name: "Ether" },
    tokens: [
      { symbol: "USDC", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6, name: "USD Coin" },
      { symbol: "DAI", address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "AERO", address: "0x940181a94A35A4569E4529A3CDfB74e38FD98631", decimals: 18, name: "Aerodrome" },
      { symbol: "DEGEN", address: "0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed", decimals: 18, name: "Degen" },
    ],
  },
  // ── BNB Chain ──
  56: {
    nativeToken: { symbol: "BNB", address: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", decimals: 18, name: "BNB" },
    tokens: [
      { symbol: "USDC", address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18, name: "USD Coin" },
      { symbol: "USDT", address: "0x55d398326f99059fF775485246999027B3197955", decimals: 18, name: "Tether USD" },
      { symbol: "DAI", address: "0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "BTCB", address: "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", decimals: 18, name: "BTCB" },
      { symbol: "ETH", address: "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", decimals: 18, name: "Ethereum" },
      { symbol: "CAKE", address: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82", decimals: 18, name: "PancakeSwap" },
    ],
  },
  // ── Avalanche ──
  43114: {
    nativeToken: { symbol: "AVAX", address: "0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7", decimals: 18, name: "Avalanche" },
    tokens: [
      { symbol: "USDC", address: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E", decimals: 6, name: "USD Coin" },
      { symbol: "USDT", address: "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7", decimals: 6, name: "Tether USD" },
      { symbol: "DAI", address: "0xd586E7F844cEa2F87f50152665BCbc2C279D8d70", decimals: 18, name: "Dai Stablecoin" },
      { symbol: "WETH", address: "0x49D5c2BdFfac6CE2BFdB6640F4F80f226bc10bAB", decimals: 18, name: "Wrapped Ether" },
      { symbol: "WBTC", address: "0x50b7545627a5162F82A992c33b87aDc75187B218", decimals: 8, name: "Wrapped BTC" },
      { symbol: "LINK", address: "0x5947BB275c521040051D82396192181b413227A3", decimals: 18, name: "ChainLink" },
    ],
  },
};

// ─── Chain Display Info ───
const CHAIN_INFO: Record<number, { name: string }> = {
  1: { name: "Ethereum" },
  137: { name: "Polygon" },
  42161: { name: "Arbitrum" },
  10: { name: "Optimism" },
  8453: { name: "Base" },
  56: { name: "BNB Chain" },
  43114: { name: "Avalanche" },
};

// ─── Block Explorers ───
const CHAIN_EXPLORERS: Record<number, string> = {
  1: "https://etherscan.io/tx/",
  137: "https://polygonscan.com/tx/",
  42161: "https://arbiscan.io/tx/",
  10: "https://optimistic.etherscan.io/tx/",
  8453: "https://basescan.org/tx/",
  56: "https://bscscan.com/tx/",
  43114: "https://snowtrace.io/tx/",
};

// ─── Uniswap V3 Constants (same address on all supported chains via CREATE2) ───
const SWAP_ROUTER = "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45";
const QUOTER = "0x61fFE014bA17989E743c5F6cB21bF9697530B21e";

const ERC20_ABI = [
  { inputs: [{ name: "owner", type: "address" }], name: "balanceOf", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], name: "approve", outputs: [{ name: "", type: "bool" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], name: "allowance", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const QUOTER_ABI = [
  {
    inputs: [{
      components: [
        { name: "tokenIn", type: "address" },
        { name: "tokenOut", type: "address" },
        { name: "amountIn", type: "uint256" },
        { name: "fee", type: "uint24" },
        { name: "sqrtPriceLimitX96", type: "uint160" },
      ],
      name: "params",
      type: "tuple",
    }],
    name: "quoteExactInputSingle",
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "sqrtPriceX96After", type: "uint160" },
      { name: "initializedTicksCrossed", type: "uint32" },
      { name: "gasEstimate", type: "uint256" },
    ],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

const SWAP_ROUTER_ABI = [
  {
    inputs: [{
      components: [
        { name: "tokenIn", type: "address" },
        { name: "tokenOut", type: "address" },
        { name: "fee", type: "uint24" },
        { name: "recipient", type: "address" },
        { name: "amountIn", type: "uint256" },
        { name: "amountOutMinimum", type: "uint256" },
        { name: "sqrtPriceLimitX96", type: "uint160" },
      ],
      name: "params",
      type: "tuple",
    }],
    name: "exactInputSingle",
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "payable",
    type: "function",
  },
] as const;

// ─── Helpers ───
function getFeeTier(tA: Token, tB: Token): number {
  const stables = new Set(["USDC", "USDT", "DAI"]);
  if (stables.has(tA.symbol) && stables.has(tB.symbol)) return 500;
  return 3000;
}

// ─── Token Selector Modal ───
function TokenPicker({
  tokens,
  selected,
  onSelect,
  onClose,
  exclude,
}: {
  tokens: Token[];
  selected: Token | null;
  onSelect: (t: Token) => void;
  onClose: () => void;
  exclude?: Token | null;
}) {
  const [q, setQ] = useState("");
  const filtered = tokens.filter(
    (t) =>
      (!exclude || t.symbol !== exclude.symbol) &&
      (q === "" || t.symbol.toLowerCase().includes(q.toLowerCase()) || t.name.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-sm mx-4 p-4 max-h-[60vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-lg">选择代币</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="relative mb-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜索名称或符号"
            className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500"
            autoFocus
          />
        </div>
        <div className="overflow-y-auto flex-1 -mx-4 px-4">
          {filtered.map((t) => (
            <button
              key={t.symbol}
              onClick={() => { onSelect(t); onClose(); }}
              className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-left hover:bg-gray-50 ${
                selected?.symbol === t.symbol ? "bg-primary-50 text-primary-700" : ""
              }`}
            >
              <div>
                <div className="font-medium">{t.symbol}</div>
                <div className="text-xs text-gray-500">{t.name}</div>
              </div>
            </button>
          ))}
          {filtered.length === 0 && <div className="text-center py-6 text-gray-400">未找到代币</div>}
        </div>
      </div>
    </div>
  );
}

// ─── Chain Selector Modal ───
function ChainPicker({
  chains,
  currentChainId,
  onSelect,
  onClose,
  switching,
}: {
  chains: [number, { name: string }][];
  currentChainId: number;
  onSelect: (chainId: number) => void;
  onClose: () => void;
  switching: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-sm mx-4 p-4 max-h-[60vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-lg">选择网络</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto -mx-4 px-4 space-y-1">
          {chains.map(([id, info]) => (
            <button
              key={id}
              onClick={() => { if (!switching) onSelect(Number(id)); }}
              disabled={switching || id === currentChainId}
              className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-left transition ${
                id === currentChainId
                  ? "bg-primary-50 text-primary-700 font-semibold"
                  : "hover:bg-gray-50"
              } disabled:opacity-50`}
            >
              <span>{info.name}</span>
              {id === currentChainId && <span className="text-xs text-primary-500">当前</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───
export default function SwapTaskWidget({ taskId, points, chainId, config, onComplete, onCancel }: Props) {
  const { address: wagmiAddress } = useAccount();
  const { user: privyUser } = usePrivy();
  const walletAccount = privyUser?.linkedAccounts?.find((a): a is any => a.type === "wallet");
  const privyAddress = walletAccount?.address as `0x${string}` | undefined;
  const address = wagmiAddress ?? privyAddress;
  const { isPending: chainSwitching, switchChainAsync } = useSwitchChain();

  // 切换网络（通过 wagmi connector，兼容 Privy）
  const doSwitchChain = async (chainId: number) => {
    // 优先用 wagmi 的 switchChain（部分连接器支持）
    try {
      await switchChainAsync({ chainId });
      return;
    } catch (e: any) {
      console.warn("[swap] wagmi switchChain failed:", e?.shortMessage || e?.message);
    }
    // 回退：直接调钱包 provider 的 wallet_switchEthereumChain
    try {
      const provider = (window as any).ethereum;
      if (provider?.request) {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: "0x" + chainId.toString(16) }],
        });
      }
    } catch (e: any) {
      console.warn("[swap] direct switchChain failed:", e?.message || e);
    }
  };

  // ─── Chain selection ───
  const chainConf = CHAIN_CONFIGS[chainId];
  const allTokens = chainConf ? [chainConf.nativeToken, ...chainConf.tokens] : [];
  const wrappedNativeAddr = chainConf?.nativeToken.address;
  const currentChainInfo = CHAIN_INFO[chainId];

  const [chainPickerOpen, setChainPickerOpen] = useState(false);

  const [tokenIn, setTokenIn] = useState<Token>(
    chainConf ? chainConf.nativeToken : allTokens[0]
  );
  const [tokenOut, setTokenOut] = useState<Token>(
    chainConf
      ? (chainConf.tokens.find((t) => t.symbol === (config.tokenOut || "USDC"))
        ?? chainConf.tokens[0] ?? allTokens[1])
      : allTokens[0]
  );
  const [amount, setAmount] = useState(config.amount || "");
  const [slippage, setSlippage] = useState(3);
  const [picker, setPicker] = useState<"in" | "out" | null>(null);
  const [txState, setTxState] = useState<"idle" | "approving" | "swapping" | "confirming" | "done">("idle");

  const isNativeIn = chainConf ? tokenIn.symbol === chainConf.nativeToken.symbol : false;
  const decimalsIn = tokenIn.decimals;
  const decimalsOut = tokenOut.decimals;
  const amountInWei = useMemo(() => (amount && !isNaN(+amount) ? parseUnits(amount, decimalsIn) : 0n), [amount, decimalsIn]);

  // ─── Balance ───
  const { data: nativeBal } = useBalance({ address, query: { enabled: isNativeIn } });
  const { data: erc20Bal } = useReadContract({
    address: !isNativeIn ? (tokenIn.address as `0x${string}`) : undefined,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !isNativeIn && !!address },
  });
  const balanceStr = isNativeIn ? nativeBal?.formatted : erc20Bal !== undefined ? formatUnits(erc20Bal as bigint, decimalsIn) : undefined;

  // ─── Quote ───
  const fee = useMemo(() => getFeeTier(tokenIn, tokenOut), [tokenIn, tokenOut]);

  const { data: quoteRaw } = useReadContract({
    address: QUOTER,
    abi: QUOTER_ABI,
    functionName: "quoteExactInputSingle",
    args: amountInWei > 0n && chainConf
      ? [{ tokenIn: isNativeIn ? wrappedNativeAddr! : tokenIn.address, tokenOut: tokenOut.address, amountIn: amountInWei, fee, sqrtPriceLimitX96: 0n }]
      : undefined,
    query: { enabled: amountInWei > 0n && !!chainConf },
  });

  const quoteAmount = Array.isArray(quoteRaw) ? (quoteRaw[0] as bigint) : (quoteRaw as unknown as bigint) || 0n;
  const minOut = quoteAmount ? (quoteAmount * BigInt(100 - slippage)) / 100n : 0n;

  // ─── Allowance ───
  const { data: allowance } = useReadContract({
    address: !isNativeIn ? (tokenIn.address as `0x${string}`) : undefined,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: address ? [address, SWAP_ROUTER as `0x${string}`] : undefined,
    query: { enabled: !isNativeIn && !!address && !!chainConf },
  });
  const needApproval = !isNativeIn && amountInWei > 0n && (allowance !== undefined ? (allowance as bigint) < amountInWei : true);

  // ─── Write ───
  const { writeContractAsync: approveTokenAsync } = useWriteContract();
  const [approveHash, setApproveHash] = useState<`0x${string}` | null>(null);
  const { writeContractAsync: executeSwapAsync, isPending: swapping, data: swapHash } = useWriteContract();
  const [swapErrMsg, setSwapErrMsg] = useState<string | null>(null);
  const [backendWarn, setBackendWarn] = useState(false);

  // ─── Wait for approval confirmation ───
  const { data: approveReceipt, isLoading: isApprovalConfirming } = useWaitForTransactionReceipt({
    hash: approveHash as `0x${string}` | undefined,
    chainId,
    query: { enabled: !!approveHash },
  });

  const handleApprove = async () => {
    setTxState("approving");
    try {
      const hash = await approveTokenAsync({
        address: tokenIn.address as `0x${string}`,
        abi: ERC20_ABI,
        functionName: "approve",
        chainId,
        args: [SWAP_ROUTER as `0x${string}`, amountInWei],
      });
      setApproveHash(hash);
    } catch (err: any) {
      console.error("Approve failed:", err);
      setTxState("idle");
    }
  };

  // ─── Wait for swap confirmation ───
  const { data: receipt, isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash: swapHash,
    chainId,
    query: { enabled: !!swapHash },
  });

  useEffect(() => {
    if (!receipt || txState === "done") return;
    if (receipt.status === "success") {
      setTxState("done");
      const proof = { txHash: swapHash, chainId, swap: true };
      api
        .post(`/tasks/${taskId}/complete`, { proof: JSON.stringify(proof) })
        .then(() => {
          window.dispatchEvent(new Event('user-refresh'));
          onComplete(proof);
        })
        .catch((err) => {
          if (err?.response?.status === 401) {
            setBackendWarn(true);
          }
        });
    } else {
      setSwapErrMsg("交易失败（链上 revert）");
      setTxState("idle");
    }
  }, [receipt]);

  // ─── Submit swap tx, then wait for receipt ───
  const handleSwap = async () => {
    if (!address) {
      alert("请先连接钱包");
      return;
    }
    setSwapErrMsg(null);
    setTxState("swapping");
    try {
      const tokenInAddr = isNativeIn ? wrappedNativeAddr! : tokenIn.address;
      await executeSwapAsync({
        address: SWAP_ROUTER as `0x${string}`,
        abi: SWAP_ROUTER_ABI,
        functionName: "exactInputSingle",
        chainId,
        args: [{
          tokenIn: tokenInAddr as `0x${string}`,
          tokenOut: tokenOut.address as `0x${string}`,
          fee,
          recipient: address,
          amountIn: amountInWei,
          amountOutMinimum: minOut,
          sqrtPriceLimitX96: 0n,
        }],
        value: isNativeIn ? amountInWei : 0n,
      });
      setTxState("confirming");
    } catch (err: any) {
      console.error("Swap failed:", err);
      setSwapErrMsg(err?.message || err?.shortMessage || "交易被拒绝或失败");
      setTxState("idle");
    }
  };

  const swapTokens = () => {
    if (!chainConf) return;
    const nativeSymbol = chainConf.nativeToken.symbol;
    if (tokenOut.symbol === nativeSymbol) {
      setTokenIn(tokenOut);
      setTokenOut(tokenIn.symbol === nativeSymbol ? chainConf.tokens[0] : chainConf.nativeToken);
    } else {
      const tmp = tokenIn;
      setTokenIn(tokenOut);
      setTokenOut(tmp);
    }
  };

  if (!chainConf) {
    return (
      <>
      <div className="mb-3 rounded-lg overflow-hidden border border-gray-200 bg-white">
        <div className="px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="text-sm text-gray-500">
              Swap 任务 <span className="text-primary-600 font-medium">+{points} 积分</span>
            </span>
            <button onClick={() => setChainPickerOpen(true)}
              className="flex items-center space-x-1 px-2 py-1 rounded-md bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 transition">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              <span>切换网络</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
          </div>
          <button onClick={onCancel} className="text-sm text-gray-400 hover:text-gray-600">取消</button>
        </div>
        <div className="p-6 text-center text-sm text-gray-500">
          当前网络（Chain ID: {chainId}）不支持 Swap 兑换。<br />
          请切换到 Ethereum、Arbitrum、Optimism、Base、Polygon、BNB Chain 或 Avalanche。
        </div>
      </div>
      {/* Chain Picker for unsupported chain */}
      {chainPickerOpen && (
        <ChainPicker
          chains={Object.entries(CHAIN_INFO) as unknown as [number, { name: string }][]}
          currentChainId={chainId}
onSelect={async (id) => {
            setChainPickerOpen(false);
            doSwitchChain(id);
          }}
          onClose={() => setChainPickerOpen(false)}
          switching={chainSwitching}
        />
      )}
    </>
    );
  }

  if (txState === "done") {
    const explorerUrl = swapHash && CHAIN_EXPLORERS[chainId]
      ? `${CHAIN_EXPLORERS[chainId]}${swapHash}`
      : null;
    return (
      <div className="mb-3 p-4 bg-green-50 border border-green-200 rounded-lg text-center">
        <p className="text-green-700 font-semibold">兑换成功!</p>
        <p className="text-sm text-green-600 mt-1">代币已到账，积分即将发放</p>
        {backendWarn && (
          <p className="text-xs text-amber-600 mt-1">任务上报未完成（需要重新登录），不影响代币到账</p>
        )}
        {explorerUrl && (
          <a href={explorerUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center space-x-1 mt-2 text-xs text-green-700 underline hover:text-green-800">
            <ExternalLink className="w-3 h-3" />
            <span>在区块浏览器查看交易</span>
          </a>
        )}
        <button onClick={onCancel} className="mt-3 text-sm text-green-700 underline block mx-auto">返回</button>
      </div>
    );
  }

  return (
    <div className="mb-3 rounded-lg overflow-hidden border border-gray-200 bg-white">
      {/* Header */}
      <div className="px-4 py-2.5 bg-gray-50 border-b flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="text-sm text-gray-500">
            Swap 任务 <span className="text-primary-600 font-medium">+{points} 积分</span>
          </span>
          {currentChainInfo && (
            <button onClick={() => setChainPickerOpen(true)}
              className="flex items-center space-x-1 px-2 py-1 rounded-md bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 transition">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              <span>{currentChainInfo.name}</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
          )}
        </div>
        <button onClick={onCancel} className="text-sm text-gray-400 hover:text-gray-600">取消</button>
      </div>

      <div className="p-4 space-y-3">
        {/* Input Token */}
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block">支付</label>
          <div className="flex items-center bg-gray-100 rounded-xl overflow-hidden">
            <input
              type="number"
              step="any"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.0"
              className="flex-1 px-3 py-3 bg-transparent text-lg font-medium outline-none w-0"
            />
            <button
              onClick={() => setPicker("in")}
              className="flex items-center space-x-1.5 px-3 py-2 mr-1.5 rounded-lg bg-gray-200 hover:bg-gray-300 text-sm font-semibold transition"
            >
              <span>{tokenIn.symbol}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
          {balanceStr !== undefined && (
            <div className="flex justify-between mt-1">
              <span className="text-xs text-gray-400">余额: {parseFloat(balanceStr).toFixed(4)}</span>
              <button onClick={() => setAmount(balanceStr)} className="text-xs text-primary-600 font-medium">最大</button>
            </div>
          )}
        </div>

        {/* Swap Direction */}
        <div className="flex justify-center">
          <button onClick={swapTokens} className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200 transition">
            <ArrowDownUp className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Output Token */}
        <div>
          <label className="text-xs text-gray-500 mb-1.5 block">收到（预估）</label>
          <div className="flex items-center bg-gray-100 rounded-xl">
            <div className="flex-1 px-3 py-3 text-lg font-medium">
              {quoteAmount > 0n ? parseFloat(formatUnits(quoteAmount, decimalsOut)).toFixed(4) : "0.0"}
            </div>
            <button
              onClick={() => setPicker("out")}
              className="flex items-center space-x-1.5 px-3 py-2 mr-1.5 rounded-lg bg-gray-200 hover:bg-gray-300 text-sm font-semibold transition"
            >
              <span>{tokenOut.symbol}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Info */}
        {amountInWei > 0n && quoteAmount > 0n && (
          <div className="bg-gray-50 rounded-xl p-3 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gray-500">汇率</span>
              <span>1 {tokenIn.symbol} ≈ {parseFloat(formatUnits(quoteAmount * parseUnits("1", decimalsIn) / amountInWei, decimalsOut)).toFixed(4)} {tokenOut.symbol}</span>
            </div>
            {!isNativeIn && <div className="text-orange-500">需要先授权 {tokenIn.symbol}</div>}
            <div className="flex justify-between">
              <span className="text-gray-500">滑点</span>
              <div className="flex space-x-1">
                {[1, 3, 5].map((s) => (
                  <button key={s} onClick={() => setSlippage(s)}
                    className={`px-1.5 py-0.5 rounded text-xs ${slippage === s ? "bg-primary-600 text-white" : "bg-gray-200"}`}>
                    {s}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2">
          {needApproval && !(approveReceipt?.status === "success") && (
            <button onClick={handleApprove} disabled={isApprovalConfirming || amountInWei <= 0n}
              className="w-full bg-yellow-500 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-yellow-600 disabled:opacity-50">
              {isApprovalConfirming ? "授权确认中..." : `授权 ${tokenIn.symbol}`}
            </button>
          )}
          <button onClick={handleSwap}
            disabled={!address || swapping || isConfirming || amountInWei <= 0n || (needApproval && !(approveReceipt?.status === "success"))}
            className="w-full bg-primary-600 text-white py-3 rounded-xl text-sm font-semibold hover:bg-primary-700 disabled:opacity-50">
            {swapping ? "交易确认中..." : isConfirming ? "等待交易确认..." : needApproval && !(approveReceipt?.status === "success") ? "请先授权代币" : amountInWei <= 0n ? "输入数量" : !address ? "请先连接钱包" : "兑换"}
          </button>
          {swapErrMsg && (
            <div className="text-red-600 text-xs text-center bg-red-50 rounded-lg py-2 px-3">{swapErrMsg}</div>
          )}
        </div>
      </div>

      {/* Token Picker Modal */}
      {picker && (
        <TokenPicker
          tokens={allTokens}
          selected={picker === "in" ? tokenIn : tokenOut}
          onSelect={(t) => {
            if (picker === "in") {
              setTokenIn(t);
              if (t.symbol === tokenOut.symbol) setTokenOut(tokenIn);
            } else {
              setTokenOut(t);
              if (t.symbol === tokenIn.symbol) setTokenIn(tokenOut);
            }
          }}
          onClose={() => setPicker(null)}
          exclude={picker === "in" ? tokenOut : tokenIn}
        />
      )}

      {/* Chain Picker Modal */}
      {chainPickerOpen && (
        <ChainPicker
          chains={Object.entries(CHAIN_INFO) as unknown as [number, { name: string }][]}
          currentChainId={chainId}
          onSelect={async (id) => {
            setChainPickerOpen(false);
            doSwitchChain(id);
          }}
          onClose={() => setChainPickerOpen(false)}
          switching={chainSwitching}
        />
      )}
    </div>
  );
}