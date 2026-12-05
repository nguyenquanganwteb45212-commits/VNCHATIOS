// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\PollModal.jsx
// JavaScript (JSX) / src/components/PollModal.jsx / Browser / Create Interactive Telegram Poll
import React, { useState } from 'react';
import { BarChart3, Plus, Trash2, X } from 'lucide-react';

export default function PollModal({ dark, onCreate, onClose }) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);

  const updateOpt = (idx, val) => {
    setOptions((prev) => prev.map((o, i) => (i === idx ? val : o)));
  };

  const addOption = () => {
    if (options.length < 5) setOptions((prev) => [...prev, '']);
  };

  const removeOption = (idx) => {
    if (options.length > 2) setOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const validOptions = options.map((o) => o.trim()).filter(Boolean);
  const canSubmit = question.trim().length > 0 && validOptions.length >= 2;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onCreate({
      question: question.trim(),
      options: validOptions.map((text, idx) => ({
        id: `opt-${Date.now()}-${idx}`,
        text,
        votes: [],
      })),
    });
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-black/50 backdrop-blur-[2px]">
      <div
        className={`mt-auto flex max-h-[82%] flex-col rounded-t-3xl shadow-2xl ${
          dark ? 'bg-[#17212b] text-white' : 'bg-white text-slate-900'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-4 py-3 ${
            dark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-1.5 text-[15px] font-semibold">
            <BarChart3 className="h-4 w-4 text-[#3390ec]" />
            <span>Tạo bình chọn</span>
          </div>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="text-[14px] font-semibold text-[#3390ec] disabled:opacity-40"
          >
            Gửi
          </button>
        </div>

        <form onSubmit={handleSubmit} className="tele-scroll flex flex-col gap-3 overflow-y-auto p-4">
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-[#3390ec]">CÂU HỎI</label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Đặt câu hỏi bình chọn..."
              autoFocus
              className={`w-full rounded-xl px-3.5 py-2.5 text-[14px] outline-none ${
                dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-semibold text-[#3390ec]">
              CÁC LỰA CHỌN
            </label>
            <div className="flex flex-col gap-2">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => updateOpt(idx, e.target.value)}
                    placeholder={`Lựa chọn ${idx + 1}...`}
                    className={`flex-1 rounded-xl px-3.5 py-2 text-[13.5px] outline-none ${
                      dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                    }`}
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {options.length < 5 && (
              <button
                type="button"
                onClick={addOption}
                className="mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold text-[#3390ec]"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm lựa chọn</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
