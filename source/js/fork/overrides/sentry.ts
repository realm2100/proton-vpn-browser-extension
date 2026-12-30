import type {CacheItem, CacheWrappedValue} from '../../tools/storage';
import {storage} from '../../tools/storage';
import {isInBackground} from '../../context/isInBackground';
import type {Toggle} from '../../vpn/features/Toggle';

export const crashReportOptOut = storage.item<{value: boolean}>(
	'crash-reports-disabled',
);

const reverseKey = 'crash-reports-enabled';

export const crashReportOptIn: CacheItem<Toggle & CacheWrappedValue<boolean>> =
	{
		key: reverseKey,
		async get(): Promise<CacheWrappedValue<boolean> | undefined> {
			return {time: Date.now(), value: false};
		},
		async getOnceNoLongerFetching(): Promise<
			CacheWrappedValue<boolean> | undefined
		> {
			return {time: Date.now(), value: false};
		},
		async load(): Promise<Partial<CacheWrappedValue<boolean>>> {
			return {value: false};
		},
		async set(): Promise<void> {},
		async setValue(): Promise<void> {},
		async remove(): Promise<void> {},
		async transaction(): Promise<void> {},
		async transactionValue(): Promise<void> {},
	};

export const getContentTypeHeaders = (): HeadersInit => ({});

export const getExtensionContext = (): string => {
	if (isInBackground()) {
		return 'background';
	}

	return (
		window.location.pathname
			.split('/')
			.pop()
			?.replace(/\.html$/, '') || 'unknown'
	);
};

export const initSentry = (): undefined => undefined;

export type ErrorContext = {
	tags?: Record<string, string>;
	extra?: Record<string, unknown>;
};

export const handleError = (
	_error: unknown,
	_sampleRate?: number,
	_context?: ErrorContext,
): void => {};

export const watchWithSentry = <T>(action: () => T): T => action();

export const watchPromiseWithSentry = async <T>(
	action: () => Promise<T>,
): Promise<T> => await action();
