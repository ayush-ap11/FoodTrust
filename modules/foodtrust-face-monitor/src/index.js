"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isFoodTrustFaceMonitorAvailable = isFoodTrustFaceMonitorAvailable;
exports.getFoodTrustFaceMonitorView = getFoodTrustFaceMonitorView;
const expo_modules_core_1 = require("expo-modules-core");
let cachedNativeAvailable = null;
function isFoodTrustFaceMonitorAvailable() {
    if (cachedNativeAvailable !== null)
        return cachedNativeAvailable;
    try {
        const mod = (0, expo_modules_core_1.requireOptionalNativeModule)('FoodTrustFaceMonitor');
        cachedNativeAvailable = Boolean(mod?.isNativeDetectorAvailable?.());
        return cachedNativeAvailable;
    }
    catch {
        cachedNativeAvailable = false;
        return false;
    }
}
function getFoodTrustFaceMonitorView() {
    if (!isFoodTrustFaceMonitorAvailable())
        return null;
    try {
        return (0, expo_modules_core_1.requireNativeViewManager)('FoodTrustFaceMonitor');
    }
    catch {
        return null;
    }
}
