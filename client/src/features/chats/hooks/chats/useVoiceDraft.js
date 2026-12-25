import { useEffect, useLayoutEffect, useRef, useState } from "react";

const formats = ["audio/mpeg", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg"];
const samples = 96;

function release(session) {
  if (!session) return;
  clearInterval(session.timer);
  cancelAnimationFrame(session.frame);
  if (session.recorder) {
    session.recorder.onstop = null;
    session.recorder.ondataavailable = null;
    session.recorder.onerror = null;
    if (session.recorder.state !== "inactive") session.recorder.stop();
  }
  session.stream?.getTracks().forEach((track) => track.stop());
  session.context?.close().catch(() => {});
}

export default function useVoiceDraft() {
  const current = useRef(null);
  const previewUrl = useRef("");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("idle");
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState(() => Array(samples).fill(0));
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  function dispose() {
    const session = current.current;
    current.current = null;
    release(session);
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = "";
  }

  useLayoutEffect(() => dispose, []);
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  function cancel() {
    dispose();
    setStatus("idle");
    setFile(null);
    setUrl("");
    setDuration(0);
    setError("");
  }

  function stop() {
    const session = current.current;
    if (session?.recorder?.state !== "recording") return;
    clearInterval(session.timer);
    cancelAnimationFrame(session.frame);
    setStatus("stopping");
    session.recorder.stop();
  }

  async function start() {
    if (current.current) return;
    cancel();
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !AudioContext) {
      setError("Recording not supported in this browser");
      return;
    }
    const session = { chunks: [] };
    current.current = session;
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (current.current !== session) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      session.stream = stream;
      session.context = new AudioContext();
      const analyser = session.context.createAnalyser();
      analyser.fftSize = 2048;
      session.context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const mimeType = formats.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      session.recorder = recorder;
      recorder.ondataavailable = ({ data: chunk }) => {
        if (current.current === session && chunk.size) session.chunks.push(chunk);
      };
      recorder.onerror = () => {
        if (current.current !== session) return;
        cancel();
        setError("Unable to record voice. Try again.");
      };
      recorder.onstop = () => {
        if (current.current !== session) return;
        const type = mimeType || recorder.mimeType || "audio/webm";
        const extension = type === "audio/mpeg" ? "mp3" : type.startsWith("audio/ogg") ? "ogg" : "webm";
        const recording = new File(session.chunks, `voice-${Date.now()}.${extension}`, { type });
        dispose();
        if (!recording.size) {
          setStatus("idle");
          setError("No audio recorded. Try again.");
          return;
        }
        previewUrl.current = URL.createObjectURL(recording);
        setUrl(previewUrl.current);
        setFile(recording);
        setStatus("ready");
      };
      recorder.start();
      setStatus("recording");
      setWaveform(Array(samples).fill(0));
      let seconds = 0;
      session.timer = setInterval(() => {
        if (current.current !== session) return;
        seconds += 1;
        setDuration(seconds);
        if (seconds >= 60) stop();
      }, 1000);
      function updateWaveform() {
        if (current.current !== session) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const value of data) sum += ((value - 128) / 128) ** 2;
        const peak = Math.min(1, Math.sqrt(sum / data.length) * 2.5);
        setWaveform((prev) => [...prev.slice(1), peak]);
        session.frame = requestAnimationFrame(updateWaveform);
      }
      session.frame = requestAnimationFrame(updateWaveform);
    } catch (failure) {
      if (current.current !== session) return;
      cancel();
      setError(!session.stream || failure.name === "NotAllowedError" ? "Microphone access denied" : "Unable to record voice. Try again.");
    }
  }

  return { status, duration, waveform, file, url, error, start, stop, cancel };
}
