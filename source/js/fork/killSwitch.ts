'use background';
/// <reference types="firefox-webext-browser"/>
import {proxyLocalNetworkExclusion} from '../config';
import {storagePrefix} from '../tools/storage';
import {setButton} from '../tools/browserAction';
import {
	isApiRequest,
	isExcludedFromProxy,
} from '../vpn/proxy/proxyExclusion';
import {isBrowserDnsOverHttpsRequest} from '../vpn/proxy/isBrowserDnsOverHttpsRequest';
import {waiterHostProxyInfo} from '../vpn/proxy/waiterHost';
import type {ProxyInfo} from '../vpn/proxy/ProxyInfo';
import {
	getCurrentStateIfDefined,
	isCurrentStateConnected,
} from '../vpn/state/stateStore';
import {isKillSwitchEnabled, killSwitchSetting} from './settings';
import OnRequestDetails = browser.proxy._OnRequestDetails;

let killSwitchActive = false;
let killSwitchInitialized = false;
let killSwitchReadyPromise: Promise<void> | undefined;

export const getKillSwitchActive = (): boolean => killSwitchActive;

const refreshDisconnectedBadge = (): void => {
	const state = getCurrentStateIfDefined();

	if (!state || isCurrentStateConnected()) {
		return;
	}

	if (state.name === 'loggedout') {
		setButton('loggedOut');
	} else {
		setButton('off');
	}
};

const ensureKillSwitchLoaded = (): Promise<void> => {
	killSwitchReadyPromise ??= isKillSwitchEnabled()
		.then((enabled) => {
			killSwitchActive = enabled;
			killSwitchInitialized = true;
			refreshDisconnectedBadge();
		})
		.catch(() => {
			killSwitchInitialized = true;
		});

	return killSwitchReadyPromise;
};

export const initKillSwitch = (): void => {
	void ensureKillSwitchLoaded();

	const storageKey = storagePrefix + killSwitchSetting.key;

	chrome.storage?.onChanged?.addListener((changes) => {
		const change = changes[storageKey];

		if (!change) {
			return;
		}

		const nextValue = (change.newValue as {value?: boolean} | undefined)?.value;
		killSwitchActive = Boolean(nextValue);
		killSwitchInitialized = true;
		refreshDisconnectedBadge();
	});
};

const evaluateKillSwitch = (
	requestInfo: OnRequestDetails,
): ProxyInfo | null | undefined => {
	if (!killSwitchActive) {
		return undefined;
	}

	// Keep Proton API and browser DoH reachable so the user can sign in / reconnect
	if (isApiRequest(requestInfo) || isBrowserDnsOverHttpsRequest(requestInfo)) {
		return null;
	}

	// Allow LAN / localhost exclusions
	if (isExcludedFromProxy(requestInfo, true, proxyLocalNetworkExclusion)) {
		return null;
	}

	return waiterHostProxyInfo;
};

/**
 * When Strict Kill Switch is enabled and the VPN is not connected, block all
 * non-local, non-Proton-API requests fail-closed via the dead-end waiter host.
 * Awaits initial storage load on cold start so no early requests slip through.
 */
export const handleKillSwitchProxyRequest = (
	requestInfo: OnRequestDetails,
): ProxyInfo | null | undefined | Promise<ProxyInfo | null | undefined> => {
	if (killSwitchInitialized) {
		return evaluateKillSwitch(requestInfo);
	}

	return ensureKillSwitchLoaded().then(() => evaluateKillSwitch(requestInfo));
};
