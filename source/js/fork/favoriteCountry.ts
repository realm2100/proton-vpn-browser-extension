'use popup';
import {getCountryNameOrCode} from '../tools/translate';
import {getFavoriteCountry, setFavoriteCountry} from './settings';

type FavoriteChangeListener = (countryCode: string | null) => void;

const listeners = new Set<FavoriteChangeListener>();
let currentFavorite: string | null = null;
let loaded = false;

export const getCachedFavoriteCountry = (): string | null => currentFavorite;

export const loadFavoriteCountry = async (): Promise<string | null> => {
	if (!loaded) {
		currentFavorite = await getFavoriteCountry();
		loaded = true;
	}

	return currentFavorite;
};

export const onFavoriteCountryChange = (
	listener: FavoriteChangeListener,
): (() => void) => {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
};

const notifyListeners = (): void => {
	listeners.forEach((listener) => listener(currentFavorite));
};

const updateStarButtonState = (
	button: HTMLButtonElement,
	countryCode: string,
): void => {
	const isFav = currentFavorite === countryCode;
	const countryName = getCountryNameOrCode(countryCode);
	button.classList.toggle('active', isFav);
	button.setAttribute('aria-pressed', String(isFav));
	button.title = isFav
		? `Remove ${countryName} as favorite country`
		: `Set ${countryName} as favorite country for Quick Connect`;
	button.setAttribute('aria-label', button.title);

	const block = button.closest('.country-block');

	if (block) {
		block.classList.toggle('favorite-country-block', isFav);
	}
};

const createStarButton = (
	countryCode: string,
	onToggle: () => void,
): HTMLButtonElement => {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'favorite-country-button';
	button.dataset['favoriteCountry'] = countryCode;

	const svgNS = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(svgNS, 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('class', 'star-icon');
	svg.setAttribute('aria-hidden', 'true');

	const path = document.createElementNS(svgNS, 'path');
	path.setAttribute(
		'd',
		'M12 2.75l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.64l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.75Z',
	);
	svg.appendChild(path);
	button.appendChild(svg);

	updateStarButtonState(button, countryCode);

	button.addEventListener('click', (event) => {
		event.preventDefault();
		event.stopPropagation();
		onToggle();
	});

	return button;
};

const decorateCountryRows = (serversEl: HTMLElement): void => {
	const headers = serversEl.querySelectorAll<HTMLElement>('.country-header');

	headers.forEach((header) => {
		const nameEl = header.querySelector<HTMLElement>(
			'.country-name[data-country-code]',
		);
		const buttonBox = header.querySelector<HTMLElement>('.button-box');
		const countryCode = nameEl?.dataset['countryCode'];

		if (!countryCode || !buttonBox) {
			return;
		}

		const existing = buttonBox.querySelector<HTMLButtonElement>(
			'.favorite-country-button',
		);

		if (existing) {
			updateStarButtonState(existing, countryCode);

			return;
		}

		const starButton = createStarButton(countryCode, () => {
			const nextFavorite =
				currentFavorite === countryCode ? null : countryCode;
			currentFavorite = nextFavorite;
			loaded = true;
			void setFavoriteCountry(nextFavorite);
			decorateCountryRows(serversEl);
			notifyListeners();
		});

		buttonBox.insertBefore(starButton, buttonBox.firstChild);
	});
};

export const initFavoriteCountry = (area: HTMLElement): void => {
	const serversEl = area.querySelector<HTMLElement>('#servers');

	if (!serversEl) {
		return;
	}

	let decorating = false;
	const observer = new MutationObserver(() => {
		if (!decorating) {
			safeDecorate();
		}
	});

	const safeDecorate = () => {
		if (decorating) {
			return;
		}

		decorating = true;

		try {
			decorateCountryRows(serversEl);
		} finally {
			observer.takeRecords();
			decorating = false;
		}
	};

	observer.observe(serversEl, {childList: true, subtree: true});

	void loadFavoriteCountry().then(() => {
		safeDecorate();
		notifyListeners();
	});
};
