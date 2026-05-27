import { useState } from 'react';

export interface ExtensionStatus {
  enabled: boolean;
  onTelemostPage: boolean;
  isRecording: boolean;
  eventsCount: number;
}

export function useExtensionStatus(): ExtensionStatus {
  const [status] = useState<ExtensionStatus>({
    enabled: true,
    onTelemostPage: false,
    isRecording: false,
    eventsCount: 0,
  });
  return status;
}
