// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\IPhoneFrame.jsx
// JavaScript (JSX) / src/components/IPhoneFrame.jsx / Browser & Native / True Edge-to-Edge Full-Screen Mobile Viewport (Zero Clipping)
import React from 'react';

export default function IPhoneFrame({ dark, toast, children }) {
  return (
    <div
      className={`lux-bg relative flex h-full w-full flex-col overflow-hidden transition-colors duration-200 ${
        dark ? 'text-[#f3f5f8]' : 'text-slate-900'
      }`}
      style={{
        height: '100%',
        maxHeight: '100dvh',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      {/* Solid opaque safe-area shield prevents iOS 26 top-edge frost veil without wasting viewport space */}
      <div className="ios-top-shield" />

      {toast && (
        <div
          className="lux-dock pointer-events-none fixed left-1/2 z-[210] max-w-[90vw] -translate-x-1/2 truncate rounded-full px-4 py-2 text-[12px] font-semibold"
          style={{
            top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
            color: dark ? '#f3f5f8' : '#0f172a',
          }}
        >
          {toast}
        </div>
      )}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
