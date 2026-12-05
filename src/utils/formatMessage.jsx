// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\formatMessage.jsx
// JavaScript (JSX) / src/utils/formatMessage.jsx / Browser / Telegram Markdown & Spoiler Renderer
import React, { useState } from 'react';

function SpoilerSpan({ text }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <span
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((v) => !v);
      }}
      title={revealed ? 'Nhấn để ẩn lại' : 'Nhấn để xem nội dung ẩn (Spoiler)'}
      className={`cursor-pointer rounded px-1 transition-all duration-200 ${
        revealed
          ? 'bg-black/10 dark:bg-white/10'
          : 'bg-slate-400/70 text-transparent blur-[4px] select-none hover:bg-slate-400/85'
      }`}
    >
      {text}
    </span>
  );
}

const TOKEN_REGEX = /(\|\|.+?\|\||\*\*.+?\*\*|~~.+?~~|`.+?`|\*[^*\n]+?\*)/g;

export function FormattedText({ text }) {
  if (!text) return null;
  const parts = text.split(TOKEN_REGEX);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
          return <SpoilerSpan key={idx} text={part.slice(2, -2)} />;
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-bold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
          return (
            <span key={idx} className="line-through opacity-75">
              {part.slice(2, -2)}
            </span>
          );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <code
              key={idx}
              className="rounded bg-black/10 px-1 py-0.5 font-mono text-[12.5px] dark:bg-white/15"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <em key={idx} className="italic">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
