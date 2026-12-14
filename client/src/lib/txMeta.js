const META = {
  deposit: { label: "Deposit", cls: "in", ico: "deposit" },
  withdraw: { label: "Withdrawal", cls: "out", ico: "withdraw" },
  interest: { label: "Interest", cls: "int", ico: "trend" },
  adjustment: { label: "Adjustment", cls: "int", ico: "wallet" },
  wallet_topup: { label: "Wallet top-up", cls: "in", ico: "wallet" },
  wallet_spend: { label: "Wallet → plan", cls: "out", ico: "wallet" }
};

export default function txMeta(tx) {
  return META[tx.type] || { label: tx.type, cls: "int", ico: "activity" };
}
