'use popup';
import type {Logical} from '../vpn/Logical';
import {
	connectionAttributes,
	connectionButton,
	describeButton,
} from './connectionButton';
import {escapeHtml} from '../tools/escapeHtml';
import {c} from '../tools/translate';
import {isLogicalUp} from '../vpn/getLogicals';
import {Sorter} from '../tools/comp';
import {maintenanceIcon} from '../tools/maintenanceIcon';
import type {UserContext} from '../account/user/UserContext';

const getLoadColor = (load: number): string => {
	if (load <= 75) {
		return '#1ea885';
	}

	if (load <= 90) {
		return '#ff9900';
	}

	return '#f7607b';
};

const getStrokeAttributes = (logical?: Logical): string => {
	const load = logical?.Load || 0;

	return `
		stroke-dasharray="${Math.round(load)}, 100"
		style="stroke: ${getLoadColor(load)}"
	`;
};

const sorter = new Sorter<Logical, Logical>((l) => l)
	.asc('Load')
	.asc('Score')
	.asc('Name');

const sortByLoad = (logicals: Logical[]) => {
	const sortedLogicals = logicals.slice();
	sorter.sort(sortedLogicals);

	return sortedLogicals;
};

export const serverList = (
	userContext: UserContext,
	logicals: Logical[],
	upperTitle: string,
	_secureCore: boolean,
	skipSorting: boolean = false,
	extraConnectionAttributes: Record<string, string | number> = {},
) =>
	(skipSorting ? logicals : sortByLoad(logicals))
		.map((logical) => {
			const up = isLogicalUp(
				logical,
				userContext.country,
				userContext.location,
			);
			const serverName = logical.Name;
			const loadPercent = Math.round(logical.Load || 0);
			const connectionsAttributes: Record<string, string | number> = {
				id: logical.ID,
				...extraConnectionAttributes,
			};

			return `
				<div
					${
						up
							? `
							class="server connection-button-container"
							tabindex="0"
							role="button"
							${describeButton(c('Action: Server-level button').t`Connect to ${serverName}`)}
							${connectionAttributes(connectionsAttributes)}
							`
							: `class="server in-maintenance"`
					}
				>
					<div class="load-block" ${describeButton(loadPercent + '%')}>
						<div class="load-percentage">
							<svg viewBox="0 0 36 36" class="circular-chart">
								<path class="circle-bg"
									d="M18 2.0845
									  a 15.9155 15.9155 0 0 1 0 31.831
									  a 15.9155 15.9155 0 0 1 0 -31.831"
								/>
								<path class="circle"
									${getStrokeAttributes(logical)}
									d="M18 2.0845
									  a 15.9155 15.9155 0 0 1 0 31.831
									  a 15.9155 15.9155 0 0 1 0 -31.831"
								/>
							</svg>
						</div>
						<span class="load-text" style="color: ${getLoadColor(loadPercent)}">${loadPercent}%</span>
					</div>
					<div class="server-infos">
						<span
							class="server-name"
							data-server-id="${escapeHtml(`${logical.ID}`)}"
						>${serverName}</span>${
							logical.City &&
							(logical.Translations?.City || logical.City) !== upperTitle
								? ` &nbsp; <span
										class="city-name"
										${connectionAttributes({
											'english-city-name': logical.City,
											'country-code': logical.ExitCountry,
										})}
									>${escapeHtml(logical.Translations?.City || logical.City)}</span>`
								: ''
						}
					</div>
					<div class="flex-1 connect-text">
						${up ? c('Action').t`Connect` : ''}
					</div>
					<div class="button-box">
						${up ? connectionButton(connectionsAttributes) : maintenanceIcon}
					</div>
				</div>
			`;
		})
		.join('');
