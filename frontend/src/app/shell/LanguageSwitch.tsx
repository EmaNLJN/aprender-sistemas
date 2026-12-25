import type { GuideLanguage } from '../../entities/guide';

interface LanguageSwitchProps {
  readonly active: GuideLanguage | null;
  onChoose(language: GuideLanguage): void;
}

const LanguageSwitch = ({ active, onChoose }: LanguageSwitchProps) => {
  const pressed = (language: GuideLanguage) => (active === null ? undefined : active === language);
  return (
    <div className="language-switch" role="group" aria-label="Lenguaje del recorrido">
      <button data-language="rust" aria-pressed={pressed('rust')} onClick={() => onChoose('rust')}>
        Rust <span className="recommended-dot" aria-hidden="true"></span>
      </button>
      <button data-language="go" aria-pressed={pressed('go')} onClick={() => onChoose('go')}>
        Go
      </button>
    </div>
  );
};

export default LanguageSwitch;
