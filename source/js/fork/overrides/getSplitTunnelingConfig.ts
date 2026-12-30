import {getDomainFilterList} from '../../vpn/getDomainFilterList';
import type {
	StoredWebsiteFilterList,
	SplitTunnelingMode,
} from '../../vpn/WebsiteFilter';
import {defaultSplitTunnelingMode} from '../../vpn/SplitTunnelingDomainManager';

export interface SplitTunnelingConfig {
	mode: SplitTunnelingMode;
	filteredDomains: string[];
}

export const getSplitTunnelingConfig = (
	_userTier: number,
	splitTunneling: StoredWebsiteFilterList,
): SplitTunnelingConfig =>
	splitTunneling.enabled !== false
		? {
				mode: splitTunneling.mode || defaultSplitTunnelingMode,
				filteredDomains: getDomainFilterList(
					splitTunneling.value.filter(
						(domain) =>
							(domain.mode || defaultSplitTunnelingMode) ===
							(splitTunneling.mode || defaultSplitTunnelingMode),
					),
				),
			}
		: {
				mode: defaultSplitTunnelingMode,
				filteredDomains: [],
			};
