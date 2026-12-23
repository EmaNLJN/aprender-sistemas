import '../../styles.css';
import '../pages/route/ui/route.css';
import '../pages/library/ui/library.css';
import '../pages/project/ui/project.css';
import '../pages/lab/ui/lab.css';
import '../pages/lab/ui/lab-page.css';
import '../pages/atlas/ui/atlas.css';
import '../pages/campaign/ui/campaign-page.css';
import '../pages/lab/ui/quest-explorers.css';
import '../pages/systems/ui/systems.css';

import { contentGate } from './boot/content-stage';
import { legacyViews } from './boot/legacy-views';
import { runBoot } from './boot/run-boot';

// qa/load-order-check.ts reads this call: a new stage goes here and in its table.
runBoot([contentGate, legacyViews]).catch((error: unknown) => {
  console.error('No se pudo iniciar el taller.', error);
});
