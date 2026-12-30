'use background';
/// <reference types="firefox-webext-browser"/>
import {
	excludeApiFromProxy,
	proxyLocalNetworkExclusion,
	scheme,
} from '../../config';
import {
	isExcludedFromProxy,
	isIncludedIntoProxy,
} from '../../vpn/proxy/proxyExclusion';
import {isBrowserDnsOverHttpsRequest} from './isBrowserDnsOverHttpsRequest';
import type {Credentials} from '../../account/credentials/Credentials';
import {
	getCredentials,
	getSynchronousCredentials,
} from '../../account/credentials/getConnectionCredentials';
import {readSession} from '../../account/readSession';
import {delay} from '../../tools/delay';
import {getBypassList} from '../../vpn/getBypassList';
import {getIncludeOnlyList} from '../../vpn/getIncludeOnlyList';
import {getBasicAuth} from '../../vpn/getBasicAuth';
import type {
	ConnectionState,
	SplitTunnelingConfig,
} from '../../vpn/ConnectionState';
import {SplitTunnelingMode} from '../../vpn/WebsiteFilter';
import type {ProxyInfo} from '../../vpn/proxy/ProxyInfo';
import {getProxyAuthCredentials} from '../../vpn/proxy/getProxyAuthCredentials';
import {warn} from '../../log/log';
import OnRequestDetails = browser.proxy._OnRequestDetails;

/**
 * Whether the request must skip the proxy according to split tunneling.
 *
 * On error, Exclude mode fails closed (uses proxy) and Include mode fails open
 * (direct, like any domain absent from the include list).
 */
const shouldBypassProxy = (
	requestDetails: OnRequestDetails,
	splitTunneling: SplitTunnelingConfig | undefined,
): boolean => {
	try {
		const bypassList = [
			...proxyLocalNetworkExclusion,
			...getBypassList(splitTunneling),
		];

		if (isExcludedFromProxy(requestDetails, excludeApiFromProxy, bypassList)) {
			return true;
		}

		return !isIncludedIntoProxy(
			requestDetails,
			excludeApiFromProxy,
			getIncludeOnlyList(splitTunneling),
		);
	} catch (error) {
		const isIncludeMode = splitTunneling?.mode === SplitTunnelingMode.Include;
		warn(
			`Split tunneling routing failed, ${isIncludeMode ? 'bypassing' : 'using'} proxy`,
			error,
		);

		return isIncludeMode;
	}
};

/**
 * Firefox proxy.onRequest routing for the connected state.
 *
 * Fork fix: bypass Firefox's own DNS-over-HTTPS (TRR) requests BEFORE checking
 * cachedCredentials so resolving the VPN proxy hostname (`node-*.protonvpn.net`)
 * or API host via DoH never deadlocks on the proxy itself.
 */
export const getProxyInfoForRequest = (
	requestDetails: OnRequestDetails,
	getData: () => ConnectionState['data'],
	onCredentialsFailure: (hasSession: boolean) => void,
): ProxyInfo | null | Promise<ProxyInfo> => {
	// Always allow Firefox's own DoH/TRR lookups direct so resolving the proxy
	// host itself never deadlocks when credentials are already cached
	if (isBrowserDnsOverHttpsRequest(requestDetails)) {
		return null;
	}

	// null rather than {type: 'direct'} which Firefox replaces with the
	// proxy.settings value (the waiter host dead-end) when there is one
	if (shouldBypassProxy(requestDetails, getData()?.server?.splitTunneling)) {
		return null;
	}

	const formatOutput = (newCredentials: Credentials | undefined) => {
		const data = getData();
		const config = {
			type: scheme,
			host: data?.server?.proxyHost,
			port: data?.server?.proxyPort,
			...getProxyAuthCredentials(data, newCredentials, requestDetails)
				?.authCredentials,
		} as ProxyInfo;

		if (config.username && config.password) {
			config.proxyAuthorizationHeader = getBasicAuth(
				config.username,
				config.password,
			);
		}

		return config;
	};
	const cachedCredentials = getSynchronousCredentials();

	if (cachedCredentials) {
		return formatOutput(cachedCredentials);
	}

	const tryCredentials = (retry: number): Promise<ProxyInfo> =>
		getCredentials(true).then((credentials) => {
			if (credentials) {
				return formatOutput(credentials);
			}

			return readSession().then((session) => {
				if (retry > 0) {
					return delay(400).then(() => tryCredentials(retry - 1));
				}

				onCredentialsFailure(!!session?.uid);

				// Fail closed via proxy.settings waiter host dead-end
				return {type: 'direct'};
			});
		});

	return tryCredentials(3);
};
