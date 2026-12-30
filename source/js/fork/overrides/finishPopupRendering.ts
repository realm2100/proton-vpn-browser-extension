'use popup';
import {configureGoToButtons} from '../../components/goToButton';
import {updateLastActivityTime} from '../../tools/activity';
import {getActivityCheckInterval} from '../../intervals';
import type {Notification} from '../../notifications/getNotifications';
import type {User} from '../../account/user/User';
import type {PmUser} from '../../account/user/PmUser';
import type {GetVpnStatus} from '../../promotions/promotionTelemetry';

export const finishPopupRendering = async (
	area: HTMLElement,
	goTo: (page: string) => void,
	_user: User | undefined,
	_activePromotionsPromise: Promise<Notification[]>,
	_getPmUser: () => Promise<PmUser | undefined>,
	_getVpnStatus: GetVpnStatus = () => 'off',
) => {
	configureGoToButtons(area, goTo);

	setTimeout(updateLastActivityTime, 1);
	setInterval(updateLastActivityTime, getActivityCheckInterval());
};
