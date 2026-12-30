'use background';
import {milliSeconds} from '../tools/milliSeconds';
import {storage} from '../tools/storage';
import {triggerPromise} from '../tools/triggerPromise';
import {emitNotification} from '../notifications/emitNotification';
import {getCountryAndCoordinates} from '../account/getLocation';
import {logicalServers} from '../vpn/logicalServers';
import {refreshLogicalLoads} from '../vpn/refreshLogicalLoads';
import {isLogicalConnectable} from '../vpn/isLogicalConnectable';
import {isLogicalUp} from '../vpn/getLogicals';
import {pickServerInLogical} from '../vpn/pickServerInLogical';
import {Feature} from '../vpn/Feature';
import {current, isCurrentStateConnected} from '../vpn/state/stateStore';
import {connectLogical} from '../vpn/state/actions';
import {RequestPriority} from '../api/RequestPriority';
import type {Coordinates} from '../tools/Coordinates';
import type {Logical} from '../vpn/Logical';
import type {Server} from '../vpn/Server';
import {isAutoHopEnabled, OVERLOAD_LOAD_THRESHOLD} from './settings';

const CHECK_INTERVAL_MS = milliSeconds.fromMinutes(2);
const MIN_LOAD_REFRESH_AGE_MS = milliSeconds.fromSeconds(55);
const HOP_COOLDOWN_MS = milliSeconds.fromSeconds(30);
const STALL_WINDOW_MS = milliSeconds.fromSeconds(20);
const STALL_ERROR_THRESHOLD = 3;

const proxyStallErrors = new Set([
	'NS_ERROR_PROXY_CONNECTION_REFUSED',
	'NS_ERROR_UNKNOWN_PROXY_HOST',
	'NS_ERROR_NET_TIMEOUT',
	'NS_ERROR_NET_TIMEOUT_EXTERNAL',
	'NS_ERROR_NET_RESET',
	'NS_ERROR_CONNECTION_REFUSED',
	'net::ERR_PROXY_CONNECTION_FAILED',
	'net::ERR_TUNNEL_CONNECTION_FAILED',
	'net::ERR_TIMED_OUT',
]);

let hopping = false;
let lastHopTime = 0;
let lastPeriodicCheck = 0;
let recentProxyErrors: number[] = [];

const pickBestFreeCandidate = (
	logicals: Logical[],
	userCountry: string,
	userLocation: Partial<Coordinates>,
	excludeId: Logical['ID'] | undefined,
	preferCountry: string | undefined,
): {logical: Logical; server: Server} | undefined => {
	const candidates = logicals
		.filter(
			(logical) =>
				logical.Tier <= 0 &&
				(logical.Features & Feature.SECURE_CORE) === 0 &&
				logical.ID !== excludeId &&
				isLogicalConnectable(logical) &&
				isLogicalUp(logical, userCountry, userLocation),
		)
		.sort((a, b) => (a.Load ?? 100) - (b.Load ?? 100));

	if (candidates.length === 0) {
		return undefined;
	}

	// Prefer a healthy low-load server in the same country before hopping countries
	const sameCountry = preferCountry
		? candidates.find(
				(l) => l.ExitCountry === preferCountry && (l.Load ?? 100) < 85,
			)
		: undefined;

	const chosen = sameCountry ?? candidates[0];

	if (!chosen) {
		return undefined;
	}

	const server = pickServerInLogical(chosen);

	if (!server?.Domain) {
		return undefined;
	}

	return {logical: chosen, server};
};

