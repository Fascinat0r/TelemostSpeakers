import React from 'react';

interface Props {
  isRecording: boolean;
}

export function StatusBadge({ isRecording }: Props) {
  return (
    <span style={{ color: isRecording ? '#e53e3e' : '#718096', fontSize: 12 }}>
      {isRecording ? '● Запись идёт' : '○ Запись не идёт'}
    </span>
  );
}
