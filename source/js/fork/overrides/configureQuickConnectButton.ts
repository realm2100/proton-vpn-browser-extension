'use popup';
import {c, getCountryNameOrCode} from '../../tools/translate';
import {excludeLogicalsFromCurrentCountry} from '../../vpn/excludeLogicalsFromCurrentCountry';
import {filterLogicalsWithCurrentFeatures} from '../../vpn/filterLogicalsWithCurrentFeatures';
import {requireBestLogical, requireRandomLogical} from '../../vpn/getLogical';
import {isLogicalUp} from '../../vpn/getLogicals';
import {setLastChoice} from '../../vpn/lastChoice';
import {Feature} from '../../vpn/Feature';
import type {ServerRotator} from '../../vpn/ServerRotator';
import type {UserContext} from '../../account/user/UserContext';
import type {AllFeatures} from '../../vpn/features/AllFeatures';
import type {LogicalBag} from '../../components/popup/getLogicalsCitiesAndFeatures';
import type {PopupConnectionState} from '../../components/popup/loadConnectionState';
import type {PmUser} from '../../account/user/PmUser';
import type {Logical} from '../../vpn/Logical';
import {
	getCachedFavoriteCountry,
	loadFavoriteCountry,
	onFavoriteCountryChange,
} from '../favoriteCountry';

const pickLowestLoadLogicalInCountry = (
	logicals: Logical[],
	countryCode: string,
	userContext: UserContext,
	excludeLogicalId?: Logical['ID'],
): Logical | undefined => {
	const candidates = logicals
		.filter(
			(logical) =>
				logical.Tier <= 0 &&
				(logical.Features & Feature.SECURE_CORE) === 0 &&
				logical.ExitCountry === countryCode &&
				logical.ID !== excludeLogicalId &&
				isLogicalUp(logical, userContext.country, userContext.location),
		)
		.sort(
			(a, b) =>
				(a.Load ?? 100) - (b.Load ?? 100) ||
				(a.Score ?? Infinity) - (b.Score ?? Infinity),
		);

	return candidates[0];
};

export const configureQuickConnectButton = (
	quickConnectButton: HTMLButtonElement,
	errorSlot: HTMLElement,
	_serverRotator: ServerRotator | undefined,
	userContext: UserContext,
	features: AllFeatures,
	logicals: LogicalBag,
	connectionState: PopupConnectionState | undefined,
	_limitedUi: boolean,
	_showFreeQuickConnect: boolean,
	_isFreeTier: boolean,
	state: {connected: boolean},
	_getPmUser: () => Promise<PmUser | undefined>,
	connectToServer: (logical: Logical) => Promise<void>,
	errorHandler?: (error: Error) => void,
) => {
	let activeServerId: Logical['ID'] | undefined = connectionState?.server?.id;
	let activeCountry: string | undefined = connectionState?.server?.exitCountry;
	let updatingLabel = false;

	const syncButtonLabel = () => {
		if (!state.connected) {
			activeServerId = undefined;
			activeCountry = undefined;
		}

		const favCode = getCachedFavoriteCountry();

		if (!favCode) {
			return;
		}

		const currentCountry =
			connectionState?.server?.exitCountry || activeCountry;
		const countryName = getCountryNameOrCode(favCode);
		const nextLabel =
			state.connected && currentCountry === favCode
				? `Change server (★ ${countryName})`
				: `★ Connect to ${countryName}`;

		if (quickConnectButton.textContent !== nextLabel) {
			updatingLabel = true;
			quickConnectButton.textContent = nextLabel;
			updatingLabel = false;
		}
	};

	const labelObserver = new MutationObserver(() => {
		if (!updatingLabel) {
			syncButtonLabel();
		}
	});
	labelObserver.observe(quickConnectButton, {
		childList: true,
		characterData: true,
		subtree: true,
	});

	onFavoriteCountryChange((favCode) => {
		if (favCode) {
			syncButtonLabel();
		} else {
			updatingLabel = true;
			quickConnectButton.textContent = state.connected
				? c('Action').t`Change server`
				: c('Action').t`Connect`;
			updatingLabel = false;
		}
	});

	void loadFavoriteCountry().then(() => {
		syncButtonLabel();
	});

	quickConnectButton.textContent = c('Action').t`Connect`;

	quickConnectButton.addEventListener('click', async () => {
		errorSlot.innerHTML = '';

		if (!state.connected) {
			activeServerId = undefined;
			activeCountry = undefined;
		}

		const favCode = await loadFavoriteCountry();
		const currentCountry =
			connectionState?.server?.exitCountry || activeCountry;
		const currentId = connectionState?.server?.id || activeServerId;

		if (favCode) {
			const excludeId =
				state.connected && currentCountry === favCode ? currentId : undefined;
			const favoriteLogical = pickLowestLoadLogicalInCountry(
				logicals.get(),
				favCode,
				userContext,
				excludeId,
			);

			if (favoriteLogical) {
				setLastChoice({
					connected: true,
					exitCountry: favCode,
					excludedFeatures: Feature.SECURE_CORE,
				});
				activeServerId = favoriteLogical.ID;
				activeCountry = favoriteLogical.ExitCountry;
				await connectToServer(favoriteLogical);
				syncButtonLabel();

				return;
			}
		}

		if (state.connected) {
			const alienLogicals = excludeLogicalsFromCurrentCountry(
				logicals.get(),
				currentCountry,
			);
			const filteredLogicals = filterLogicalsWithCurrentFeatures(
				alienLogicals,
				userContext.tier,
				features.secureCore.config,
			);
			const logical = requireRandomLogical(
				filteredLogicals,
				userContext,
				errorHandler,
			);
			setLastChoice({
				connected: true,
				pick: 'random',
				excludedFeatures: Feature.SECURE_CORE,
			});
			activeServerId = logical.ID;
			activeCountry = logical.ExitCountry;

			await connectToServer(logical);
			syncButtonLabel();

			return;
		}

		const logical = requireBestLogical(
			filterLogicalsWithCurrentFeatures(
				logicals.get(),
				userContext.tier,
				features.secureCore.config,
			),
			userContext,
			errorHandler,
		);
		setLastChoice({
			connected: true,
			pick: 'fastest',
			excludedFeatures: Feature.SECURE_CORE,
		});
		activeServerId = logical.ID;
		activeCountry = logical.ExitCountry;

		await connectToServer(logical);
		syncButtonLabel();
	});
};
