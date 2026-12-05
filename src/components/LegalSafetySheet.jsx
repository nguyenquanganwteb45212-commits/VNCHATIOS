// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\LegalSafetySheet.jsx
// JavaScript (JSX) / src/components/LegalSafetySheet.jsx / Browser / App Store & CH Play Mandatory Compliance Sheet
import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  ChevronLeft,
  FileText,
  Flag,
  Scale,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { formatTime } from '../utils/storage';

export default function LegalSafetySheet({
  dark,
  account,
  accounts,
  blockedIds,
  reports,
  onUnblockUser,
  onDeleteOwnAccount,
  onClose,
}) {
  const [section, setSection] = useState('privacy'); // privacy | terms | safety
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isRootAdmin = account?.id === 'ADMIN' || account?.role === 'Super Admin';

  return (
    <div
      className={`lux-bg absolute inset-0 z-50 flex flex-col transition-colors duration-300 ${
        dark ? 'text-white' : 'text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between border-b px-2 py-2.5 ${
          dark ? 'border-white/10 bg-[#14172b]' : 'border-slate-200 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-0.5 px-2 py-1 text-[13.5px] font-bold text-indigo-500"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>Cài đặt</span>
        </button>
        <span className="flex items-center gap-1.5 text-[14px] font-extrabold">
          <Scale className="h-4 w-4 text-indigo-500" />
          <span>Pháp lý & An toàn</span>
        </span>
        <div className="w-14" />
      </div>

      {/* Sub-tabs */}
      <div
        className={`grid grid-cols-3 gap-1 border-b p-1.5 text-[11.5px] font-bold ${
          dark ? 'border-white/10 bg-[#14172b]' : 'border-slate-200 bg-white'
        }`}
      >
        {[
          { id: 'privacy', label: 'Quyền riêng tư' },
          { id: 'terms', label: 'Điều khoản' },
          { id: 'safety', label: `Chặn / Xóa TK` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`rounded-xl py-1.5 transition ${
              section === t.id ? 'nova-gradient text-white shadow' : 'text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="tele-scroll flex-1 space-y-3 overflow-y-auto p-3.5 text-[12.5px] leading-relaxed">
        {section === 'privacy' && (
          <div className={`space-y-2.5 rounded-2xl p-4 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
            <div className="flex items-center gap-2 text-[14px] font-extrabold text-indigo-500">
              <ShieldCheck className="h-4 w-4" />
              <span>Chính sách Quyền riêng tư VNCHAT</span>
            </div>
            <p className="text-slate-400">Phiên bản 1.0.0 · Tuân thủ Apple App Store & Google Play</p>
            <p>
              <strong>1. Dữ liệu thu thập:</strong> Chỉ thu thập thông tin bạn tự cung cấp (Tên, Gmail/SĐT, tin nhắn, ảnh/video) để vận hành tính năng nhắn tin. Không bán dữ liệu cho bên thứ ba, không theo dõi quảng cáo.
            </p>
            <p>
              <strong>2. Quyền thiết bị:</strong> Camera, Micro, Thư viện ảnh và Vị trí chỉ được kích hoạt khi bạn chủ động bấm nút gửi phương tiện hoặc gọi điện.
            </p>
            <p>
              <strong>3. Quyền xóa dữ liệu:</strong> Bạn có thể xóa vĩnh viễn toàn bộ tài khoản và dữ liệu bất kỳ lúc nào tại tab <strong>Chặn / Xóa TK</strong> bên cạnh.
            </p>
            <p className="text-[11.5px] text-indigo-400">Hỗ trợ quyền riêng tư: support@vnchat.app</p>
          </div>
        )}

        {section === 'terms' && (
          <div className={`space-y-2.5 rounded-2xl p-4 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
            <div className="flex items-center gap-2 text-[14px] font-extrabold text-indigo-500">
              <FileText className="h-4 w-4" />
              <span>Điều khoản Sử dụng (EULA)</span>
            </div>
            <p>
              <strong>1. Chính sách không khoan nhượng nội dung độc hại (UGC):</strong> Nghiêm cấm hành vi quấy rối, spam, lừa đảo hoặc phát tán nội dung vi phạm pháp luật.
            </p>
            <p>
              <strong>2. Công cụ bảo vệ người dùng:</strong> Mọi tin nhắn và tài khoản đều có nút <strong>Báo cáo vi phạm</strong> và <strong>Chặn tức thì</strong>. Báo cáo sẽ được quản trị viên xử lý trong vòng 24 giờ.
            </p>
            <p>
              <strong>3. Gói nâng cấp Premium:</strong> Các gói đăng ký thương mại trên App Store / CH Play tuân thủ điều khoản thanh toán chính thức của Apple và Google.
            </p>
          </div>
        )}

        {section === 'safety' && (
          <>
            {/* Blocked Users */}
            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-rose-500">
                <Ban className="h-3.5 w-3.5" />
                <span>Danh sách đã chặn ({(blockedIds || []).length})</span>
              </div>
              {(blockedIds || []).length === 0 ? (
                <p className="text-[12px] text-slate-400">Bạn chưa chặn người dùng nào.</p>
              ) : (
                <div className="space-y-1.5">
                  {blockedIds.map((uid) => {
                    const acc = accounts[uid];
                    return (
                      <div
                        key={uid}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 ${
                          dark ? 'bg-white/5' : 'bg-slate-50'
                        }`}
                      >
                        <span className="font-bold">{acc?.name || uid}</span>
                        <button
                          type="button"
                          onClick={() => onUnblockUser(uid)}
                          className="flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-500"
                        >
                          <Unlock className="h-3 w-3" />
                          <span>Bỏ chặn</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Submitted Content Reports */}
            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-amber-500">
                <Flag className="h-3.5 w-3.5" />
                <span>Báo cáo vi phạm đã gửi ({(reports || []).length})</span>
              </div>
              {(reports || []).length === 0 ? (
                <p className="text-[12px] text-slate-400">Chưa có báo cáo vi phạm nào.</p>
              ) : (
                <div className="space-y-1.5">
                  {reports.slice(0, 6).map((r) => (
                    <div
                      key={r.id}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] ${
                        dark ? 'bg-white/5' : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex justify-between font-bold">
                        <span className="text-amber-500">{r.reason}</span>
                        <span className="text-slate-400">{formatTime(r.createdAt)}</span>
                      </div>
                      <div className="truncate text-slate-400">{r.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Permanent Account Deletion (Apple Guideline 5.1.1v & Google Play Mandatory) */}
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-rose-500">
                <AlertTriangle className="h-4 w-4" />
                <span>Xóa tài khoản vĩnh viễn</span>
              </div>
              <p className="mt-1 text-[11.5px] text-slate-400">
                Xóa toàn bộ hồ sơ <strong>{account?.name}</strong>, Tin nhắn đã lưu và dữ liệu liên kết theo chính sách App Store & CH Play.
              </p>

              {isRootAdmin ? (
                <p className="mt-2 text-[11.5px] font-semibold text-amber-500">
                  Tài khoản Super Admin chủ sở hữu (0336196126 & 0392008061) được bảo vệ khỏi thao tác tự xóa.
                </p>
              ) : !confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2 text-[12.5px] font-bold text-white shadow"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Yêu cầu xóa tài khoản vĩnh viễn</span>
                </button>
              ) : (
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 rounded-xl bg-slate-500/20 py-2 text-[12px] font-bold"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteOwnAccount}
                    className="flex-1 rounded-xl bg-rose-600 py-2 text-[12px] font-extrabold text-white shadow"
                  >
                    Xác nhận xóa ngay
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
