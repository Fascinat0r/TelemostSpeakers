import React from 'react';

interface Props {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
}

export function SettingsPanel({ enabled, onToggle }: Props) {
  return (
    <div>
      <label style={{ fontSize: 13, cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={enabled}
          onChange={e => onToggle(e.target.checked)}
          style={{ marginRight: 6 }}
        />
        Включить разметку спикеров
      </label>
    </div>
  );
}
