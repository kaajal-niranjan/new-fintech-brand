import { useEffect, useState } from "react";
import { getConfirm, getToasts, resolveConfirm, subscribeConfirm, subscribeToasts } from "../../ui/feedback.js";

export function ToastHost() {
  const [items, setItems] = useState(getToasts);
  useEffect(() => subscribeToasts(setItems), []);

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {items.map((item) => (
        <div
          key={item.id}
          className={`toast ${item.type && item.type !== "success" ? item.type : ""}${item.out ? " out" : ""}`}
          role={item.type === "error" ? "alert" : "status"}
        >
          <span className="dot" />
          <div>{item.message}</div>
        </div>
      ))}
    </div>
  );
}

export function ConfirmHost() {
  const [request, setRequest] = useState(getConfirm);
  useEffect(() => subscribeConfirm(setRequest), []);

  if (!request) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) resolveConfirm(false);
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title">{request.title || "Are you sure?"}</h3>
        <p>{request.message || ""}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" type="button" onClick={() => resolveConfirm(false)}>
            Cancel
          </button>
          <button
            className={`btn ${request.danger ? "btn-danger" : "btn-primary"}`}
            type="button"
            onClick={() => resolveConfirm(true)}
          >
            {request.confirmText || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
