import { money, shortDate } from "../lib/format.js";
import txMeta from "../lib/txMeta.js";
import Icon from "./Icon.jsx";
import { StatusBadge } from "./ui/Badge.jsx";

export function AmountCell({ tx }) {
  const positive =
    tx.type === "deposit" ||
    tx.type === "interest" ||
    tx.type === "wallet_topup" ||
    (tx.type === "adjustment" && tx.amountCents >= 0);
  return (
    <span className={positive ? "amount-pos" : "amount-neg"}>
      {positive ? "+" : "−"}
      {money(Math.abs(tx.amountCents), { unit: false })}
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
