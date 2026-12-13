import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../context/AppContext.jsx";
import { money, txForUser } from "../lib/core.js";
import TxRow from "../components/TxRow.jsx";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "deposit", label: "Deposits" },
  { id: "interest", label: "Interest" },
  { id: "wallet", label: "Wallet" },
  { id: "withdraw", label: "Withdrawals" }
];

export default function Transactions() {
  const { user } = useApp();
  const [filter, setFilter] = useState("all");
  const txs = txForUser(user.id);

  const list = txs.filter((tx) => {
    if (filter === "all") return true;
    if (filter === "wallet") return tx.type === "wallet_topup" || tx.type === "wallet_spend";
    return tx.type === filter;
  });

  const totalIn = txs
    .filter((tx) => (tx.type === "deposit" || tx.type === "interest") && tx.status === "completed")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const totalOut = txs
    .filter((tx) => tx.type === "withdraw" && tx.status === "completed")
    .reduce((sum, tx) => sum + tx.amount, 0);

  return (
    <main className="app">
      <div className="container">
        <div className="page-head">
          <div>
            <h1>Activity</h1>
            <p>Every deposit, interest credit, wallet movement and withdrawal on your account.</p>
          </div>
          <div className="page-actions">
            <Link to="/deposit" className="btn btn-ghost">Deposit</Link>
            <Link to="/withdraw" className="btn btn-primary">Withdraw</Link>
          </div>
        </div>

        <div className="mini-stats">
          <div className="mini"><div className="k">Plan balance</div><div className="v" id="txBalance">{money(user.balance)}</div></div>
          <div className="mini"><div className="k">Total in</div><div className="v" id="txIn" style={{ color: "var(--brand)" }}>{money(totalIn)}</div></div>
          <div className="mini"><div className="k">Total out</div><div className="v" id="txOut">{money(totalOut)}</div></div>
          <div className="mini"><div className="k">Transactions</div><div className="v" id="txCount">{txs.length}</div></div>
        </div>

        <div className="card flat" style={{ padding: 0, overflow: "hidden" }}>
          <div className="card-title" style={{ padding: "20px 22px 0", marginBottom: 14, flexWrap: "wrap" }}>
            <div><h3>Transaction history</h3><div className="sub">Sorted newest first</div></div>
            <div className="amount-pills" style={{ margin: 0 }}>
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  className={`pill${filter === item.id ? " active" : ""}`}
                  type="button"
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: "1px solid var(--line)" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th className="right">Amount (USDT)</th>
                  <th className="right">Status</th>
                  <th className="right">Date</th>
                </tr>
              </thead>
              <tbody id="txBody">
                {list.map((tx) => <TxRow key={tx.id} tx={tx} />)}
              </tbody>
            </table>
            <div className={`empty${list.length ? " hidden" : ""}`} id="txEmpty">
              <div className="ico">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l3 8 4-16 3 8h4"/></svg>
              </div>
              No transactions in this category yet.
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
