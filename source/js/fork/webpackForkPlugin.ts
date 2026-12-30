import {dirname, resolve} from 'path';
import type {Compiler} from 'webpack';

/**
 * Replaces selected upstream modules with isolated fork implementations in
 * `source/js/fork/overrides/` at bundle time so the upstream files themselves
 * stay untouched for conflict-free rebases.
 */
export const createForkOverridePlugin = (rootDir: string) => {
	const overridesDir = resolve(rootDir, 'source/js/fork/overrides');

	const replacements = new Map<string, string>([
		[
			resolve(rootDir, 'source/js/tools/sentry.ts'),
			resolve(overridesDir, 'sentry.ts'),
		],
		[
			resolve(rootDir, 'source/js/tools/telemetry.ts'),
			resolve(overridesDir, 'telemetry.ts'),
		],
		[
			resolve(rootDir, 'source/js/vpn/features/CrashReports.ts'),
			resolve(overridesDir, 'CrashReports.ts'),
		],
		[
			resolve(rootDir, 'source/js/featureFlag/getFeatureFlag.ts'),
			resolve(overridesDir, 'getFeatureFlag.ts'),
		],
		[
			resolve(rootDir, 'source/js/vpn/getSplitTunnelingConfig.ts'),
			resolve(overridesDir, 'getSplitTunnelingConfig.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/locationList.ts'),
			resolve(overridesDir, 'locationList.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/fastestCountry.ts'),
			resolve(overridesDir, 'fastestCountry.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/aboutFreeConnections.ts'),
			resolve(overridesDir, 'aboutFreeConnections.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/configureQuickConnectButton.ts'),
			resolve(overridesDir, 'configureQuickConnectButton.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/getLogicalFromButton.ts'),
			resolve(overridesDir, 'getLogicalFromButton.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/popup/prepareCountryList.ts'),
			resolve(overridesDir, 'prepareCountryList.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/popup/finishPopupRendering.ts'),
			resolve(overridesDir, 'finishPopupRendering.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/popup/initializeUpSell.ts'),
			resolve(overridesDir, 'initializeUpSell.ts'),
		],
		[
			resolve(rootDir, 'source/js/components/modals/ratingModal.ts'),
			resolve(overridesDir, 'ratingModal.ts'),
		],
		[
			resolve(rootDir, 'source/js/notifications/getNotifications.ts'),
			resolve(overridesDir, 'getNotifications.ts'),
		],
		[
			resolve(rootDir, 'source/js/vpn/ServerRotator.ts'),
			resolve(overridesDir, 'ServerRotator.ts'),
		],
		[
			resolve(rootDir, 'source/js/vpn/getLoadsMaxAge.ts'),
			resolve(overridesDir, 'getLoadsMaxAge.ts'),
		],
		[
			resolve(rootDir, 'source/js/vpn/proxy/isBrowserDnsOverHttpsRequest.ts'),
			resolve(overridesDir, 'isBrowserDnsOverHttpsRequest.ts'),
		],
		[
			resolve(rootDir, 'source/js/vpn/proxy/getProxyInfoForRequest.ts'),
			resolve(overridesDir, 'getProxyInfoForRequest.ts'),
		],
	]);

	return {
		apply(compiler: Compiler) {
			compiler.hooks.normalModuleFactory.tap('ForkOverridePlugin', (nmf) => {
				nmf.hooks.afterResolve.tap('ForkOverridePlugin', (resolveData) => {
					const resource = resolveData?.createData?.resource;

					if (!resource) {
						return;
					}

					const replacement = replacements.get(resource);

					if (replacement) {
						resolveData.createData.resource = replacement;
						resolveData.createData.userRequest = replacement;
						resolveData.createData.context = dirname(replacement);

						if (resolveData.createData.resourceResolveData) {
							resolveData.createData.resourceResolveData.path = replacement;
						}
					}
				});
			});
		},
	};
};
