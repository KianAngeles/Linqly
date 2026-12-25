import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import EmojiPicker, { Theme } from "emoji-picker-react";
import { useDarkMode } from "../../../../shared/ui/theme";
import useVoiceDraft from "../../hooks/chats/useVoiceDraft";
import ChatNotice from "./ChatNotice";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 3;
const accept = "image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt";
const action = "btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary px-2 flex-shrink-0";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function VoiceBar({ voice, sending, onSend }) {
  const { status, duration, waveform, stop, cancel, url } = voice;
  const ready = status === "ready";
  const timer = `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`;
  return (
    <div className="d-flex align-items-center gap-2 border rounded-3 p-1">
      <button type="button" className={action} aria-label={ready ? "Cancel voice" : "Cancel recording"} disabled={sending} onClick={cancel}>×</button>
      {ready ? (
        <audio controls aria-label="Voice preview" className="col overflow-hidden" src={url} />
      ) : (
        <>
          <button type="button" className={action} aria-label="Stop recording" onClick={stop} disabled={status !== "recording"}>■</button>
          {status === "requesting" ? <span className="small">Requesting microphone…</span> : (
            <svg aria-hidden="true" viewBox="0 0 192 32" preserveAspectRatio="none" className="col overflow-hidden text-body-secondary" height="32">
              {waveform.map((value, index) => {
                const peak = Math.max(4, value * 28);
                return <rect key={index} x={index * 2} y={(32 - peak) / 2} width="1" height={peak} fill="currentColor" />;
              })}
            </svg>
          )}
        </>
      )}
      <span className="small text-nowrap">{timer}</span>
      {ready && <button type="button" className={action} onClick={onSend} disabled={sending} aria-label="Send voice">Send</button>}
    </div>
  );
}

