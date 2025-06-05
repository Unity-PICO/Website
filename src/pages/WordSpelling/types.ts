export type UserProgress = {
  id: number;
  user_id: string;
  word_id: number;
  attempts: number;
  correct: boolean;
  last_practiced: string;
};

export type Session = {
  user_id: string;
  words: string[];
  results: boolean[];
  start_time: string;
  end_time: string;
};

export type Word = {
  id: number;
  word: string;
  phonetic: string;
  definition: string;
  examples: string;
  list_id: number;
};

export interface WordList {
  id: number;
  name: string;
  description: string;
}

export interface WordListResponse {
  wordlist_id: number;
  wordlists: WordList;
}

export interface ErrorWord {
  word: string;
  attempts: number;
  last_practiced: string;
  phonetic: string;
  definition: string;
}