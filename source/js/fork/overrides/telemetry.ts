import type {Logical} from '../../vpn/Logical';
import {Feature} from '../../vpn/Feature';
import {storage} from '../../tools/storage';

export const NO_VALUE = 'n/a';

export enum Event {
	VPN_CONNECTION = 'vpn_connection',
	VPN_DISCONNECTION = 'vpn_disconnection',
	UPSELL_DISPLAY = 'upsell_display',
	UPSELL_UPGRADE_ATTEMPT = 'upsell_upgrade_attempt',
	UPSELL_SUCCESS = 'upsell_success',
}

export enum EventOutcome {
	SUCCESS = 'success',
	FAILURE = 'failure',
	ABORTED = 'aborted',
}

export enum MeasurementGroup {
	CONNECTION = 'vpn.any.connection',
	UPSELL = 'vpn.any.upsell',
}

export const telemetryOptIn = storage.item<{value: boolean}>('telemetry');

export const getFeatureNames = (tier: number, features: number): string =>
	[
		tier ? null : 'free',
		features & Feature.TOR ? 'tor' : null,
		features & Feature.P2P ? 'p2p' : null,
		features & Feature.ULTRA ? 'ultra' : null,
		features & Feature.STREAMING ? 'streaming' : null,
	]
		.filter(Boolean)
		.sort()
		.join(',');

export const recordEvent = async (
	_group: MeasurementGroup,
	_event: Event,
	_dimensions: Record<string, string | number> = {},
	_logical?: Logical,
): Promise<boolean> => false;
