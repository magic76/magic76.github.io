export function encodePcmWav(pcm: Int16Array): ArrayBuffer;
export function readExactPcmWav(buffer: ArrayBuffer): Int16Array | null;
export function pcmSha256(pcm: Int16Array): Promise<string>;
