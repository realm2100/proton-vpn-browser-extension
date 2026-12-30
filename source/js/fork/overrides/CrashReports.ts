import {crashReportOptIn} from './sentry';
import {ToggleFeature} from '../../vpn/features/ToggleFeature';
import {getFeatureConfig} from '../../vpn/features/getFeatureConfig';

export class CrashReports extends ToggleFeature {
	public static override async create() {
		return new CrashReports(await getFeatureConfig('crash-reports'));
	}

	override isAvailable() {
		return false;
	}

	override getDefault() {
		return {value: false};
	}

	override getCacheItem() {
		return crashReportOptIn;
	}
}
