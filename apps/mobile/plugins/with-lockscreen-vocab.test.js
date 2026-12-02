const { applyLockScreenManifest, applyLockScreenPackage } = require('./with-lockscreen-vocab');

const MANIFEST = {
  manifest: {
    'uses-permission': [{ $: { 'android:name': 'android.permission.INTERNET' } }],
    application: [
      {
        $: { 'android:name': '.MainApplication' },
        activity: [{ $: { 'android:name': '.MainActivity' } }],
      },
    ],
  },
};

const MAIN_APP = `package com.engoats.mobile

class MainApplication : Application(), ReactApplication {
  override val reactHost: ReactHost by lazy {
    ExpoReactHostFactory.getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
        }
    )
  }
}`;

describe('with-lockscreen-vocab', () => {
  it('chèn đủ quyền, activity, service và receiver vào AndroidManifest', () => {
    const out = applyLockScreenManifest(JSON.parse(JSON.stringify(MANIFEST)));
    const perms = out.manifest['uses-permission'].map((p) => p.$['android:name']);
    expect(perms).toContain('android.permission.SYSTEM_ALERT_WINDOW');
    expect(perms).toContain('android.permission.FOREGROUND_SERVICE_DATA_SYNC');
    expect(perms).toContain('android.permission.POST_NOTIFICATIONS');

    const app = out.manifest.application[0];
    expect(app.activity.some((a) => a.$['android:name'] === '.LockScreenVocabActivity')).toBe(true);
    expect(app.service.some((s) => s.$['android:name'] === '.LockScreenVocabService')).toBe(true);
    expect(app.receiver.some((r) => r.$['android:name'] === '.LockScreenBootReceiver')).toBe(true);

    // Chạy lại không chèn trùng
    const again = applyLockScreenManifest(out);
    expect(
      again.manifest.application[0].service.filter(
        (s) => s.$['android:name'] === '.LockScreenVocabService',
      ),
    ).toHaveLength(1);
  });

  it('đăng ký LockScreenVocabPackage vào MainApplication.kt và không chèn trùng', () => {
    const once = applyLockScreenPackage(MAIN_APP);
    expect(once).toContain('add(LockScreenVocabPackage())');
    expect(applyLockScreenPackage(once)).toBe(once);
  });
});
