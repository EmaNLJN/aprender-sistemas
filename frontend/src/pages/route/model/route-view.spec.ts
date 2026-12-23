import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../build/curriculum.json';
import { trackSteps, type GuideData, type GuideStep } from '../../../entities/guide';
import {
  defaultOpenModule,
  findStep,
  languageName,
  lessonResources,
  nextStepLabel,
  quizFeedback,
} from './route-view';

const guide = curriculum.guide as GuideData;
const rust = guide.tracks.rust;
const rustSteps = trackSteps(rust);
const EXPLANATION =
  'Un test verifica un caso y sus condiciones. Todavía pueden faltar entradas, propiedades y comportamientos por cubrir.';

function step(id: string): GuideStep {
  const found = findStep(guide, id);
  if (!found) throw new Error(`missing step ${id}`);
  return found;
}

describe('defaultOpenModule', () => {
  it('opens the first module in an empty browser', () => {
    expect(defaultOpenModule(rust.modules, [])).toBe(0);
  });

  it('opens the first module that still has a pending step', () => {
    expect(
      defaultOpenModule(rust.modules, ['rust-first-session', 'rust-ownership', 'rust-errors']),
    ).toBe(1);
  });

  it('opens the last module when every step is done', () => {
    expect(
      defaultOpenModule(
        rust.modules,
        rustSteps.map((item) => item.id),
      ),
    ).toBe(3);
  });
});

describe('nextStepLabel', () => {
  it('pads the position of the next step and shows the total', () => {
    expect(nextStepLabel(rustSteps, step('rust-errors'))).toBe('TU PRÓXIMO PASO · 03 / 12');
  });

  it('invites to the next experiment when nothing is pending', () => {
    expect(nextStepLabel(rustSteps, undefined)).toBe('TU SIGUIENTE EXPERIMENTO');
  });
});

describe('findStep', () => {
  it('finds a step of either track', () => {
    expect(step('go-save').title).toBe('Escribí un archivo que puedas leer');
  });

  it('gives undefined for an unknown id', () => {
    expect(findStep(guide, 'rust-unknown')).toBeUndefined();
  });
});

describe('lessonResources', () => {
  it('lists the resources of a step in its order', () => {
    expect(
      lessonResources(step('rust-first-session'), guide.resources).map((item) => item.title),
    ).toEqual(['100 Exercises to Learn Rust', '100 Exercises en RustRover']);
  });

  it('leaves out a resource that is no longer in the guide', () => {
    const withGone = {
      ...step('rust-first-session'),
      resourceIds: ['rust-100', 'gone', 'rust-rover'],
    };
    expect(lessonResources(withGone, guide.resources).map((item) => item.title)).toEqual([
      '100 Exercises to Learn Rust',
      '100 Exercises en RustRover',
    ]);
  });
});

describe('quizFeedback', () => {
  it('is undefined without an answer', () => {
    expect(quizFeedback(step('rust-first-session'), undefined)).toBeUndefined();
  });

  it('praises the right answer', () => {
    expect(quizFeedback(step('rust-first-session'), 1)).toEqual({
      correct: true,
      text: `Bien pensado. ${EXPLANATION}`,
    });
  });

  it('asks to review a wrong answer', () => {
    expect(quizFeedback(step('rust-first-session'), 0)).toEqual({
      correct: false,
      text: `Revisemos la idea. ${EXPLANATION}`,
    });
  });
});

describe('languageName', () => {
  it('names the two languages as the interface writes them', () => {
    expect([languageName('rust'), languageName('go')]).toEqual(['Rust', 'Go']);
  });
});
