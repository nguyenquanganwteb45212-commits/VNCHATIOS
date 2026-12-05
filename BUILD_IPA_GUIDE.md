# Hướng dẫn xuất file `VNCHAT.ipa` cài trực tiếp lên iPhone

> **Lưu ý kỹ thuật:** Máy tính hiện tại chạy **Windows**, trong khi Apple bắt buộc dùng **macOS + Xcode (`xcodebuild`)** để biên dịch mã máy ARM64 cho iOS (`.ipa`). Dự án đã được cấu hình sẵn **Capacitor iOS (`com.vnchat.app`)** + **GitHub Actions chạy macOS-15 miễn phí** để xuất file **`VNCHAT.ipa`** thật 100% chỉ trong ~3 phút.

## Cách 1: Xuất `VNCHAT.ipa` miễn phí trên GitHub Actions (không cần máy Mac)
1. Tạo 1 repository mới trên GitHub (chọn **Private** cho an toàn).
2. Tải gói nguồn sạch **`VNCHAT-iOS-IPA-Source.zip`** lên repo (hoặc đẩy code bằng git; gói zip đã loại sẵn `node_modules/`, `server/db.json`, `server/.server.key` để bảo mật tuyệt đối).
   - Nếu không cài `git`, giải nén `VNCHAT-iOS-IPA-Source.zip` rồi chọn **Add file -> Upload files** trên GitHub (nhớ giữ thư mục `.github/workflows/release-appstore-ios.yml`).
3. Vào tab **Actions** trên GitHub -> chọn workflow **Build VNCHAT iOS (.ipa & App Store)** -> bấm **Run workflow**.
   - Nếu muốn app `.ipa` kết nối thẳng tới máy chủ VNCHAT của bạn (VD: `https://vnchat.domain.com` hoặc `http://192.168.1.2:3001`), điền vào ô **`server_url`** trước khi bấm Run.
4. Chờ ~3–4 phút hoàn tất -> kéo xuống mục **Artifacts** -> tải **`VNCHAT-iOS-IPA`** -> giải nén ra file **`VNCHAT.ipa`**.
5. Cài **`VNCHAT.ipa`** lên iPhone bằng **Sideloadly**, **AltStore**, **SideStore**, **ESign** hoặc **TrollStore**.

## Cách 2: Build trực tiếp trên máy Mac + Xcode
1. Giải nén **`VNCHAT-iOS-IPA-Source.zip`** trên máy Mac.
2. Mở Terminal trong thư mục dự án chạy:
   ```bash
   npm install
   npm run build
   npx cap sync ios
   npx cap open ios
   ```
3. Trong Xcode: chọn Team ký của bạn -> **Product -> Archive -> Distribute App** để xuất `VNCHAT.ipa` hoặc cài thẳng vào iPhone qua cáp USB.

## Cách 3: Dùng ngay toàn màn hình trên iPhone qua Wi-Fi (không cần build)
1. Đảm bảo iPhone và máy tính chung mạng Wi-Fi.
2. Mở Safari trên iPhone vào: http://192.168.1.2:3001/
3. Bấm **Chia sẻ -> Thêm vào Màn hình chính** -> mở icon **VNCHAT** để chạy full màn hình không thanh địa chỉ.
