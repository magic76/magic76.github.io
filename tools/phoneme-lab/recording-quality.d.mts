export type RecordingQuality={durationMs:number;rmsDbfs:number;peakDbfs:number;clippingPercent:number;noiseDbfs:number|null;estimatedSnrDb:number|null;startSample:number;endSample:number;noiseStart:number};
export type RecordingPreparation={pcm:Int16Array;stats:RecordingQuality;applied:boolean;reason:'clipping'|'noReliableNoise'|'tooShort'|'trimOnly'|'softSpectral';removedLeadingMs:number;removedTrailingMs:number};
export function inspectRecording(pcm:Int16Array):RecordingQuality;
export function prepareRecording(pcm:Int16Array):RecordingPreparation;
