export interface Session {
  id: number;
  user_id: string;
  words: string[];
  results: boolean[];
  start_time: Date;
  end_time: Date;
}
