# Hướng dẫn Đưa VNCHAT lên Apple App Store & Google Play (CH Play) từ A đến Z

Dự án đã được tích hợp đầy đủ **Capacitor iOS (`ios/`)**, **Capacitor Android (`android/`)**, **Icon 1024×1024 chuẩn Store**, **Apple Privacy Manifest (`PrivacyInfo.xcprivacy`)**, **Quyền Camera/Mic/Ảnh**, **Báo cáo vi phạm + Chặn người dùng + Xóa tài khoản vĩnh viễn** (bắt buộc để vượt qua duyệt Apple & Google), và **2 pipeline GitHub Actions tự build `.ipa` & `.aab`**.

---

## Phần A: Chuẩn bị 1 lần duy nhất
1. **Đưa 2 trang pháp lý lên web (miễn phí qua GitHub Pages / Vercel / Netlify):**
   - Upload `store/privacy-policy.html` và `store/terms-of-service.html` để lấy link HTTPS (VD: `https://tenban.github.io/novachat/privacy-policy.html`).
2. **Đưa Backend lên server thật (HTTPS):**
   - Triển khai thư mục `server/` lên Railway / Render / VPS có HTTPS, sau đó trỏ `VITE_API_BASE` hoặc domain API vào app trước khi phát hành chính thức.
3. **Tài khoản Developer:**
   - **Apple Developer Program:** \$99/năm (https://developer.apple.com) để up lên App Store Connect.
   - **Google Play Console:** \$25 đóng 1 lần duy nhất (https://play.google.com/console) để up lên CH Play.

---

## Phần B: Xuất file `.aab` & `.apk` cho Google Play (CH Play)
### Cách tự động bằng GitHub Actions (`.github/workflows/release-chplay-android.yml`)
1. Tạo **Keystore ký app Android** (1 lệnh trên máy có JDK):
   ```bash
   keytool -genkey -v -keystore novachat-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias novachat
   ```
2. Đẩy toàn bộ dự án lên GitHub → vào **Settings → Secrets and variables → Actions** thêm 4 secrets (nếu muốn tự ký luôn; bỏ trống vẫn build ra `.apk` & `.aab` unsigned để tự ký):
   - `ANDROID_KEYSTORE_BASE64` (file `.jks` mã hóa base64)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`novachat`)
   - `ANDROID_KEY_PASSWORD`
3. Chạy workflow **Build VNCHAT Android (.aab & .apk)** → tải **`VNCHAT-Android-Release`** chứa:
   - `app-release.aab` → tải trực tiếp lên **Google Play Console → Production / Closed Testing**.
   - `app-release.apk` → cài thử ngay lên máy Android.

---

## Phần C: Xuất file `.ipa` cho Apple App Store (hoặc ESign / TestFlight)
### Cách tự động bằng GitHub Actions (`.github/workflows/release-appstore-ios.yml`)
1. Đẩy dự án lên GitHub → vào tab **Actions** → chọn **Build VNCHAT iOS (.ipa & App Store)**.
2. **Chế độ mặc định (không cần chứng chỉ Apple):** tự build trên **macOS-15 + Xcode** và xuất file **`VNCHAT-unsigned.ipa`** (cài qua ESign / AltStore / Sideloadly).
3. **Chế độ up lên App Store / TestFlight:**
   - Vào Apple Developer tạo **Distribution Certificate (`.p12`)** + **App Store Provisioning Profile (`.mobileprovision`)** cho Bundle ID `com.vnchat.app`.
   - Thêm GitHub Secrets (`APPLE_CERT_P12_BASE64`, `APPLE_CERT_PASSWORD`, `APPLE_PROVISION_PROFILE_BASE64`, `APPLE_TEAM_ID`) → workflow xuất file **`VNCHAT-AppStore.ipa`** đã ký chuẩn Apple!
   - Dùng ứng dụng **Transporter** (hoặc `xcrun altool` / `altool`) upload lên **App Store Connect**, điền nội dung mẫu có sẵn trong `store/STORE_METADATA_VI_EN.md` rồi bấm **Submit for Review**.
