import React, { useEffect, useRef } from 'react';
import { useTabSessions } from '../../src/popup/useTabSessions';
import type { ActiveTabSession } from '../../src/browser/runtimeMessages';

// ─── Telemost-inspired design tokens ────────────────────────────────────────
const T = {
  bg: '#F0F0F5',
  surface: '#FFFFFF',
  border: '#E4E4EE',
  green: '#4ECC85',
  greenDim: '#E8F8EF',
  red: '#E53935',
  redDim: '#FDECEA',
  blue: '#5B6CF6',
  blueDim: '#EDEFFE',
  textPrimary: '#1A1A2E',
  textSecondary: '#7A7A9A',
  textMuted: '#ADADC4',
  shadow: '0 2px 12px rgba(0,0,0,0.08)',
  radius: '14px',
  radiusSm: '8px',
};

// ─── Inline keyframes ────────────────────────────────────────────────────────
const KEYFRAMES = `
  @keyframes pulse {
    0%,100% { opacity: 1; transform: scale(1); }
    50%      { opacity: 0.5; transform: scale(1.3); }
  }
  @keyframes recRing {
    0%   { box-shadow: 0 0 0 0 rgba(229,57,53,0.4); }
    70%  { box-shadow: 0 0 0 7px rgba(229,57,53,0); }
    100% { box-shadow: 0 0 0 0 rgba(229,57,53,0); }
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${T.bg}; }
`;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function useTick(active: boolean) {
  const [, forceUpdate] = React.useState(0);
  const idRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (active) {
      idRef.current = setInterval(() => forceUpdate((n) => n + 1), 1000);
    } else {
      if (idRef.current) clearInterval(idRef.current);
    }
    return () => { if (idRef.current) clearInterval(idRef.current); };
  }, [active]);
}

function formatDur(startedAt: number | null): string {
  if (!startedAt) return '';
  const s = Math.floor((Date.now() - startedAt) / 1000);
  const m = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return `${m}:${ss}`;
}

function shortMeeting(url: string): string {
  const m = url.match(/\/j\/(\d{6})(\d+)/);
  return m ? `…${m[1]}` : url.slice(-12);
}

// ─── Telemost logo (minimal SVG) ─────────────────────────────────────────────
function TmLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <circle cx="11" cy="11" r="11" fill={T.green} />
      <circle cx="11" cy="11" r="5" fill="white" />
      <circle cx="11" cy="11" r="2.5" fill={T.green} />
    </svg>
  );
}

// ─── Recording dot ────────────────────────────────────────────────────────────
function RecDot({ size = 8 }: { size?: number }) {
  return (
    <span style={{
      display: 'inline-block',
      width: size, height: size,
      borderRadius: '50%',
      background: T.red,
      animation: 'pulse 1.4s ease-in-out infinite',
      flexShrink: 0,
    }} />
  );
}

