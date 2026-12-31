import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { List, MessageSquarePlus, Upload, X } from "lucide-react";
import version from "../version.generated.json";
import { describeBrowser, type FeedbackCategory, type FeedbackErrorCode, type FeedbackView } from "../runtime/feedback";
import { FEEDBACK_IMAGE_MAX_BYTES, validFeedbackImage } from "../runtime/feedbackImage";
import "./feedback.css";

let currentView: FeedbackView = "Workspace";
const observedErrors = new Set<FeedbackErrorCode>();
export function setFeedbackView(view: FeedbackView) { currentView = view; }
export function installFeedbackErrorContext() {
  const error = () => { observedErrors.add("window-error"); };
  const rejection = () => { observedErrors.add("unhandled-rejection"); };
  window.addEventListener("error", error);
  window.addEventListener("unhandledrejection", rejection);
  return () => {
    window.removeEventListener("error", error);
    window.removeEventListener("unhandledrejection", rejection);
  };
}
function diagnostics() {
  return {
    version: version.version + "-" + version.commit.slice(0, 7),
    view: currentView,
    ...describeBrowser(navigator.userAgent),
    viewport: window.innerWidth + "x" + window.innerHeight,
    errors: [...observedErrors],
  };
}
export function FeedbackDialog({ iconOnly = false }: { iconOnly?: boolean } = {}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const screenshotRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("bug");
  const [description, setDescription] = useState("");
  const [reproduction, setReproduction] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState("");
  const [dragging, setDragging] = useState(false);
  const [validatingImage, setValidatingImage] = useState(false);
  const imageSelection = useRef(0);
  const [email, setEmail] = useState("");
  const [includeDiagnostics, setIncludeDiagnostics] = useState(false);
  const [context, setContext] = useState(diagnostics);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!screenshot) { setScreenshotPreview(""); return; }
    const url = URL.createObjectURL(screenshot);
    setScreenshotPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);
  useEffect(() => () => { imageSelection.current++; }, []);

  async function attachScreenshot(files: File[]) {
    const selection = ++imageSelection.current;
    setValidatingImage(false);
    if (files.length !== 1) {
      setError("Attach one PNG or JPEG screenshot at a time.");
      return;
    }
    const file = files[0]!;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > FEEDBACK_IMAGE_MAX_BYTES) {
      setError("Choose a PNG or JPEG screenshot up to 1 MB.");
      return;
    }
    setValidatingImage(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (selection !== imageSelection.current) return;
      if (!validFeedbackImage(bytes, file.type)) {
        setError("The screenshot must be a valid PNG or JPEG up to 8192 pixels per side and 32 megapixels.");
        return;
      }
      setError("");
      setScreenshot(file);
    } catch {
      if (selection === imageSelection.current) setError("Could not read the screenshot.");
    } finally {
      if (selection === imageSelection.current) setValidatingImage(false);
    }
  }

  useEffect(() => {
    const show = () => { setConfirmation(""); setError(""); setContext(diagnostics()); setOpen(true); };
    window.addEventListener("runium-open-feedback", show);
    return () => window.removeEventListener("runium-open-feedback", show);
  }, []);
  useEffect(() => {
    if (open && !dialog.current?.open) {
      dialog.current?.showModal();
      descriptionRef.current?.focus();
    } else if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  useEffect(() => {
    if (!confirmation) return;
    const timer = window.setTimeout(() => setConfirmation(""), 8000);
    return () => window.clearTimeout(timer);
  }, [confirmation]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || validatingImage || description.trim().length < 3) return;
    setBusy(true);
    setError("");
    try {
      let image: { mime: string; base64: string } | undefined;
      if (screenshot) {
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
          reader.onerror = () => reject(new Error("Could not read the screenshot."));
          reader.readAsDataURL(screenshot);
        });
        image = { mime: screenshot.type, base64: data };
      }
      const response = await fetch(import.meta.env.BASE_URL + "api/feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, description, context: { version: context.version, view: context.view },
          ...(reproduction.trim() ? { reproduction } : {}), ...(expected.trim() ? { expected } : {}),
          ...(actual.trim() ? { actual } : {}), ...(image ? { screenshot: image } : {}),
          ...(email.trim() ? { email: email.trim() } : {}), ...(includeDiagnostics ? { diagnostics: context } : {}) }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? "Feedback could not be delivered. Please try again.");
      }
      setDescription(""); setEmail(""); setCategory("bug"); setIncludeDiagnostics(false);
      setReproduction(""); setExpected(""); setActual(""); setScreenshot(null);
      setConfirmation("Thank you. Your feedback was sent.");
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error && cause.name !== "TimeoutError" && cause.name !== "TypeError"
        ? cause.message : "Could not reach Runium. Your draft is still here. Please try again.");
    } finally { setBusy(false); }
  }

  return <>
    <button ref={trigger} type="button" className="runium-feedback-trigger" onClick={() => {
      setConfirmation(""); setError(""); setContext(diagnostics()); setOpen(true);
    }} aria-label={iconOnly ? "Feedback" : undefined} title={iconOnly ? "Feedback" : undefined}><MessageSquarePlus size={15} aria-hidden="true" />{!iconOnly && " Feedback"}</button>
    {createPortal(<span role="status" className="runium-feedback-status">{confirmation}</span>, document.body)}
    {createPortal(<dialog ref={dialog} className="runium-feedback-dialog" aria-labelledby="feedback-title"
      onCancel={event => { if (busy) event.preventDefault(); else setOpen(false); }}
      onClose={() => {
        setOpen(false); setOptionsOpen(false); setPreviewOpen(false);
        if (trigger.current?.getClientRects().length) trigger.current.focus();
        else document.querySelector<HTMLButtonElement>('[aria-label="More workspace actions"]')?.focus();
      }}>
      <form onSubmit={submit} onPaste={event => {
        const files = Array.from(event.clipboardData.files);
        if (files.length) { event.preventDefault(); void attachScreenshot(files); }
      }}>
        <div className="feedback-heading"><h2 id="feedback-title">Send feedback</h2>
          <button type="button" aria-label="Close feedback" disabled={busy} onClick={() => setOpen(false)}><X size={18} /></button></div>
        <fieldset className="feedback-types"><legend className="feedback-sr-only">Feedback type</legend>
          {([["bug", "Report a bug"], ["suggestion", "Suggest an improvement"], ["general", "General feedback"]] as const).map(([value, label]) =>
            <label key={value} className={category === value ? "is-selected" : ""}><input type="radio" name="feedback-category" value={value} checked={category === value} onChange={() => setCategory(value)} /> {label}</label>)}
        </fieldset>
        <label className="feedback-field"><span>Description</span>
          <textarea ref={descriptionRef} value={description} onChange={event => setDescription(event.target.value)} required minLength={3} maxLength={4000}
            placeholder={category === "bug" ? "Tell us what happened…" : category === "suggestion" ? "What would you improve?" : "Share your feedback…"} />
        </label>
        <div className="feedback-attachments">
          <label className={`feedback-attach ${dragging ? "is-dragging" : ""}`}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={event => { event.preventDefault(); setDragging(false); void attachScreenshot(Array.from(event.dataTransfer.files)); }}>
            <Upload size={17} aria-hidden="true"/> <span>Attach screenshot</span>
            <small>Choose a file, paste, or drop an image here</small>
            <input ref={screenshotRef} type="file" accept="image/png,image/jpeg" onChange={e => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length) void attachScreenshot(files);
            }} />
          </label>
          <details className="feedback-details"><summary><List size={16} aria-hidden="true"/> Reproduction steps</summary>
            <label className="feedback-field">Steps to reproduce<textarea maxLength={2000} value={reproduction} onChange={e => setReproduction(e.target.value)} /></label>
            <label className="feedback-field">Expected behavior<textarea maxLength={2000} value={expected} onChange={e => setExpected(e.target.value)} /></label>
            <label className="feedback-field">Actual behavior<textarea maxLength={2000} value={actual} onChange={e => setActual(e.target.value)} /></label>
          </details>
        </div>
        {screenshot && <div className="feedback-file">
          {screenshotPreview && <img src={screenshotPreview} alt="Attached screenshot preview" />}
          <span>{screenshot.name}</span><button type="button" onClick={() => { imageSelection.current++; setValidatingImage(false); setScreenshot(null); if (screenshotRef.current) screenshotRef.current.value = ""; }}>Remove screenshot</button>
        </div>}
        <p className="feedback-note">Screenshots are sent privately. Remove sensitive information before attaching. One PNG or JPEG, up to 1 MB.</p>
        <details className="feedback-options" open={optionsOpen}><summary onClick={event => { event.preventDefault(); setOptionsOpen(!optionsOpen); }}>Optional contact and diagnostics</summary>
          <label className="feedback-field">Email <span>(optional)</span>
            <input type="email" value={email} maxLength={254} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" />
          </label>
          <label className="feedback-consent"><input type="checkbox" checked={includeDiagnostics} onChange={event => { setIncludeDiagnostics(event.target.checked); if (event.target.checked) setContext(diagnostics()); }} /> Include basic diagnostic information</label>
          <details open={previewOpen}><summary onClick={event => { event.preventDefault(); setPreviewOpen(!previewOpen); }}>Preview diagnostic information</summary>
            <p>Only sent when selected. Project files, credentials and conversations are excluded. A submission timestamp is added on receipt.</p>
            <pre>{JSON.stringify(context, null, 2)}</pre>
          </details>
        </details>
        {error && <p role="alert" className="feedback-error">{error}</p>}
        <div className="feedback-footer"><p className="feedback-note">Private feedback. No account required.</p>
          <button type="submit" className="feedback-submit" disabled={busy || validatingImage || description.trim().length < 3}>{busy ? "Sending…" : "Send feedback"}</button>
        </div>
      </form>
    </dialog>, document.body)}
  </>;
}
