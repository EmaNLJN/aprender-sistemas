import '../../styles.css';
import '../pages/route/ui/route.css';
import '../pages/library/ui/library.css';
import '../pages/project/ui/project.css';
import '../pages/method/ui/method.css';
import '../pages/lab/ui/lab.css';
import '../pages/lab/ui/lab-page.css';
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

import { forgetContentCopy } from '../shared/api/content';
import { reloadDocument } from '../shared/lib/reload-document';
import { sessionStage, tokenStage } from './boot/account-stages';
import { showBootFailure } from './boot/boot-failure';
import { contentGate } from './boot/content-stage';
import { legacyViews } from './boot/legacy-views';
import { runBoot } from './boot/run-boot';
import { progressStage } from './progress-sync/progress-stage';

// qa/load-order-check.ts reads this call: a new stage goes here and in its table.
runBoot([tokenStage, sessionStage, contentGate, progressStage, legacyViews]).catch(
  (error: unknown) => {
    console.error('No se pudo iniciar el taller.', error);
    void showBootFailure({ forgetContentCopy, reloadDocument });
  },
);
