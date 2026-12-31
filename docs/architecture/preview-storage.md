# Preview storage

Runium's sandboxed preview exposes a project-scoped `window.runiumPreviewStorage`.
Read values with `getItem(key)`. Await `setItem(key, value)`,
`removeItem(key)` and `clear()` before displaying success. These methods
reject when the workspace cannot save, including when the 512 KiB project
quota is exceeded. Keep the previous application state until the write
resolves and show an error on rejection.

```js
try {
  await runiumPreviewStorage.setItem("draft", JSON.stringify(draft));
  showSaved();
} catch {
  showSaveError();
}
```

The acknowledgement means the host browser accepted the localStorage write.
It cannot guarantee retention after browser data is cleared, storage is
evicted, or the device fails. Source export does not include preview data.

Legacy `localStorage.getItem` reads existing preview values. Its synchronous
write methods throw before changing data because an opaque sandbox cannot
synchronously acknowledge a host write. Migrate existing preview applications
to the asynchronous methods above. Outside Runium, provide an equivalent
adapter appropriate to the application's environment.
