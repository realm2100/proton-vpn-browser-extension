'use popup';
import type {CountryList} from '../components/countryList';
import type {LogicalBag} from '../components/popup/getLogicalsCitiesAndFeatures';
import {prepareCountryList} from './overrides/prepareCountryList';
import {logicalServers} from '../vpn/logicalServers';
import {refreshLogicalLoads} from '../vpn/refreshLogicalLoads';
import {fetchLogicalsWithIncludedIds} from '../vpn/fetchLogicalsWithIncludedIds';
import {RequestPriority} from '../api/RequestPriority';
import {storage} from '../tools/storage';
import {
	autoHopSetting,
	isAutoHopEnabled,
	isKillSwitchEnabled,
	killSwitchSetting,
	OVERLOAD_LOAD_THRESHOLD,
} from './settings';
import {initFavoriteCountry} from './favoriteCountry';

interface ForkPopupContext {
	area: HTMLElement;
	userTier: number;
	logicals: LogicalBag;
	countries: CountryList;
	freeCountries: Record<string, true>;
	refresh: () => void;
}

const createFeatureToggleBlock = (
	idClass: string,
	title: string,
	description: string,
	iconPaths: string[],
	initialValue: boolean,
	onToggle: (nextValue: boolean) => Promise<void>,
): HTMLDivElement => {
	const block = document.createElement('div');
	block.className = `action-block ${idClass}`;

	const row = document.createElement('div');
	row.className = 'action-description';

	const svgNS = 'http://www.w3.org/2000/svg';
	const icon = document.createElementNS(svgNS, 'svg');
	icon.setAttribute('class', 'action-icon small-icon');
	icon.setAttribute('viewBox', '0 0 24 24');
	icon.setAttribute('role', 'img');
	icon.setAttribute('focusable', 'false');
	icon.setAttribute('aria-hidden', 'true');

	iconPaths.forEach((d) => {
		const path = document.createElementNS(svgNS, 'path');
		path.setAttribute('fill-rule', 'evenodd');
		path.setAttribute('clip-rule', 'evenodd');
		path.setAttribute('d', d);
		icon.appendChild(path);
	});

	const textCol = document.createElement('div');
	textCol.className = 'action-text';

	const titleWrap = document.createElement('div');
	const strong = document.createElement('strong');
	strong.textContent = title;
	titleWrap.appendChild(strong);

	const descEl = document.createElement('div');
	descEl.className = 'weak-text';
	descEl.textContent = description;

	textCol.append(titleWrap, descEl);

	const toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = `toggle${initialValue ? ' activated' : ''}`;
	toggle.setAttribute('aria-pressed', String(initialValue));
	toggle.title = title;

	let enabled = initialValue;

	toggle.addEventListener('click', async () => {
		enabled = !enabled;
		toggle.classList.toggle('activated', enabled);
		toggle.setAttribute('aria-pressed', String(enabled));
		await onToggle(enabled);
	});

	row.append(icon, textCol, toggle);
	block.appendChild(row);

	return block;
};

const injectRefreshLoadsButton = ({
	area,
	userTier,
	logicals,
	countries,
	freeCountries,
	refresh,
}: ForkPopupContext): void => {
	const filtersBar = area.querySelector<HTMLDivElement>('.filters-bar');

	if (!filtersBar || filtersBar.querySelector('.refresh-loads-button')) {
		return;
	}

	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'refresh-loads-button';
	button.title = 'Refresh server loads';
	button.setAttribute('aria-label', 'Refresh server loads');

	const svgNS = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(svgNS, 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('class', 'small-icon');
	svg.setAttribute('aria-hidden', 'true');
	const path = document.createElementNS(svgNS, 'path');
	path.setAttribute('fill-rule', 'evenodd');
	path.setAttribute('clip-rule', 'evenodd');
	path.setAttribute(
		'd',
		'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z',
	);
	svg.appendChild(path);
	button.appendChild(svg);

	let loading = false;

	button.addEventListener('click', async () => {
		if (loading) {
			return;
		}

		loading = true;
		button.classList.add('loading');
		button.disabled = true;

		try {
			const cache = await logicalServers.get();
			let updatedLogicals = cache?.value;

			if (cache?.statusId && cache.value?.length) {
				// Bypass the 60s binary status cache on explicit manual refresh
				await storage.removeItem('binary-server-status-' + cache.statusId);
				await refreshLogicalLoads(cache, RequestPriority.NORMAL);
				updatedLogicals = cache.value;
			} else {
				updatedLogicals = await fetchLogicalsWithIncludedIds(
					cache,
					RequestPriority.NORMAL,
				);
			}

			if (updatedLogicals?.length) {
				logicals.setIfNotEmpty(updatedLogicals);

				Object.keys(countries).forEach((key) => {
					delete countries[key];
				});
				Object.keys(freeCountries).forEach((key) => {
					delete freeCountries[key];
				});

				prepareCountryList(
					userTier,
					false,
					updatedLogicals,
					countries,
					freeCountries,
				);
				refresh();
			}
		} catch {
			/* ignore transient refresh failure */
		} finally {
			loading = false;
			button.classList.remove('loading');
			button.disabled = false;
		}
	});

	filtersBar.appendChild(button);
};

const injectFeatureToggles = async (area: HTMLElement): Promise<void> => {
	const featuresPage = area.querySelector<HTMLDivElement>(
		'[data-page="features"]',
	);

	if (!featuresPage || featuresPage.querySelector('.fork-auto-hop-block')) {
		return;
	}

	const [autoHopEnabled, killSwitchEnabled] = await Promise.all([
		isAutoHopEnabled(),
		isKillSwitchEnabled(),
	]);

	const autoHopBlock = createFeatureToggleBlock(
		'fork-auto-hop-block',
		'Auto-hop overloaded servers',
		`Automatically switch to a less loaded free server if the current server reaches ${OVERLOAD_LOAD_THRESHOLD}% load or stalls.`,
		[
			'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z',
		],
		autoHopEnabled,
		async (value) => {
			await autoHopSetting.setValue(value);
		},
	);

	const killSwitchBlock = createFeatureToggleBlock(
		'fork-kill-switch-block',
		'Strict Kill Switch',
		'Block all non-local internet traffic whenever the VPN is disconnected to prevent IP leaks (Proton API stays reachable to reconnect).',
		[
			'M12 2 4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3Zm0 17.92c-3.45-1.08-6-4.73-6-8.83V6.3l6-2.25 6 2.25v4.79c0 4.1-2.55 7.75-6 8.83Z',
		],
		killSwitchEnabled,
		async (value) => {
			await killSwitchSetting.setValue(value);
		},
	);

	const autoConnectBlock = featuresPage.querySelector(
		'.auto-connect-action-block',
	);

	if (autoConnectBlock?.parentNode) {
		autoConnectBlock.after(autoHopBlock, killSwitchBlock);
	} else {
		featuresPage.append(autoHopBlock, killSwitchBlock);
	}
};

export const initForkPopup = (context: ForkPopupContext): void => {
	injectRefreshLoadsButton(context);
	initFavoriteCountry(context.area);
	void injectFeatureToggles(context.area);
};
