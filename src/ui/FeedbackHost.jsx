import { useEffect, useState } from "react";
import {
  getConfirm,
  getToasts,
  resolveConfirm,
  subscribeConfirm,
  subscribeToasts
} from "./feedback.js";

export function ToastStack() {
  const [items, setItems] = useState(getToasts);
  useEffect(() => subscribeToasts(setItems), []);

  return (
    <div className="toast-stack">
      {items.map((item) => (
        <div
          key={item.id}
          className={`toast ${item.type && item.type !== "success" ? item.type : ""}${item.out ? " out" : ""}`}
        >
          <span className="dot"></span>
          <div dangerouslySetInnerHTML={{ __html: item.msg }} />
        </div>
      ))}
    </div>
  );
}

export function ConfirmHost() {
  const [request, setRequest] = useState(getConfirm);
  useEffect(() => subscribeConfirm(setRequest), []);

  if (!request) return null;

  function onBackdrop(event) {
    if (event.target === event.currentTarget) resolveConfirm(false);
  }

  return (
    <div className="modal-backdrop" onClick={onBackdrop}>
      <div className="modal" role="dialog" aria-modal="true">
        <h3>{request.title || "Are you sure?"}</h3>
        <p dangerouslySetInnerHTML={{ __html: request.message || "" }} />
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={() => resolveConfirm(false)}>
            Cancel
          </button>
          <button
            className={`btn ${request.danger ? "btn-danger" : "btn-primary"}`}
            onClick={() => resolveConfirm(true)}
          >
            {request.confirmText || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