export default function MessageComposer({
  text, onChangeText, onInputBlur, showMentions, mentionCandidates = [], onInsertMention,
  onDismissMentions, API_BASE, onSend, onSendQuick, onSendImage, onSendVoice,
  defaultSendEmoji = "👍", placeholder = "Type message...", disabled = false, hideMicWhenTyping = false,
}) {
  const textarea = useRef(null);
  const fileInput = useRef(null);
  const picker = useRef(null);
  const pickerButton = useRef(null);
  const mentions = useRef(null);
  const cursor = useRef(null);
  const filesRef = useRef([]);
  const mounted = useRef(false);
  const lastSend = useRef(0);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const listId = useId();
  const dark = useDarkMode();
  const voice = useVoiceDraft();
  const recording = voice.status !== "idle" && voice.status !== "ready";
  const hasContent = Boolean(text.trim() || files.length);
  const locked = disabled || sending;
  const suggestions = !locked && !pickerOpen && showMentions && mentionCandidates.length > 0;

  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      filesRef.current.forEach(({ previewUrl }) => { if (previewUrl) URL.revokeObjectURL(previewUrl); });
      filesRef.current = [];
    };
  }, []);

  useLayoutEffect(() => {
    const node = textarea.current;
    if (!node) return;
    function resize() {
      const style = getComputedStyle(node);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      node.style.height = "auto";
      node.style.height = `${Math.min(node.scrollHeight + border, parseFloat(style.lineHeight) * 5 + padding + border)}px`;
    }
    resize();
    if (cursor.current !== null) {
      node.focus({ preventScroll: true });
      node.setSelectionRange(cursor.current, cursor.current);
      cursor.current = null;
    }
    let width = node.clientWidth;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth === width) return;
      width = node.clientWidth;
      resize();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, recording, files.length]);

  useLayoutEffect(() => {
    if (highlighted < 0 || !suggestions) return;
    mentions.current?.children[highlighted]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [highlighted, suggestions]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!pickerOpen) return;
    picker.current?.querySelector("input")?.focus({ preventScroll: true });
    function outside(event) {
      if (!picker.current?.contains(event.target) && !pickerButton.current?.contains(event.target)) {
        setPickerOpen(false);
      }
    }
    function focusOutside(event) {
      if (event.target !== textarea.current) outside(event);
    }
    function escape(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setPickerOpen(false);
      pickerButton.current?.focus({ preventScroll: true });
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", focusOutside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", focusOutside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [pickerOpen]);

  function updateFiles(next) {
    filesRef.current = next;
    setFiles(next);
  }

  function addFiles(selected) {
    if (locked) return;
    const next = [...filesRef.current];
    let message = "";
    for (const file of selected) {
      if (next.length >= MAX_FILES) {
        message = "Max 3 files";
        break;
      }
      if (file.size > MAX_FILE_SIZE) {
        message = "File too large (max 10 MiB)";
        continue;
      }
      if (!/^(image|video)\//.test(file.type) && !/\.(pdf|docx?|xlsx?|pptx?|txt)$/i.test(file.name)) {
        message = "Unsupported file type";
        continue;
      }
      const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
      next.push({ file, previewUrl, id: crypto.randomUUID() });
    }
    updateFiles(next);
    setError(message);
  }

  function removeFile(item) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    updateFiles(filesRef.current.filter((entry) => entry !== item));
  }

  function paste(event) {
    const pasted = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile()).filter(Boolean);
    if (!pasted.length) return;
    event.preventDefault();
    addFiles(pasted);
  }

  function insertEmoji({ emoji }) {
    const { selectionStart, selectionEnd } = textarea.current;
    cursor.current = selectionStart + emoji.length;
    onChangeText(text.slice(0, selectionStart) + emoji + text.slice(selectionEnd), cursor.current);
    onDismissMentions?.();
  }

  function insertMention(username) {
    const node = textarea.current;
    const start = node.selectionStart;
    const prefix = text.slice(0, start);
    const at = prefix.lastIndexOf("@");
    if (at < 0) return;
    cursor.current = at + username.length + 2;
    onInsertMention(username, start);
    setHighlighted(-1);
    node.focus({ preventScroll: true });
  }

  async function submit(event, quick = false) {
    event.preventDefault();
    if (locked || recording || Date.now() - lastSend.current < 300) return;
    lastSend.current = Date.now();
    setSending(true);
    setError("");
    setPickerOpen(false);
    onDismissMentions?.();
    try {
      for (const item of filesRef.current) {
        const failure = await onSendImage(item.file);
        if (!mounted.current) return;
        if (failure) throw new Error(failure);
        removeFile(item);
      }
      if (text.trim() || quick) {
        const failure = quick ? await onSendQuick(defaultSendEmoji) : await onSend(event);
        if (failure) throw new Error(failure);
      }
    } catch (failure) {
      if (mounted.current) setError(failure.message || "Unable to send. Try again.");
    } finally {
      if (mounted.current) setSending(false);
    }
  }

  async function sendVoice() {
    if (locked || !voice.file) return;
    setSending(true);
    setError("");
    try {
      const failure = await onSendVoice(voice.file);
      if (!mounted.current) return;
      if (failure) setError(failure);
      else voice.cancel();
    } catch (failure) {
      if (mounted.current) setError(failure.message || "Unable to send voice. Try again.");
    } finally {
      if (mounted.current) setSending(false);
    }
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return;
    if (suggestions && ["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const count = mentionCandidates.length;
      setHighlighted((prev) => event.key === "ArrowDown" ? (prev + 1) % count : prev <= 0 ? count - 1 : prev - 1);
      return;
    }
    if (event.key === "Escape" && suggestions) {
      onDismissMentions?.();
      setHighlighted(-1);
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    if (suggestions && mentionCandidates[highlighted]) insertMention(mentionCandidates[highlighted].username);
    else submit(event);
  }

  return (
    <form className="d-flex flex-column gap-1 position-relative" onSubmit={submit} aria-label="Message composer">
      {(error || voice.error) && <ChatNotice tone="danger" role="alert">{error || voice.error}</ChatNotice>}
      {voice.status !== "idle" && <VoiceBar voice={voice} sending={sending} onSend={sendVoice} />}
      {files.length > 0 && (
        <div className="d-flex gap-1">
          {files.map((item) => (
            <div key={item.id} className="col d-flex align-items-center gap-1 overflow-hidden rounded-2 border bg-body-tertiary p-1">
              {item.previewUrl && <img src={item.previewUrl} alt="Upload preview" width="36" height="36" className="rounded-2 object-fit-cover flex-shrink-0" />}
              <div className="overflow-hidden small flex-grow-1">
                <div className="text-truncate" title={item.file.name}>{item.file.name}</div>
                <div className="text-body-secondary text-truncate">{formatBytes(item.file.size)}</div>
              </div>
              <button type="button" className="btn-close flex-shrink-0" disabled={locked} aria-label={`Remove ${item.file.name}`} onClick={() => removeFile(item)} />
            </div>
          ))}
        </div>
      )}
      {!recording && (
        <div className="d-flex align-items-end gap-1">
          <textarea
            ref={textarea}
            className="form-control form-control-sm flex-grow-1 overflow-y-auto"
            aria-label="Message"
            placeholder={placeholder}
            value={text}
            onChange={(event) => {
              setHighlighted(-1);
              onChangeText(event.target.value, event.target.selectionStart);
            }}
            onKeyDown={handleKey}
            onBlur={(event) => {
              if (!mentions.current?.contains(event.relatedTarget)) onInputBlur?.();
            }}
            onPaste={paste}
            rows={1}
            disabled={locked}
            aria-controls={suggestions ? listId : undefined}
          />
          {suggestions && (
            <div ref={mentions} id={listId} role="group" aria-label="Mention suggestions" className="position-absolute bottom-100 start-0 w-100 d-flex overflow-x-auto border rounded-3 bg-body shadow-sm z-3"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== textarea.current) onDismissMentions?.();
              }}
            >
              {mentionCandidates.map((member, index) => (
                <button
                  key={member._id || member.id}
                  type="button"
                  className={`focus-ring focus-ring-secondary btn btn-sm text-body d-flex align-items-center gap-1 mw-100 ${highlighted === index ? "bg-body-secondary" : ""}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => insertMention(member.username)}
                >
                  {member.avatarUrl && (
                    <img src={/^https?:\/\//.test(member.avatarUrl) ? member.avatarUrl : API_BASE + member.avatarUrl} alt="" width="28" height="28" className="rounded-circle object-fit-cover flex-shrink-0" />
                  )}
                  <span className="text-truncate">{member.username}</span>
                </button>
              ))}
            </div>
          )}
          <input ref={fileInput} type="file" accept={accept} multiple className="d-none" disabled={locked}
            onChange={(event) => { addFiles(Array.from(event.target.files)); event.target.value = ""; }} />
          <button type="button" className={action} aria-label="Send file" title="Send file" onClick={() => fileInput.current.click()} disabled={locked}>+</button>
          <button type="button" ref={pickerButton} className={action} aria-label="Emoji" title="Emoji" aria-expanded={pickerOpen} onClick={() => setPickerOpen(!pickerOpen)} disabled={locked}>☺</button>
          {pickerOpen && (
            <div ref={picker} className="position-absolute bottom-100 end-0 col-12 col-xl-9 z-3 shadow rounded-3">
              <EmojiPicker theme={dark ? Theme.DARK : Theme.LIGHT} onEmojiClick={insertEmoji} previewConfig={{ showPreview: false }} height="min(40vh, 320px)" width="100%" />
            </div>
          )}
          {!(hideMicWhenTyping && text.trim()) && voice.status === "idle" && (
            <button type="button" className={action} aria-label="Record voice" title="Record voice" onClick={() => { setError(""); setPickerOpen(false); voice.start(); }} disabled={locked}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <rect x="5.5" y="1" width="5" height="9" rx="2.5" />
                <path d="M3 7a5 5 0 0 0 10 0M8 12v3M5 15h6" />
              </svg>
            </button>
          )}
          <button type="button" className={action} disabled={locked} aria-label={hasContent ? "Send" : "Quick send"} onClick={(event) => submit(event, !hasContent)}>
            {hasContent ? "➤" : defaultSendEmoji}
          </button>
        </div>
      )}
    </form>
  );
}
