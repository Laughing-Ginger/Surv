//Not recor
//ding bug -m
//fixed it -s
//Nope -m

//TODO: Change codec format and bitrate
import { useRef, useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';

interface UseVideoRecorderOptions {
  mimeType?: string;
  videoBitsPerSecond?: number;
}

interface UseVideoRecorderReturn {
  isRecording: boolean;
  startRecording: (canvas: HTMLCanvasElement) => boolean;
  stopRecording: () => Promise<Blob | null>;
  downloadRecording: (filename?: string) => void;
}

const SUPPORTED_MIME_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4',
];

function getSupportedMimeType(): string {
  for (const mimeType of SUPPORTED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      return mimeType;
    }
  }
  return 'video/webm';
}

export const useVideoRecorder = (options: UseVideoRecorderOptions = {}): UseVideoRecorderReturn => {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  const { 
    recording: isRecording, 
    toggleRecording, 
    addLog,
    setLastRecordingUrl,
  } = useAppStore();

  const startRecording = useCallback((canvas: HTMLCanvasElement): boolean => {
    if (isRecording || mediaRecorderRef.current) {
      addLog({
        type: 'warning',
        message: 'Recording already in progress',
      });
      return false;
    }

    try {
      const stream = canvas.captureStream(30);
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = options.mimeType || getSupportedMimeType();
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: options.videoBitsPerSecond || 2500000,
      });

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event) => {
        addLog({
          type: 'error',
          message: 'Recording error',
          details: (event as ErrorEvent).message || 'Unknown error',
        });
      };

      recorder.onstop = () => {
        // Create blob from chunks
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: mimeType });
          const url = URL.createObjectURL(blob);
          setLastRecordingUrl(url);
          
          addLog({
            type: 'success',
            message: 'Recording saved',
            details: `Size: ${(blob.size / 1024 / 1024).toFixed(2)} MB`,
          });
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000); // Collect data every second
      toggleRecording();

      addLog({
        type: 'success',
        message: 'Recording started',
        details: `Format: ${mimeType}`,
      });

      return true;
    } catch (error) {
      addLog({
        type: 'error',
        message: 'Failed to start recording',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }, [isRecording, options.mimeType, options.videoBitsPerSecond, addLog, toggleRecording, setLastRecordingUrl]);

  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    if (!mediaRecorderRef.current || !isRecording) {
      return null;
    }

    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current!;
      
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'video/webm';
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, { type: mimeType });
          const url = URL.createObjectURL(blob);
          setLastRecordingUrl(url);
          
          addLog({
            type: 'success',
            message: 'Recording saved',
            details: `Size: ${(blob.size / 1024 / 1024).toFixed(2)} MB`,
          });
          
          resolve(blob);
        } else {
          resolve(null);
        }

        // Cleanup
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        mediaRecorderRef.current = null;
        chunksRef.current = [];
      };

      recorder.stop();
      toggleRecording();
    });
  }, [isRecording, addLog, toggleRecording, setLastRecordingUrl]);

  const downloadRecording = useCallback((filename?: string) => {
    const { lastRecordingUrl } = useAppStore.getState();
    
    if (!lastRecordingUrl) {
      addLog({
        type: 'warning',
        message: 'No recording available',
      });
      return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const name = filename || `surv_recording_${timestamp}.webm`;
    
    const a = document.createElement('a');
    a.href = lastRecordingUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    addLog({
      type: 'info',
      message: 'Recording downloaded',
      details: name,
    });
  }, [addLog]);

  return {
    isRecording,
    startRecording,
    stopRecording,
    downloadRecording,
  };
};
