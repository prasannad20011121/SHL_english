import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideIcons } from '@ng-icons/core';
import { APP_ICONS } from '../../../core/icons';
import type { SessionView, VoicePrompt } from '../../../core/models/voice';
import { MicError, RecorderService, type Recording } from '../../../core/voice/recorder.service';
import { SpeechRecognizerService } from '../../../core/voice/speech-recognizer.service';
import { TtsService } from '../../../core/voice/tts.service';
import { VoicePlayerPage } from './player';

const prompt = (id: string, extra: Partial<VoicePrompt> = {}): VoicePrompt => ({
  id,
  task: 'repeat',
  difficulty: 1,
  tags: ['listening'],
  speak: [{ text: `Sentence ${id}.` }],
  prepSeconds: 0,
  answerSeconds: 10,
  autoStop: true,
  replayable: true,
  ...extra,
});

const view = (mode: 'practice' | 'test', prompts: VoicePrompt[]): SessionView => ({
  session: {
    id: 's1',
    mode,
    task: mode === 'test' ? null : 'repeat',
    status: 'active',
    total: prompts.length,
    answered: 0,
  },
  ...(mode === 'test'
    ? {
        sections: [
          { title: 'Listen and repeat', task: 'repeat' as const, count: 1 },
          { title: 'Short answers', task: 'short_answer' as const, count: 1 },
        ],
      }
    : {}),
  prompts,
  answeredIds: [],
});

const recording = (heardVoice = true): Recording => ({
  blob: new Blob(['x'], { type: 'audio/webm' }),
  durationMs: 2400,
  heardVoice,
  metrics: { firstSoundMs: 300, speechMs: 1800, pauses: 0, longPauses: 0 },
});

class FakeRecorder {
  level = signal(0);
  ready = signal(false);
  recording = signal(false);
  elapsedMs = signal(0);
  next = recording();
  open = vi.fn(async () => this.ready.set(true));
  close = vi.fn();
  record = vi.fn(() => {
    let resolve!: (r: Recording) => void;
    let reject!: (e: unknown) => void;
    const done = new Promise<Recording>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return {
      done,
      stop: () => resolve(this.next),
      cancel: () => reject(new DOMException('cancelled', 'AbortError')),
    };
  });
}

