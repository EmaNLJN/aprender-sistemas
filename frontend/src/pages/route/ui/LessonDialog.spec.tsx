import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import type { GuideData, GuideStep } from '../../../entities/guide';
import { findStep } from '../model/route-view';
import LessonDialog from './LessonDialog';

const guide = curriculum.guide as GuideData;

function step(id: string): GuideStep {
  const found = findStep(guide, id);
  if (!found) throw new Error(`missing step ${id}`);
  return found;
}

function renderLesson(props: Partial<ComponentProps<typeof LessonDialog>> = {}) {
  return render(
    <LessonDialog
      step={step('go-first-session')}
      language="go"
      resources={guide.resources}
      answer={undefined}
      completed={false}
      onAnswer={vi.fn()}
      onComplete={vi.fn()}
      onClose={vi.fn()}
      {...props}
    />,
  );
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

describe('LessonDialog', () => {
  it('KNOWN DEFECT labels the lesson with the active language, not with the language of the step (spec F9, FR-033)', () => {
    renderLesson({ language: 'rust' });
    expect(screen.getByText('RUST · UNA SESIÓN ORIENTATIVA')).toBeInTheDocument();
  });

  it('leaves out a resource that is no longer in the guide', () => {
    renderLesson({ step: { ...step('go-first-session'), resourceIds: ['gone', 'go-tour'] } });
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['A Tour of Go ↗']);
  });

  it('opens the resources in another tab without the opener', () => {
    renderLesson();
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('marks a stored wrong answer and explains it when it opens', () => {
    renderLesson({ answer: 0 });
    expect(
      screen.getByRole('button', { name: /Ejecutarlo una sola vez y mirar la salida\.$/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Revisemos la idea. La predicción te obliga a formular un modelo. Compararla con el resultado muestra dónde ese modelo necesita ajustes.',
    );
    expect(screen.getByRole('status')).not.toHaveClass('correct');
  });

  it('names the main action by whether the step was completed', () => {
    renderLesson({ completed: true });
    expect(screen.getByRole('button', { name: 'Volver a practicar' })).toBeInTheDocument();
  });

  it('reports one close when the student leaves it for later', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderLesson({ onClose });
    await user.click(screen.getByRole('button', { name: 'Seguir después' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
