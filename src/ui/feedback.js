/* Lightweight promise/event stores for toasts and the confirm modal. */

let toastSeq = 0;
let toasts = [];
const toastListeners = new Set();

function emitToasts() {
  toastListeners.forEach((fn) => fn(toasts));
}

export function toast(msg, type) {
  const id = ++toastSeq;
  const item = { id, msg, type: type || "success", out: false };
  toasts = [...toasts, item];
  emitToasts();
  setTimeout(() => {
    toasts = toasts.map((t) => (t.id === id ? { ...t, out: true } : t));
    emitToasts();
  }, 3400);
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emitToasts();
  }, 3800);
}

export function subscribeToasts(fn) {
  toastListeners.add(fn);
  fn(toasts);
  return () => toastListeners.delete(fn);
}

export function getToasts() {
  return toasts;
}

let confirmRequest = null;
let confirmResolve = null;
const confirmListeners = new Set();

function emitConfirm() {
  confirmListeners.forEach((fn) => fn(confirmRequest));
}

export function confirmDialog(opts) {
  if (confirmResolve) confirmResolve(false);
  return new Promise((resolve) => {
    confirmRequest = opts || {};
    confirmResolve = resolve;
    emitConfirm();
  });
}

export function resolveConfirm(value) {
  const resolve = confirmResolve;
  confirmResolve = null;
  confirmRequest = null;
  emitConfirm();
  if (resolve) resolve(value);
}

export function subscribeConfirm(fn) {
  confirmListeners.add(fn);
  fn(confirmRequest);
  return () => confirmListeners.delete(fn);
}

export function getConfirm() {
  return confirmRequest;
}
