/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */

export interface CommitDoc {
  hash: string;
  parent: string | null;
  author: string;
  date: string;
  message: string;
}

export interface OrbitDBEntry {
  hash: string; // The specific OrbitDB entry hash (v2 logic)
  next: string[]; // Parent hashes in the OrbitDB log
  value: CommitDoc; // The actual git commit data
  id?: string;
  v?: number;
  clock?: any;
}
