import './fonts.css';
import '../../styles.css';
import './shell/shell.css';
import '../pages/route/ui/route.css';
import '../pages/library/ui/library.css';
import '../pages/project/ui/project.css';
import '../pages/method/ui/method.css';
import '../pages/lab/ui/lab.css';
import '../pages/lab/ui/lab-page.css';
import '../pages/lab/ui/map/lab-map.css';
import '../pages/lab/ui/exercise/exercise.css';
import '../pages/atlas/ui/atlas.css';
import '../pages/campaign/ui/campaign-page.css';
import '../pages/lab/ui/quest-explorers.css';
import '../pages/systems/ui/systems.css';
import '../shared/ui/form/form.css';
import '../entities/privacy-notice/ui/privacy-notice.css';
import '../features/sign-in/ui/access.css';
import '../features/progress-sync/ui/sync.css';
import '../features/progress-sync/ui/notices.css';
import '../pages/account/ui/account.css';
import '../pages/admin/ui/admin.css';

import { startTaller } from './boot/start-taller';

const container = document.getElementById('app-root');
if (container === null) throw new Error('Falta #app-root en frontend/src/index.html.');
void startTaller(container);
