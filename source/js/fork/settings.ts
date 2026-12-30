import {storage} from '../tools/storage';

export const OVERLOAD_LOAD_THRESHOLD = 90;

export const autoHopSetting = storage.item<{value: boolean}>('fork-auto-hop');

export const killSwitchSetting =
	storage.item<{value: boolean}>('fork-kill-switch');

export const favoriteCountrySetting = storage.item<{value: string | null}>(
	'fork-favorite-country',
);

export const isAutoHopEnabled = async (): Promise<boolean> => {
	const stored = await autoHopSetting.get();

	return stored ? stored.value : true;
};

export const isKillSwitchEnabled = async (): Promise<boolean> => {
	const stored = await killSwitchSetting.get();

	return stored ? stored.value : false;
};

export const getFavoriteCountry = async (): Promise<string | null> => {
	const stored = await favoriteCountrySetting.get();

	return stored?.value || null;
};

export const setFavoriteCountry = async (
	countryCode: string | null,
): Promise<void> => {
	await favoriteCountrySetting.setValue(countryCode);
};
