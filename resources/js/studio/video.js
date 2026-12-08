// Turning a reel into a video file. WebCodecs encodes it frame by frame into an
// MP4 (H.264 + AAC), faster than real time and with no dropped frame; where the
// browser can't, the reel is played once and recorded. Stop aborts either one,
// and every encoder, frame and sound buffer is closed whatever happens.

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { RATE } from './audio.js';

export const VIDEO = { width: 1080, height: 1920, fps: 30, bitrate: 10_000_000, codec: 'avc1.640028', audioCodec: 'mp4a.40.2', audioBitrate: 192_000 };

export async function canEncode() {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') return false;
  try {
    const v = await VideoEncoder.isConfigSupported({ codec: VIDEO.codec, width: VIDEO.width, height: VIDEO.height, bitrate: VIDEO.bitrate, framerate: VIDEO.fps });
    const a = await AudioEncoder.isConfigSupported({ codec: VIDEO.audioCodec, sampleRate: RATE, numberOfChannels: 2, bitrate: VIDEO.audioBitrate });
    return Boolean(v.supported && a.supported);
  } catch {
    return false;
  }
}

/** What a stopped video throws: the page says "Stopped", not "failed". */
export const isAbort = (e) => e?.name === 'AbortError';
const checkStop = (signal) => { if (signal?.aborted) throw new DOMException('Stopped', 'AbortError'); };

function stage() {
  const c = document.createElement('canvas');
  c.width = VIDEO.width;
  c.height = VIDEO.height;
  return c;
}

/** Lets the page breathe (clicks, the progress text) without the 4 ms a timer costs. */
const breathe = typeof MessageChannel === 'undefined'
  ? () => new Promise((r) => { setTimeout(r, 0); })
  : () => new Promise((r) => { const mc = new MessageChannel(); mc.port1.onmessage = () => { mc.port1.close(); r(); }; mc.port2.postMessage(null); });

/** Frame by frame into an MP4. `draw(ctx, time)` paints the reel at a time. */
export async function encodeMp4(reel, draw, audio, { onProgress, signal } = {}) {
  const { width, height, fps } = VIDEO;
  const c = stage();
  const ctx = c.getContext('2d');
  let failure = null;
  const fail = (e) => { failure ??= e; };
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width, height, frameRate: fps },
    audio: audio ? { codec: 'aac', numberOfChannels: 2, sampleRate: RATE } : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  const video = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: fail });
  const sound = audio ? new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: fail }) : null;
  const check = () => { checkStop(signal); if (failure) throw failure; };
  try {
    video.configure({ codec: VIDEO.codec, width, height, bitrate: VIDEO.bitrate, framerate: fps });
    const frames = Math.round(reel.duration * fps);
    for (let i = 0; i < frames; i++) {
      check();
      draw(ctx, i / fps);
      const frame = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
      video.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      while (video.encodeQueueSize > 6) { await new Promise((r) => { setTimeout(r, 2); }); check(); }
      if (i % 10 === 0) {
        onProgress?.(i / frames);
        await breathe();
      }
    }
    await video.flush();
    check();
    if (sound) {
      sound.configure({ codec: VIDEO.audioCodec, sampleRate: RATE, numberOfChannels: 2, bitrate: VIDEO.audioBitrate });
      const left = audio.getChannelData(0);
      const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;
      for (let at = 0; at < audio.length; at += 1024) {
        const n = Math.min(1024, audio.length - at);
        const data = new Float32Array(n * 2);
        data.set(left.subarray(at, at + n), 0);
        data.set(right.subarray(at, at + n), n);
        const piece = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((at * 1e6) / RATE), data });
        sound.encode(piece);
        piece.close();
        if (at % (1024 * 200) === 0) { await breathe(); check(); }
      }
      await sound.flush();
    }
    check();
    muxer.finalize();
    onProgress?.(1);
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  } finally {
    for (const encoder of [video, sound]) if (encoder && encoder.state !== 'closed') encoder.close();
  }
}

/** Where WebCodecs can't: played once in real time and recorded (keep this tab in front). */
export async function recordRealtime(reel, draw, audio, { onProgress, signal } = {}) {
  const c = stage();
  const ctx = c.getContext('2d');
  draw(ctx, 0);
  // Frames are handed over one by one (requestFrame), so none is skipped or doubled.
  const stream = c.captureStream(0);
  const [track] = stream.getVideoTracks();
  let ac = null;
  let src = null;
  let recorder = null;
  try {
    if (audio) {
      ac = new AudioContext({ sampleRate: RATE });
      // Started from a click, so the browser lets it play. Never waits long: one that wants a tap first leaves resume() pending.
      await Promise.race([ac.resume().catch(() => {}), new Promise((r) => { setTimeout(r, 400); })]);
      if (ac.state === 'running') {
        const dest = ac.createMediaStreamDestination();
        src = ac.createBufferSource();
        src.buffer = audio;
        src.connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } else reel.silent = true; // Sound not allowed here: a silent but whole video beats a broken one.
    }
    const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: VIDEO.bitrate });
    const parts = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((r) => { recorder.onstop = r; });
    recorder.start(250);
    src?.start();
    const t0 = performance.now();
    // A timer, not requestAnimationFrame: it keeps going when the page isn't painting.
    await new Promise((resolve, reject) => {
      const tick = () => {
        const time = (performance.now() - t0) / 1000;
        if (signal?.aborted || time >= reel.duration) { resolve(); return; }
        try { draw(ctx, time); } catch (e) { reject(e); return; }
        track.requestFrame?.();
        onProgress?.(time / reel.duration);
        setTimeout(tick, Math.max(0, 1000 / VIDEO.fps - (performance.now() - t0 - time * 1000)));
      };
      tick();
    });
    recorder.stop();
    await done;
    checkStop(signal);
    onProgress?.(1);
    return new Blob(parts, { type: type.split(';')[0] });
  } finally {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream.getTracks().forEach((t) => t.stop());
    ac?.close();
  }
}
