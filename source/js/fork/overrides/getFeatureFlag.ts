import type {CacheWrappedValue, Fetching} from '../../tools/storage';
import {storage} from '../../tools/storage';

type FeatureRecord = Record<string, {enabled: boolean}>;
type FeatureRecordCache = CacheWrappedValue<FeatureRecord> & Fetching;

export const featureFlagCache =
	storage.item<FeatureRecordCache>('feature-flag');

const locallyEnabledFlags = new Set([
	'AntiFingerprintOptions',
	'AntiFingerprintInformation',
]);

export const getFeatureFlag = async (name: string): Promise<boolean> =>
	locallyEnabledFlags.has(name);
