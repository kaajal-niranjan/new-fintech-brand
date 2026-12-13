import { money, shortDate } from "../lib/core.js";
import Icon from "./Icon.jsx";

const META = {
  deposit: { label: "Deposit", cls: "in", ico: "deposit" },
  withdraw: { label: "Withdrawal", cls: "out", ico: "withdraw" },
  interest: { label: "Interest", cls: "int", ico: "trend" },
  adjustment: { label: "Adjustment", cls: "int", ico: "wallet" },
  wallet_topup: { label: "Wallet top-up", cls: "in", ico: "wallet" },
  wallet_spend: { label: "Wallet → plan", cls: "out", ico: "wallet" }
};

export function txMeta(tx) {
  return META[tx.type] || { label: tx.type, cls: "int", ico: "activity" };
}

export function statusLabel(status) {
  if (status === "completed") return "Completed";
  if (status === "pending") return "Pending";
  if (status === "rejected") return "Declined";
  return status;
}

export function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{statusLabel(status)}</span>;
}

export function AmountCell({ tx }) {
  const positive =
    tx.type === "deposit" ||
    tx.type === "interest" ||
    tx.type === "wallet_topup" ||
    (tx.type === "adjustment" && tx.amount >= 0);
  return (
    <span className={positive ? "amount-pos" : "amount-neg"}>
      {positive ? "+" : "−"}
      {money(Math.abs(tx.amount), { unit: false })}
    </span>
  );
}

export default function TxRow({ tx }) {
  const meta = txMeta(tx);
  return (
    <tr>
      <td>
        <div className="tx-type">
          <span className={`tx-ico ${meta.cls}`}>
            <Icon name={meta.ico} />
          </span>
          <div>
            <b>{meta.label}</b>
            <div className="sub">{tx.note || ""}</div>
          </div>
        </div>
      </td>
      <td className="right nowrap">
        <AmountCell tx={tx} />
      </td>
      <td className="right">
        <StatusBadge status={tx.status} />
      </td>
      <td className="right nowrap muted">{shortDate(tx.createdAt)}</td>
    </tr>
  );
}
