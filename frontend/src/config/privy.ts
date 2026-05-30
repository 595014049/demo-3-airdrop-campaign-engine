import type { PrivyClientConfig } from "@privy-io/react-auth";
import {
  mainnet,
  sepolia,
  polygon,
  arbitrum,
  optimism,
  base,
  bsc,
  avalanche,
} from "viem/chains";

// 仅钱包登录，不带社交登录和 WalletConnect
export const privyConfig: PrivyClientConfig = {
  defaultChain: mainnet,
  supportedChains: [
    mainnet,
    sepolia,
    polygon,
    arbitrum,
    optimism,
    base,
    bsc,
    avalanche,
  ],
  loginMethods: ["wallet"],
  appearance: {
    theme: "light",
    accentColor: "#6366f1",
    walletChainType: "ethereum-only",
    walletList: ["metamask", "coinbase_wallet", "okx_wallet"],
    showWalletLoginFirst: true,
  },
};