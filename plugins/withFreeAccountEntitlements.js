const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

/**
 * A free Apple ID (SideStore / Sideloadly) cannot provision keychain access
 * groups, app groups, push, or iCloud. Strip those if a dependency adds them.
 * expo-secure-store works with the app's default keychain and does not need
 * an access group. See README.
 */
const FORBIDDEN_ENTITLEMENTS = [
  'keychain-access-groups',
  'com.apple.security.application-groups',
  'com.apple.developer.associated-domains',
  'aps-environment',
  'com.apple.developer.aps-environment',
  'com.apple.developer.icloud-container-identifiers',
  'com.apple.developer.ubiquity-kvstore-identifier',
  'com.apple.developer.icloud-services',
  'com.apple.developer.icloud-container-environment',
  'com.apple.developer.applesignin',
];

function withFreeAccountEntitlements(config) {
  config = withEntitlementsPlist(config, (mod) => {
    for (const key of FORBIDDEN_ENTITLEMENTS) {
      delete mod.modResults[key];
    }
    return mod;
  });
  config = withInfoPlist(config, (mod) => {
    delete mod.modResults.UIBackgroundModes;
    return mod;
  });
  return config;
}

module.exports = withFreeAccountEntitlements;
