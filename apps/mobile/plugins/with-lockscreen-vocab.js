const fs = require('node:fs');
const path = require('node:path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_DATA_SYNC',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.POST_NOTIFICATIONS',
];

const PACKAGE_MARKER = 'add(LockScreenVocabPackage())';

function ensurePermission(manifestRoot, name) {
  manifestRoot['uses-permission'] = manifestRoot['uses-permission'] ?? [];
  const exists = manifestRoot['uses-permission'].some((p) => p.$?.['android:name'] === name);
  if (!exists) {
    manifestRoot['uses-permission'].push({ $: { 'android:name': name } });
  }
}

function upsertByName(list, item) {
  const name = item.$['android:name'];
  const idx = list.findIndex((entry) => entry.$?.['android:name'] === name);
  if (idx >= 0) {
    list[idx] = item;
  } else {
    list.push(item);
  }
}

function applyLockScreenManifest(androidManifest) {
  const root = androidManifest.manifest;
  for (const perm of PERMISSIONS) {
    ensurePermission(root, perm);
  }

  const app = root.application?.[0];
  if (!app) {
    throw new Error(
      '[with-lockscreen-vocab] Không tìm thấy thẻ <application> trong AndroidManifest',
    );
  }

  app.activity = app.activity ?? [];
  upsertByName(app.activity, {
    $: {
      'android:name': '.LockScreenVocabActivity',
      'android:exported': 'false',
      'android:launchMode': 'singleTop',
      'android:excludeFromRecents': 'true',
      'android:taskAffinity': '',
      'android:showWhenLocked': 'true',
      'android:screenOrientation': 'portrait',
      'android:theme': '@android:style/Theme.Material.NoActionBar',
    },
  });

  app.service = app.service ?? [];
  upsertByName(app.service, {
    $: {
      'android:name': '.LockScreenVocabService',
      'android:exported': 'false',
      'android:foregroundServiceType': 'dataSync',
    },
  });

  app.receiver = app.receiver ?? [];
  upsertByName(app.receiver, {
    $: {
      'android:name': '.LockScreenBootReceiver',
      'android:exported': 'false',
    },
    'intent-filter': [
      {
        action: [
          { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
          { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
        ],
      },
    ],
  });

  return androidManifest;
}

function applyLockScreenPackage(contents) {
  if (contents.includes(PACKAGE_MARKER)) return contents;
  const anchor = /(PackageList\(this\)\.packages\.apply\s*\{)/;
  if (!anchor.test(contents)) {
    throw new Error(
      '[with-lockscreen-vocab] Không tìm thấy PackageList(this).packages.apply trong MainApplication.kt',
    );
  }
  return contents.replace(anchor, `$1\n          ${PACKAGE_MARKER}`);
}

function copyKotlinSources(platformProjectRoot, androidPackage) {
  const srcDir = path.join(__dirname, 'lockscreen-vocab');
  const destDir = path.join(
    platformProjectRoot,
    'app',
    'src',
    'main',
    'java',
    ...androidPackage.split('.'),
  );
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of fs.readdirSync(srcDir)) {
    if (!file.endsWith('.kt')) continue;
    const raw = fs.readFileSync(path.join(srcDir, file), 'utf8');
    const updated = raw.replace(/^package com\.engoats\.mobile/m, `package ${androidPackage}`);
    fs.writeFileSync(path.join(destDir, file), updated, 'utf8');
  }
}

const withLockScreenVocab = (config) => {
  const step1 = withAndroidManifest(config, (cfg) => {
    cfg.modResults = applyLockScreenManifest(cfg.modResults);
    return cfg;
  });

  const step2 = withMainApplication(step1, (cfg) => {
    cfg.modResults.contents = applyLockScreenPackage(cfg.modResults.contents);
    return cfg;
  });

  return withDangerousMod(step2, [
    'android',
    (cfg) => {
      const pkg = cfg.android?.package ?? 'com.engoats.mobile';
      copyKotlinSources(cfg.modRequest.platformProjectRoot, pkg);
      return cfg;
    },
  ]);
};

module.exports = withLockScreenVocab;
module.exports.applyLockScreenManifest = applyLockScreenManifest;
module.exports.applyLockScreenPackage = applyLockScreenPackage;