export const checkOverloadAndHop = async (
	forceStallHop = false,
): Promise<boolean> => {
	if (hopping || !isCurrentStateConnected()) {
		return false;
	}

	const now = Date.now();

	if (now - lastHopTime < HOP_COOLDOWN_MS) {
		return false;
	}

	if (!(await isAutoHopEnabled())) {
		return false;
	}

	if (typeof navigator === 'object' && navigator.onLine === false) {
		return false;
	}

	hopping = true;

	try {
		const activeServer = current()?.data?.server;

		if (!activeServer?.id || !isCurrentStateConnected()) {
			return false;
		}

		const cache = await logicalServers.get();

		if (!cache?.value?.length) {
			return false;
		}

		const loadAge = Date.now() - (cache.lastLoadUpdate ?? 0);

		if (forceStallHop && cache.statusId) {
			await storage.removeItem('binary-server-status-' + cache.statusId);
		}

		if (forceStallHop || loadAge >= MIN_LOAD_REFRESH_AGE_MS) {
			await refreshLogicalLoads(cache, RequestPriority.BACKGROUND).catch(
				() => {},
			);
		}

		if (!isCurrentStateConnected()) {
			return false;
		}

		const {country, coordinates} = await getCountryAndCoordinates();
		const currentLogical = cache.value.find((l) => l.ID === activeServer.id);
		const currentLoad = currentLogical?.Load ?? 0;
		const isDown = currentLogical
			? !isLogicalUp(currentLogical, country, coordinates)
			: false;
		const isOverloaded = currentLoad >= OVERLOAD_LOAD_THRESHOLD;

		if (!forceStallHop && !isDown && !isOverloaded) {
			return false;
		}

		const candidate = pickBestFreeCandidate(
			cache.value,
			country,
			coordinates,
			activeServer.id,
			activeServer.exitCountry,
		);

		if (!candidate) {
			return false;
		}

		const nextLoad = Math.round(candidate.logical.Load ?? 0);

		// For overload hops, only switch if the target is meaningfully less loaded
		if (
			!forceStallHop &&
			!isDown &&
			nextLoad >= Math.min(85, currentLoad - 10)
		) {
			return false;
		}

		lastHopTime = Date.now();
		recentProxyErrors = [];

		await connectLogical(
			candidate.logical,
			candidate.server,
			activeServer.splitTunneling,
		);

		const reason = forceStallHop
			? `stalled server ${activeServer.name}`
			: isDown
				? `unavailable server ${activeServer.name}`
				: `overloaded server ${activeServer.name} (${Math.round(currentLoad)}%)`;

		emitNotification(
			'connected-server',
			`Auto-hopped from ${reason} to ${candidate.logical.Name} (${nextLoad}%)`,
		);

		return true;
	} catch {
		return false;
	} finally {
		hopping = false;
	}
};

export const recordForkProxyError = (error: string | undefined): void => {
	if (!error || !proxyStallErrors.has(error) || !isCurrentStateConnected()) {
		return;
	}

	const now = Date.now();
	recentProxyErrors = recentProxyErrors.filter(
		(ts) => now - ts <= STALL_WINDOW_MS,
	);
	recentProxyErrors.push(now);

	if (recentProxyErrors.length >= STALL_ERROR_THRESHOLD) {
		recentProxyErrors = [];
		triggerPromise(checkOverloadAndHop(true));
	}
};

let autoHopInitialized = false;

const maybePeriodicCheck = (): void => {
	if (!isCurrentStateConnected()) {
		return;
	}

	const now = Date.now();

	if (now - lastPeriodicCheck < CHECK_INTERVAL_MS) {
		return;
	}

	lastPeriodicCheck = now;
	triggerPromise(checkOverloadAndHop(false));
};

export const initAutoHop = (): void => {
	if (autoHopInitialized) {
		return;
	}

	autoHopInitialized = true;
	setInterval(maybePeriodicCheck, CHECK_INTERVAL_MS);

	// Firefox MV3 event pages suspend setInterval when idle; also run throttled
	// checks on tab activation and return from idle so auto-hop stays reliable.
	const globalBrowser = (
		typeof browser !== 'undefined' ? browser : chrome
	) as typeof chrome;
	globalBrowser.tabs?.onActivated?.addListener(maybePeriodicCheck);
	globalBrowser.idle?.onStateChanged?.addListener((newState) => {
		if (newState === 'active') {
			maybePeriodicCheck();
		}
	});
};
