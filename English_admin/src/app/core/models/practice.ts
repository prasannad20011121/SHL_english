export type QuestionType =
  | 'fill_blank'
  | 'spot_error'
  | 'sentence_completion'
  | 'synonym'
  | 'antonym'
  | 'read_aloud'
  | 'repeat'
  | 'short_answer'
  | 'sentence_build'
  | 'conversation'
  | 'story_retell'
  | 'topic_talk';

export type Tag =
  | 'articles'
  | 'prepositions'
  | 'tenses'
  | 'subject_verb_agreement'
  | 'pronouns'
  | 'conjunctions'
  | 'modals'
  | 'comparatives'
  | 'word_order'
  | 'vocabulary'
  | 'collocations'
  | 'pronunciation'
  | 'fluency'
  | 'listening'
  | 'comprehension';

export type ReportReason = 'wrong_answer' | 'unclear' | 'typo' | 'other';
