import { forgetContentCopy } from '../../shared/api/content';
import { reloadDocument } from '../../shared/lib/reload-document';
import { showBootFailed } from './boot-screens';

// The views failed on the content they got, which may be a damaged copy: without it, the reload
// asks the server for the content again.
export async function failBoot(): Promise<void> {
  await forgetContentCopy();
  showBootFailed(reloadDocument);
}