// ─── Session row ─────────────────────────────────────────────────────────────
function SessionRow({ s }: { s: ActiveTabSession }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '9px 12px',
      background: s.isRecording ? T.redDim : T.surface,
      border: `1px solid ${s.isRecording ? '#F9C6C6' : T.border}`,
      borderRadius: T.radiusSm,
      marginBottom: 6,
    }}>
      {s.isRecording
        ? <RecDot size={7} />
        : <span style={{ width: 7, height: 7, borderRadius: '50%', background: T.border, flexShrink: 0 }} />
      }
      <span style={{ flex: 1, fontSize: 12, color: T.textPrimary, fontWeight: 500 }}>
        {shortMeeting(s.meetingUrl)}
      </span>
      {s.isRecording ? (
        <span style={{ fontSize: 11, color: T.red, fontWeight: 600, letterSpacing: '0.02em' }}>
          REC {formatDur(s.startedAt)}
        </span>
      ) : (
        <span style={{ fontSize: 11, color: T.textMuted }}>ожидание</span>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const sessions = useTabSessions();
  const recordingSessions = sessions.filter((s) => s.isRecording);
  const isAnyRecording = recordingSessions.length > 0;
  const hasSessions = sessions.length > 0;
  const primaryRec = recordingSessions[0] ?? null;

  useTick(isAnyRecording);

  return (
    <>
      <style>{KEYFRAMES}</style>
      <div style={{
        width: 310,
        fontFamily: '"YS Text", "Helvetica Neue", system-ui, sans-serif',
        background: T.bg,
        padding: '0 0 4px',
        userSelect: 'none',
      }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 16px 12px',
          background: T.surface,
          borderBottom: `1px solid ${T.border}`,
        }}>
          <TmLogo />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.textPrimary, lineHeight: 1.2 }}>
              Telemost Speakers
            </div>
            <div style={{ fontSize: 10, color: T.textMuted, marginTop: 1 }}>
              запись говорящих
            </div>
          </div>
          {/* Status pill */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '4px 9px',
            borderRadius: 20,
            background: isAnyRecording ? T.redDim : T.greenDim,
            border: `1px solid ${isAnyRecording ? '#F9C6C6' : '#C3EDD8'}`,
          }}>
            {isAnyRecording
              ? <RecDot size={6} />
              : <span style={{ width: 6, height: 6, borderRadius: '50%', background: T.green }} />
            }
            <span style={{
              fontSize: 10,
              fontWeight: 700,
              color: isAnyRecording ? T.red : T.green,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
            }}>
              {isAnyRecording ? 'REC' : 'OK'}
            </span>
          </div>
        </div>

        {/* ── Body ────────────────────────────────────────────────────────── */}
        <div style={{ padding: '12px 12px 8px' }}>

          {/* No sessions at all */}
          {!hasSessions && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '20px 16px',
              background: T.surface,
              borderRadius: T.radius,
              border: `1px solid ${T.border}`,
              gap: 8,
            }}>
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <rect width="32" height="32" rx="10" fill={T.bg} />
                <path d="M10 20v-1a6 6 0 0112 0v1" stroke={T.textMuted} strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="16" cy="13" r="3" stroke={T.textMuted} strokeWidth="1.5" />
              </svg>
              <div style={{ fontSize: 13, color: T.textPrimary, fontWeight: 500, textAlign: 'center' }}>
                Нет активных встреч
              </div>
              <div style={{ fontSize: 11, color: T.textSecondary, textAlign: 'center', lineHeight: 1.5 }}>
                Открой встречу в&nbsp;Яндекс&nbsp;Телемосте,<br />
                чтобы начать запись говорящих
              </div>
            </div>
          )}

          {/* Sessions open but none recording */}
          {hasSessions && !isAnyRecording && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 14px',
              background: T.surface,
              borderRadius: T.radius,
              border: `1px solid ${T.border}`,
              boxShadow: T.shadow,
              marginBottom: 8,
            }}>
              <div style={{
                width: 36, height: 36,
                borderRadius: 10,
                background: T.greenDim,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <circle cx="9" cy="9" r="8" stroke={T.green} strokeWidth="1.5" />
                  <circle cx="9" cy="9" r="3" fill={T.green} />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.textPrimary }}>
                  {sessions.length === 1 ? 'Встреча открыта' : `${sessions.length} встречи открыто`}
                </div>
                <div style={{ fontSize: 11, color: T.textSecondary, marginTop: 2 }}>
                  Начни запись в Телемосте
                </div>
              </div>
            </div>
          )}

          {/* Active recording card (primary session) */}
          {isAnyRecording && primaryRec && (
            <div style={{
              padding: '14px',
              background: T.surface,
              borderRadius: T.radius,
              border: `1.5px solid #F9C6C6`,
              boxShadow: `0 2px 16px rgba(229,57,53,0.10)`,
              marginBottom: 8,
              animation: 'recRing 2s ease-in-out infinite',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <RecDot size={9} />
                <span style={{ fontSize: 13, fontWeight: 700, color: T.red }}>Запись идёт</span>
                <span style={{
                  marginLeft: 'auto',
                  fontSize: 16,
                  fontVariantNumeric: 'tabular-nums',
                  fontWeight: 600,
                  color: T.textPrimary,
                  letterSpacing: '0.02em',
                }}>
                  {formatDur(primaryRec.startedAt)}
                </span>
              </div>
            </div>
          )}

          {/* Sessions list — always show when > 1 tab */}
          {sessions.length > 1 && (
            <div>
              <div style={{
                fontSize: 10,
                fontWeight: 600,
                color: T.textMuted,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: 6,
                paddingLeft: 2,
              }}>
                Все вкладки · {sessions.length}
              </div>
              {sessions.map((s) => <SessionRow key={s.sessionId} s={s} />)}
            </div>
          )}

          {/* Multi-tab warning */}
          {recordingSessions.length > 1 && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 10px',
              background: '#FFF8E1',
              border: '1px solid #FFE082',
              borderRadius: T.radiusSm,
              marginTop: 6,
            }}>
              <span style={{ fontSize: 13 }}>⚠</span>
              <span style={{ fontSize: 11, color: '#8A6914' }}>
                Несколько встреч пишутся одновременно
              </span>
            </div>
          )}

        </div>

        {/* ── Footer ──────────────────────────────────────────────────────── */}
        <div style={{
          padding: '8px 16px',
          borderTop: `1px solid ${T.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: 10, color: T.textMuted }}>
            Данные хранятся локально
          </span>
          <span style={{
            fontSize: 10,
            color: T.textMuted,
            background: T.border,
            borderRadius: 4,
            padding: '1px 5px',
          }}>
            v0.1.1
          </span>
        </div>

      </div>
    </>
  );
}
