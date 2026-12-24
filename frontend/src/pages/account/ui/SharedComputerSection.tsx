import { useProgressSync } from '../../../features/progress-sync';
import { useSharedComputer } from '../model/shared-computer-context';
import SharedComputerOption from './SharedComputerOption';

const SharedComputerSection = () => {
  const sync = useProgressSync();
  const sharedComputer = useSharedComputer();
  if (sync === null || sharedComputer === null) return null;
  return <SharedComputerOption sync={sync} sharedComputer={sharedComputer} />;
};

export default SharedComputerSection;
