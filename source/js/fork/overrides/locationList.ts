'use popup';
import {c} from '../../tools/translate';
import {countryList} from '../../components/countryList';
import {recentLocationsSlot} from '../../components/recentLocations';
import {countryListHeader} from '../../components/countryListHeader';
import {getLastChoices} from '../../vpn/lastChoice';
import type {CountryList} from '../../components/countryList';
import type {Recents} from '../../vpn/features/Recents';
import type {LoadedFeature} from '../../vpn/features/loadAllFeatures';
import type {UserContext} from '../../account/user/UserContext';

export const locationList = async (
	countries: CountryList,
	userContext: UserContext,
	secureCore: {value: boolean},
	recents: LoadedFeature<Recents>,
) => {
	return (
		(recents.config.value
			? recentLocationsSlot(await getLastChoices(), countries)
			: '') +
		(countryList(countries, userContext, secureCore, countryListHeader, true) ||
			`<p class="not-found">
				${c('Error').t`Unable to load the list`}<br />
				<small>${c('Error').t`Please check your connectivity`}</small>
			</p>`)
	);
};
