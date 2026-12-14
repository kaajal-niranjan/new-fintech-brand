/* Plain-text toast and confirm stores. Messages are always rendered as text. */

let toastSeq = 0;
let toasts = [];
const toastListeners = new Set();

function emitToasts() {
  toastListeners.forEach((listener) => listener(toasts));
}

export function toast(message, type = "success") {
  const id = ++toastSeq;
  toasts = [...toasts, { id, message: String(message ?? ""), type, out: false }];
  emitToasts();
  window.setTimeout(() => {
    toasts = toasts.map((item) => (item.id === id ? { ...item, out: true } : item));
    emitToasts();
  }, 3400);
  window.setTimeout(() => {
    toasts = toasts.filter((item) => item.id !== id);
    emitToasts();
  }, 3800);
}

export function subscribeToasts(listener) {
  toastListeners.add(listener);
  listener(toasts);
  return () => toastListeners.delete(listener);
}

export function getToasts() {
  return toasts;
}

let confirmRequest = null;
let confirmResolve = null;
const confirmListeners = new Set();

function emitConfirm() {
  confirmListeners.forEach((listener) => listener(confirmRequest));
}

export function confirmDialog(options) {
  if (confirmResolve) confirmResolve(false);
  return new Promise((resolve) => {
    confirmRequest = options || {};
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

export function subscribeConfirm(listener) {
  confirmListeners.add(listener);
  listener(confirmRequest);
  return () => confirmListeners.delete(listener);
}

export function getConfirm() {
  return confirmRequest;
}
