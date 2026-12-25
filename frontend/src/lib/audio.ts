/**
 * Pure browser PCM -> 16 kHz mono 16-bit RIFF WAV encoder.
 * Avoids fragmented WebM duration issues that cause Gemini audio timeouts.
 */
export function encodeWavFromFloat32(
  chunks: Float32Array[],
  inputSampleRate: number,
  targetSampleRate = 16000
): Blob {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  if (totalLen === 0) {
    return new Blob([], { type: "audio/wav" });
  }

  // Merge chunks
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  // Downsample by linear averaging to 16 kHz for tiny, crisp speech payloads
  const ratio = inputSampleRate / targetSampleRate;
  const outLength = Math.max(1, Math.round(merged.length / ratio));
  const downsampled = new Int16Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += merged[j];
      count++;
    }
    const sample = count > 0 ? sum / count : merged[Math.min(start, merged.length - 1)];
    const clamped = Math.max(-1, Math.min(1, sample));
    downsampled[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  const dataBytes = downsampled.byteLength;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, 1, true); // NumChannels = 1 (mono)
  view.setUint32(24, targetSampleRate, true);
  view.setUint32(28, targetSampleRate * 2, true); // ByteRate = sampleRate * channels * bytesPerSample
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  let pos = 44;
  for (let i = 0; i < downsampled.length; i++) {
    view.setInt16(pos, downsampled[i], true);
    pos += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}
