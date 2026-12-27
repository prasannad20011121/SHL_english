import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIcons } from '@ng-icons/core';
import { APP_ICONS } from '../../../core/icons';
import type { SessionSummary } from '../../../core/models/voice';
import { TtsService } from '../../../core/voice/tts.service';
import { VoiceSummaryPage } from './summary';

type Item = SessionSummary['items'][number];

const item = (id: string, extra: Partial<Item> = {}): Item => ({
  questionId: id,
  task: 'repeat',
  score: 90,
  correct: true,
  skills: { listening: 90 },
  transcript: 'she walks to school',
  alignment: [{ type: 'ok', ref: 'she', heard: 'she' }],
  metrics: { wpm: 120 },
  feedback: [],
  reveal: { reference: `Sentence ${id}.` },
  audioId: 'a1',
  sttSource: 'browser',
  answered: true,
  prompt: {
    id,
    task: 'repeat',
    difficulty: 1,
    tags: [],
    speak: [{ text: `Sentence ${id}.` }],
    prepSeconds: 0,
    answerSeconds: 10,
    autoStop: true,
    replayable: true,
  },
  ...extra,
});

const summary = (extra: Partial<SessionSummary> = {}): SessionSummary => ({
  sessionId: 's1',
  mode: 'practice',
  task: 'repeat',
  total: 3,
  answered: 2,
  correct: 1,
  overall: 65,
  band: { label: 'Intermediate', cefr: 'B1' },
  skills: { listening: 65 },
  items: [
    item('q1'),
    item('q2', { score: 40, correct: false }),
    item('q3', {
      answered: false,
      score: 0,
      correct: false,
      transcript: '',
      alignment: undefined,
      metrics: {},
      audioId: null,
      sttSource: null,
    }),
  ],
  finishedAt: '2026-12-27T10:00:00.000Z',
  ...extra,
});

describe('VoiceSummaryPage', () => {
  let fixture: ComponentFixture<VoiceSummaryPage>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const tts = {
    say: vi.fn(async () => undefined),
    play: vi.fn(async () => undefined),
    cancel: vi.fn(),
  };

  const answers = () => [...el.querySelectorAll<HTMLDetailsElement>('details.answer')];
  const button = (root: HTMLElement, label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(label),
    );

  async function open(s: SessionSummary) {
    fixture.componentRef.setInput('id', 's1');
    fixture.detectChanges();
    http.expectOne('/api/practice/voice/config').flush({ stt: 'browser', maxAudioBytes: 1 });
    http.expectOne('/api/practice/sessions/s1/finish').flush(s);
    await fixture.whenStable();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
        provideIcons(APP_ICONS),
        { provide: TtsService, useValue: tts },
      ],
    });
    fixture = TestBed.createComponent(VoiceSummaryPage);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  it('shows the score and every answer of a practice round, with mistakes opened', async () => {
    await open(summary());
    expect(el.querySelector('.ring strong')!.textContent).toBe('65');
    expect(el.textContent).toContain('2 of 3 answered');
    expect(answers().map((a) => a.open)).toEqual([false, true, false]);
    expect(answers()[1]!.textContent).toContain('What we heard');
    expect(answers()[1]!.textContent).toContain('Sentence q2.');
  });

  it('shows the right answer for a skipped question without scoring it', async () => {
    await open(summary());
    const skipped = answers()[2]!;
    expect(skipped.textContent).toContain('does not count towards your score');
    expect(skipped.textContent).toContain('Sentence q3.');
    expect(skipped.textContent).not.toContain('What we heard');
    expect(button(skipped, 'Play my answer')).toBeUndefined();
  });

  it('reads out the model answer and the question', async () => {
    await open(summary());
    button(answers()[1]!, 'Hear a model answer')!.click();
    expect(tts.say).toHaveBeenCalledWith('Sentence q2.');
    button(answers()[1]!, 'Hear the question')!.click();
    expect(tts.play).toHaveBeenCalledWith([{ text: 'Sentence q2.' }]);
  });

  it('reports a problem with one question', async () => {
    await open(summary());
    button(answers()[1]!, 'Report a problem')!.click();
    await fixture.whenStable();
    expect(el.querySelectorAll('form.report')).toHaveLength(1);
    answers()[1]!.querySelector('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne('/api/questions/q2/report');
    expect(req.request.body).toEqual({ reason: 'unclear' });
    req.flush({ message: 'Thanks!' });
    await fixture.whenStable();
    expect(button(answers()[1]!, 'Report a problem')).toBeUndefined();
    expect(button(answers()[0]!, 'Report a problem')).toBeDefined();
  });

  it('starts another round of the same task', async () => {
    await open(summary());
    button(el, 'Practise again')!.click();
    const req = http.expectOne('/api/practice/sessions');
    expect(req.request.body).toEqual({ task: 'repeat' });
  });
});
