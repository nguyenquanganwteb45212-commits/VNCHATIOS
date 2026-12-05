// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\storeBilling.js
// JavaScript / src/utils/storeBilling.js / Browser & Capacitor Native / Official Apple App Store & Google Play Billing Bridge
import { syncStorePurchasesOnServer, verifyIapReceiptOnServer } from './api';

export function detectNativeStorePlatform() {
  if (typeof window === 'undefined') return 'web';
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const p = cap.getPlatform?.();
    if (p === 'ios') return 'apple';
    if (p === 'android') return 'google';
  }
  return 'web';
}

export function hasNativeStoreBillingPlugin() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.Capacitor?.Plugins?.Purchases ||
      window.Capacitor?.Plugins?.InAppPurchases ||
      window.webkit?.messageHandlers?.vnchatStoreKit ||
      window.AndroidBilling
  );
}

// Execute a REAL native Apple App Store (StoreKit 2) or Google Play Billing transaction,
// then submit the store-signed receipt/token directly to our Zero-Trust Server for verification!
export async function executeOfficialStorePurchase({ platform, productId }) {
  const nativePlatform = detectNativeStorePlatform();
  const targetPlatform = nativePlatform !== 'web' ? nativePlatform : platform;

  // 1. RevenueCat Capacitor SDK (Official cross-platform App Store + Google Play)
  const rcPlugin = window.Capacitor?.Plugins?.Purchases;
  if (rcPlugin?.purchaseStoreProduct) {
    const purchaseRes = await rcPlugin.purchaseStoreProduct({ productIdentifier: productId });
    const receiptData =
      purchaseRes?.transaction?.transactionReceipt ||
      purchaseRes?.customerInfo?.originalAppUserId ||
      purchaseRes?.purchaseToken ||
      '';
    return verifyIapReceiptOnServer({
      platform: targetPlatform,
      productId,
      receiptData,
    });
  }

  // 2. Native Capacitor InAppPurchases plugin (StoreKit / Google Play Billing)
  const iapPlugin = window.Capacitor?.Plugins?.InAppPurchases;
  if (iapPlugin?.purchaseProduct) {
    const res = await iapPlugin.purchaseProduct({ productId });
    return verifyIapReceiptOnServer({
      platform: targetPlatform,
      productId,
      receiptData: res?.receipt || res?.purchaseToken || '',
    });
  }

  // 3. No native store runtime available on desktop web -> NEVER allow fake/sandbox checkout!
  return {
    ok: false,
    requiresNativeStore: true,
    error:
      'Thanh toán chính thức chỉ thực hiện trên ứng dụng VNCHAT cài từ App Store (iOS) hoặc Google Play (Android). Nếu bạn vừa thanh toán trên điện thoại, bấm "Đồng bộ tự động từ Server Store" để nhận dữ liệu ngay!',
  };
}

// Pull live verified VIP entitlements & Wallet top-ups directly from Apple / Google / RevenueCat servers!
export async function syncOfficialStoreEntitlements(platform = 'auto') {
  return syncStorePurchasesOnServer(platform);
}
