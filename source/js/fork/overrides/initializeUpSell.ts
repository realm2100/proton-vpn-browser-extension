'use popup';
import {getUpdateError} from '../../tools/update';
import type {ApiError} from '../../api/ApiError';
import type {ErrorDump} from '../../vpn/ConnectionState';
import type {User} from '../../account/user/User';
import type {PopupConnectionState} from '../../components/popup/loadConnectionState';

export const initializeUpSell = async (
	connectionState: PopupConnectionState,
	_user: User,
	setError: (apiError: ApiError | Error | ErrorDump | undefined) => void,
) => {
	const updateError = await getUpdateError();

	if (updateError) {
		setError(updateError);

		return;
	}

	setError(connectionState.error);
};