describe('VoicePlayerPage', () => {
  let fixture: ComponentFixture<VoicePlayerPage>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let recorder: FakeRecorder;
  let heard: string;
  const tts = {
    supported: true,
    speaking: signal(false),
    play: vi.fn(async () => undefined),
    say: vi.fn(async () => undefined),
    tone: vi.fn(async () => undefined),
    cancel: vi.fn(),
    accent: () => 'en-IN',
  };

  const tick = async (ms = 0) => {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  };
  const button = (label: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(label),
    );
  const text = () => el.textContent!.replace(/\s+/g, ' ');

  async function open(v: SessionView, stt: 'browser' | 'whisper' = 'browser') {
    fixture.componentRef.setInput('id', 's1');
    fixture.detectChanges();
    http.expectOne('/api/practice/sessions/s1').flush(v);
    http.expectOne('/api/practice/voice/config').flush({ stt, maxAudioBytes: 1 });
    await tick();
  }

  /** Start → question plays → recording begins. */
  async function startQuestion() {
    await tick(450);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(RecorderService, 'supported').mockReturnValue(true);
    recorder = new FakeRecorder();
    heard = 'she walks to school';
    tts.play.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
        provideIcons(APP_ICONS),
        { provide: RecorderService, useValue: recorder },
        { provide: TtsService, useValue: tts },
        {
          provide: SpeechRecognizerService,
          useValue: {
            supported: () => true,
            listen: () => ({ stop: async () => heard, cancel: () => undefined }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(VoicePlayerPage);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const saved = (answered: number, total: number) => ({
    received: true,
    progress: { answered, total },
  });

  it('runs a practice round like the test: one question after another, results at the end', async () => {
    await open(view('practice', [prompt('q1'), prompt('q2')]));
    expect(text()).toContain('Listen & repeat');
    expect(text()).toContain('Your score and the answers come at the end');

    button('Start')!.click();
    await tick();
    expect(text()).toContain('Listen carefully');
    await startQuestion();
    expect(tts.play).toHaveBeenCalledWith([{ text: 'Sentence q1.' }]);
    expect(tts.tone).toHaveBeenCalledWith('start');
    expect(recorder.record).toHaveBeenCalledWith({ maxMs: 10_000, autoStop: true });
    expect(text()).toContain('Recording');

    button('Done')!.click();
    await tick();
    expect(text()).toContain('Answer saved. Next question coming up');
    const req = http.expectOne('/api/practice/sessions/s1/answers');
    const body = req.request.body as FormData;
    expect(body.get('questionId')).toBe('q1');
    expect(body.get('clientTranscript')).toBe('she walks to school');
    expect(JSON.parse(body.get('clientMetrics') as string)).toMatchObject({ speechMs: 1800 });
    expect(body.get('audio')).toBeInstanceOf(Blob);

    // The next question starts by itself, even while the first answer is still uploading.
    await tick(900);
    await startQuestion();
    expect(tts.play).toHaveBeenLastCalledWith([{ text: 'Sentence q2.' }]);
    expect(text()).toContain('Question 2 of 2');
    expect(text()).not.toMatch(/out of 100|What we heard/);

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button('Done')!.click();
    await tick();
    expect(text()).toContain('That was the last question');
    const second = http.expectOne('/api/practice/sessions/s1/answers');
    await tick(900);

    // The report waits until both answers have arrived.
    expect(text()).toContain('Saving your answers');
    http.expectNone('/api/practice/sessions/s1/finish');
    req.flush(saved(1, 2));
    second.flush(saved(2, 2));
    await tick();
    http.expectOne('/api/practice/sessions/s1/finish').flush({});
    await tick();
    expect(navigate).toHaveBeenCalledWith(['/practice/session', 's1', 'summary']);
  });

  it('lets a practice answer be replayed once, and offers a retry when nothing was heard', async () => {
    await open(view('practice', [prompt('q1')]));
    button('Start')!.click();
    await startQuestion();

    button('Hear again')!.click();
    await startQuestion();
    expect(tts.play).toHaveBeenCalledTimes(2);
    expect(button('Hear again')).toBeUndefined();

    recorder.next = recording(false);
    heard = '';
    button('Done')!.click();
    await tick();
    expect(text()).toContain("We didn't hear anything");
    expect(button('Record again')).toBeDefined();
    http.expectNone('/api/practice/sessions/s1/answers');

    recorder.next = recording(true);
    heard = 'she walks';
    button('Record again')!.click();
    await tick();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button('Done')!.click();
    await tick();
    http.expectOne('/api/practice/sessions/s1/answers').flush(saved(1, 1));
    await tick(900);
    http.expectOne('/api/practice/sessions/s1/finish').flush({});
    await tick();
    expect(navigate).toHaveBeenCalledWith(['/practice/session', 's1', 'summary']);
  });

  it('can end a practice round early, once something is answered', async () => {
    await open(view('practice', [prompt('q1'), prompt('q2'), prompt('q3')]));
    expect(button('Finish now')).toBeUndefined();
    button('Start')!.click();
    await startQuestion();
    expect(button('Finish now')).toBeUndefined();

    button('Done')!.click();
    await tick();
    http.expectOne('/api/practice/sessions/s1/answers').flush(saved(1, 3));
    await tick(900);
    await startQuestion();
    expect(text()).toContain('Question 2 of 3');

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    button('Finish now')!.click();
    await tick();
    // The question in progress is dropped, not sent.
    http.expectNone('/api/practice/sessions/s1/answers');
    http.expectOne('/api/practice/sessions/s1/finish').flush({});
    await tick(5000);
    expect(navigate).toHaveBeenCalledWith(['/practice/session', 's1', 'summary']);
    expect(recorder.record).toHaveBeenCalledTimes(2);
  });

  it('runs a mock test without feedback, one part at a time', async () => {
    await open(
      view('test', [
        prompt('q1', { section: 0, replayable: false }),
        prompt('q2', { section: 1, task: 'short_answer', replayable: false }),
      ]),
      'whisper',
    );
    expect(text()).toContain('Part A of 2');
    expect(text()).toContain('Each question plays once');

    button('Begin part A')!.click();
    await startQuestion();
    expect(button('Hear again')).toBeUndefined();
    expect(button('Skip')).toBeUndefined();
    expect(button('Finish now')).toBeUndefined();

    button('Done')!.click();
    await tick();
    const first = http.expectOne('/api/practice/sessions/s1/answers');
    expect((first.request.body as FormData).get('clientTranscript')).toBeNull();
    first.flush(saved(1, 2));
    await tick(1000);

    expect(text()).toContain('Part B of 2');
    expect(text()).toContain('Short answers');

    button('Begin part B')!.click();
    await startQuestion();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    button('Done')!.click();
    await tick();
    http.expectOne('/api/practice/sessions/s1/answers').flush(saved(2, 2));
    await tick(1000);
    expect(text()).toContain('Saving your answers');
    http.expectOne('/api/practice/sessions/s1/finish').flush({});
    await tick();
    expect(navigate).toHaveBeenCalledWith(['/practice/session', 's1', 'summary']);
  });

  it('ignores a second click on Start while the microphone opens', async () => {
    await open(view('practice', [prompt('q1')]));
    const start = button('Start')!;
    start.click();
    start.click();
    await startQuestion();
    expect(recorder.open).toHaveBeenCalledTimes(1);
    expect(recorder.record).toHaveBeenCalledTimes(1);
  });

  it('explains when the microphone is blocked', async () => {
    recorder.open.mockRejectedValueOnce(new MicError('denied'));
    await open(view('practice', [prompt('q1')]));
    button('Start')!.click();
    await tick();
    expect(text()).toContain('Microphone access is blocked');
  });
});
