'use popup';
import {getCountryFlag} from '../tools/getCountryFlag';
import type {Logical} from '../vpn/Logical';
import {connectionAttributes, describeButton} from './connectionButton';
import {c} from '../tools/translate';
import {isGroupUp, serverGroup} from './serverGroup';
import type {CountryItem} from './countryList';
import {hasSearchScore} from '../vpn/hasSearchScore';
import {expandButton} from './expendButton';
import {maintenanceIcon} from '../tools/maintenanceIcon';
import type {UserContext} from '../account/user/UserContext';
import {unsafeRandom} from '../tools/random';

type SectionBuilderHandler = {sectionBuilder?: Record<string, () => string>};

export const countryBlock = (
	userContext: UserContext,
	code: string,
	group: CountryItem,
	predicate: (servers: Logical[]) => Logical[],
	_secureCore: boolean,
	extraConnectionAttributes: Record<string, string | number> = {},
	showFlagOnGroups = false,
) => {
	const id = `expand-${code}-${`${unsafeRandom()}`.substring(2)}`;
	const up = isGroupUp(group, userContext);
	const exitCountryName = group.name;
	const canConnect = up;
	const open = hasSearchScore(group);
	const sectionBuilder =
		(window as SectionBuilderHandler).sectionBuilder ||
		((window as SectionBuilderHandler).sectionBuilder = {});
	sectionBuilder[id] = () =>
		serverGroup(
			userContext,
			code,
			group,
			predicate,
			false,
			showFlagOnGroups,
		);

	return `
	<div class="country-block">
		<div class="details-box ${open ? ' details-box-open' : ''}">
			<div class="details-box-summary connection-button-container">
				<div class="country-header list-item-box">
					<button
						class="flex flex-1 text-left connect-option${canConnect ? ' connect-clickable' : ''}"
						${describeButton(c('Action: Country-level button').t`Connect to ${exitCountryName}`)}
						${
							canConnect
								? connectionAttributes({
										...extraConnectionAttributes,
										exitCountry: code,
									})
								: ''
						}
					>
						<div class="country-flag">
							${getCountryFlag(code)}
						</div>
						<div class="country-name" data-country-code="${code}">
							${exitCountryName}
						</div>
						${
							typeof group.minLoad === 'number'
								? `<span class="country-load">${Math.round(group.minLoad)}%</span>`
								: ''
						}
						<div class="flex-1 connect-text">
							${canConnect ? c('Action').t`Connect` : ''}
						</div>
					</button>
					<div class="button-box">
						${up ? '' : maintenanceIcon}
						${expandButton(
							{
								exitCountry: code,
								upgradeNeeded: 0,
								expand: id,
							},
							c('Action').t`Select a city in ${exitCountryName}`,
						)}
					</div>
				</div>
			</div>
			<div
				class="details-box-body servers-list"
				id="${id}"
			></div>
		</div>
	</div>
	`;
};
