'use popup';
import {attachLogicalIntoCountryList} from '../../vpn/attachLogicalIntoCountryList';
import type {Logical} from '../../vpn/Logical';
import type {CountryList} from '../../components/countryList';

export const prepareCountryList = (
	userTier: number,
	_hasAccessToPaidServers: boolean,
	logicals: Logical[],
	countries: CountryList,
	freeCountries: Record<string, true>,
) => {
	logicals.forEach((logical) => {
		// Free-only fork: ignore paid servers completely
		if (logical.Tier > 0) {
			return;
		}

		freeCountries[logical.ExitCountry] = true;

		attachLogicalIntoCountryList(userTier, logical, countries);
	});
};
